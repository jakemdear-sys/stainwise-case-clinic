import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { attendingDebrief } from "./attending.server";
import { IMAGE_BUCKET, stringRecord, type CaseResult, type Debrief, type PlayCase } from "./case-types";
import { DIAGNOSES, TEST_KEYS, isTestKey, scoreSignOut } from "./game";
import { isPattern } from "./histology";

/** Cases (without answers) plus the signed-in resident's results. */
export const getWorkstation = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [casesRes, resultsRes] = await Promise.all([
      context.supabase
        .from("cases")
        .select(
          "id, title, vignette, placeholder_pattern, low_power_url, high_power_url, stain_images, readouts, image_credit",
        )
        .order("sort_order")
        .order("created_at"),
      context.supabase.from("case_results").select("case_id, best_score, attempts, ever_correct"),
    ]);
    if (casesRes.error) throw new Error("Could not load cases");
    if (resultsRes.error) throw new Error("Could not load results");

    const rows = casesRes.data;
    const paths = new Set<string>();
    for (const r of rows) {
      if (r.low_power_url) paths.add(r.low_power_url);
      if (r.high_power_url) paths.add(r.high_power_url);
      for (const p of Object.values(stringRecord(r.stain_images))) paths.add(p);
    }
    const signed: Record<string, string> = {};
    if (paths.size > 0) {
      const { data } = await context.supabase.storage
        .from(IMAGE_BUCKET)
        .createSignedUrls([...paths], 60 * 60 * 12);
      for (const s of data ?? []) if (s.path && s.signedUrl) signed[s.path] = s.signedUrl;
    }
    const url = (p: string | null) => (p ? (signed[p] ?? null) : null);

    const cases: PlayCase[] = rows.map((r) => {
      const stainImages: Record<string, string> = {};
      for (const [k, p] of Object.entries(stringRecord(r.stain_images))) {
        const u = signed[p];
        if (u) stainImages[k] = u;
      }
      return {
        id: r.id,
        title: r.title,
        vignette: r.vignette,
        pattern: isPattern(r.placeholder_pattern) ? r.placeholder_pattern : null,
        lowPower: url(r.low_power_url),
        highPower: url(r.high_power_url),
        stainImages,
        readouts: stringRecord(r.readouts),
        imageCredit: r.image_credit,
      };
    });
    const results: Record<string, CaseResult> = {};
    for (const r of resultsRes.data) {
      results[r.case_id] = { bestScore: r.best_score, attempts: r.attempts, everCorrect: r.ever_correct };
    }
    return { cases, results };
  });

const signOutInput = z.object({
  caseId: z.string().uuid(),
  diagnosis: z.enum(DIAGNOSES),
  ordered: z.array(z.enum(TEST_KEYS)).max(TEST_KEYS.length),
});

/** Grades a sign-out against the hidden answer key, asks the AI attending, saves the result. */
export const signOutCase = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => signOutInput.parse(d))
  .handler(async ({ data, context }): Promise<Debrief> => {
    // Answer keys and score writes are server-only: the caller is verified by the middleware above.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ordered = [...new Set(data.ordered)];
    const [keyRes, caseRes, prevRes] = await Promise.all([
      supabaseAdmin
        .from("case_answer_keys")
        .select("diagnosis, ideal_panel, teaching_notes")
        .eq("case_id", data.caseId)
        .maybeSingle(),
      supabaseAdmin.from("cases").select("vignette").eq("id", data.caseId).maybeSingle(),
      supabaseAdmin
        .from("case_results")
        .select("best_score, attempts, ever_correct")
        .eq("user_id", context.userId)
        .eq("case_id", data.caseId)
        .maybeSingle(),
    ]);
    if (!keyRes.data || !caseRes.data) throw new Error("This case has no answer key yet");

    const key = keyRes.data;
    const idealPanel = key.ideal_panel.filter(isTestKey);
    const correct = key.diagnosis === data.diagnosis;
    const score = scoreSignOut({ ordered, idealPanel, correct });
    const attending = await attendingDebrief({
      vignette: caseRes.data.vignette,
      submitted: data.diagnosis,
      answer: key.diagnosis,
      correct,
      ordered,
      idealPanel,
      score,
      teachingNotes: key.teaching_notes,
    });

    const prev = prevRes.data;
    const result: CaseResult = {
      bestScore: Math.max(prev?.best_score ?? 0, score.total),
      attempts: (prev?.attempts ?? 0) + 1,
      everCorrect: correct || (prev?.ever_correct ?? false),
    };
    const { error } = await supabaseAdmin.from("case_results").upsert({
      user_id: context.userId,
      case_id: data.caseId,
      best_score: result.bestScore,
      attempts: result.attempts,
      last_correct: correct,
      ever_correct: result.everCorrect,
      updated_at: new Date().toISOString(),
    });
    if (error) console.error("[signOutCase] could not save result", error.message);

    return {
      correct,
      submitted: data.diagnosis,
      answer: key.diagnosis,
      idealPanel,
      ordered,
      score,
      comment: attending.comment,
      pearls: attending.pearls,
      fromAi: attending.fromAi,
      result,
    };
  });
