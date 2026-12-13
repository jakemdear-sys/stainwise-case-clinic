import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { adminPasswordConfigured, isAdmin, passwordMatches, requireAdmin, setAdmin } from "./admin.server";
import { IMAGE_BUCKET, stringRecord, type AdminCase } from "./case-types";
import { DIAGNOSES, TEST_KEYS, type Diagnosis } from "./game";
import { PATTERNS, isPattern } from "./histology";

export type AdminData =
  | { unlocked: false; configured: boolean }
  | { unlocked: true; cases: AdminCase[]; previews: Record<string, string> };

/** Everything the Case Builder shows. Answer keys are returned only to an unlocked session. */
export const getAdminData = createServerFn({ method: "GET" }).handler(async (): Promise<AdminData> => {
  if (!(await isAdmin())) return { unlocked: false, configured: adminPasswordConfigured() };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [casesRes, keysRes] = await Promise.all([
    supabaseAdmin.from("cases").select("*").order("sort_order").order("created_at"),
    supabaseAdmin.from("case_answer_keys").select("*"),
  ]);
  if (casesRes.error || keysRes.error) throw new Error("Could not load cases");
  const keys = new Map(keysRes.data.map((k) => [k.case_id, k]));
  const paths = new Set<string>();
  const cases: AdminCase[] = casesRes.data.map((r) => {
    const k = keys.get(r.id);
    const stainImages = stringRecord(r.stain_images);
    for (const p of [r.low_power_url, r.high_power_url, ...Object.values(stainImages)]) if (p) paths.add(p);
    const diagnosis = (DIAGNOSES as readonly string[]).includes(k?.diagnosis ?? "")
      ? (k?.diagnosis as Diagnosis)
      : DIAGNOSES[0];
    return {
      id: r.id,
      title: r.title,
      vignette: r.vignette,
      sortOrder: r.sort_order,
      pattern: isPattern(r.placeholder_pattern) ? r.placeholder_pattern : null,
      lowPower: r.low_power_url,
      highPower: r.high_power_url,
      stainImages,
      readouts: stringRecord(r.readouts),
      imageCredit: r.image_credit,
      diagnosis,
      idealPanel: k?.ideal_panel ?? [],
      teachingNotes: k?.teaching_notes ?? "",
    };
  });
  const previews: Record<string, string> = {};
  if (paths.size > 0) {
    const { data } = await supabaseAdmin.storage.from(IMAGE_BUCKET).createSignedUrls([...paths], 60 * 60);
    for (const s of data ?? []) if (s.path && s.signedUrl) previews[s.path] = s.signedUrl;
  }
  return { unlocked: true, cases, previews };
});

export const unlockAdmin = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ password: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data }) => {
    if (!passwordMatches(data.password)) return { ok: false as const };
    await setAdmin(true);
    return { ok: true as const };
  });

export const lockAdmin = createServerFn({ method: "POST" }).handler(async () => {
  await setAdmin(false);
  return { ok: true as const };
});

const imagePath = z
  .string()
  .max(200)
  .regex(/^cases\/[\w-]+\.(png|jpg)$/)
  .nullable();

const caseInput = z.object({
  id: z.string().uuid().nullable(),
  title: z.string().trim().min(1).max(200),
  vignette: z.string().trim().min(1).max(6000),
  sortOrder: z.number().int().min(0).max(100000),
  pattern: z.enum(PATTERNS).nullable(),
  lowPower: imagePath,
  highPower: imagePath,
  stainImages: z.record(z.string(), z.string().max(200).regex(/^cases\/[\w-]+\.(png|jpg)$/)),
  readouts: z.record(z.string(), z.string().max(4000)),
  imageCredit: z.string().max(600),
  diagnosis: z.enum(DIAGNOSES),
  idealPanel: z.array(z.enum(TEST_KEYS)).max(TEST_KEYS.length),
  teachingNotes: z.string().max(6000),
});

export const saveCase = createServerFn({ method: "POST" })
  .inputValidator((d) => caseInput.parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const allowed = new Set<string>([...TEST_KEYS, "HE40"]);
    const pick = (rec: Record<string, string>) =>
      Object.fromEntries(Object.entries(rec).filter(([k, v]) => allowed.has(k) && v.trim() !== ""));
    const row = {
      title: data.title,
      vignette: data.vignette,
      sort_order: data.sortOrder,
      placeholder_pattern: data.pattern,
      low_power_url: data.lowPower,
      high_power_url: data.highPower,
      stain_images: pick(data.stainImages),
      readouts: pick(data.readouts),
      image_credit: data.imageCredit,
      updated_at: new Date().toISOString(),
    };
    let id = data.id;
    if (id) {
      const { error } = await supabaseAdmin.from("cases").update(row).eq("id", id);
      if (error) throw new Error("Could not save the case");
    } else {
      const { data: created, error } = await supabaseAdmin.from("cases").insert(row).select("id").single();
      if (error) throw new Error("Could not save the case");
      id = created.id;
    }
    const { error: keyError } = await supabaseAdmin.from("case_answer_keys").upsert({
      case_id: id,
      diagnosis: data.diagnosis,
      ideal_panel: [...new Set(data.idealPanel)],
      teaching_notes: data.teachingNotes,
    });
    if (keyError) throw new Error("Could not save the answer key");
    return { id };
  });

export const deleteCase = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("cases").delete().eq("id", data.id);
    if (error) throw new Error("Could not delete the case");
    return { ok: true as const };
  });

/** One-time upload slot; the browser sends the file straight to storage. */
export const createImageUpload = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ ext: z.enum(["png", "jpg"]) }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const path = `cases/${crypto.randomUUID()}.${data.ext}`;
    const { data: slot, error } = await supabaseAdmin.storage.from(IMAGE_BUCKET).createSignedUploadUrl(path);
    if (error) throw new Error("Could not prepare the upload");
    return { path, token: slot.token };
  });
