import { streamMessage } from "@lovable.dev/ai-gateway";
import { testLabel, type Score } from "./game";

export interface AttendingInput {
  vignette: string;
  submitted: string;
  answer: string;
  correct: boolean;
  ordered: string[];
  idealPanel: string[];
  score: Score;
  teachingNotes: string;
}

export interface AttendingOutput {
  comment: string;
  pearls: string[];
  fromAi: boolean;
}

const SYSTEM = `You are a hematopathology attending debriefing a pathology resident who just signed out a lymph node case in a teaching simulator. Be direct, specific and collegial. Base every statement on the case answer key and teaching notes you are given; do not invent findings. Judge stewardship against the Ideal Minimum Panel: name each redundant test and say in a few words why it was unnecessary, and name each skipped essential stain and what it would have shown.

Reply with JSON only, no code fences:
{"comment": "one or two sentences on test stewardship", "pearls": ["3 to 5 concise teaching pearls, each under 30 words, tailored to what this resident missed or did well"]}`;

function fallback(input: AttendingInput): AttendingOutput {
  const pearls = input.teachingNotes
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5);
  const comment =
    input.score.wasted.length === 0 && input.score.missing.length === 0
      ? "You ordered exactly the Ideal Minimum Panel."
      : [
          input.score.wasted.length
            ? `Not needed for this diagnosis: ${input.score.wasted.map(testLabel).join(", ")}.`
            : "",
          input.score.missing.length
            ? `Essential but not ordered: ${input.score.missing.map(testLabel).join(", ")}.`
            : "",
        ]
          .filter(Boolean)
          .join(" ");
  return { comment, pearls, fromAi: false };
}

export async function attendingDebrief(input: AttendingInput): Promise<AttendingOutput> {
  const prompt = [
    `Clinical vignette: ${input.vignette}`,
    `Resident's diagnosis: ${input.submitted}`,
    `Correct diagnosis (answer key): ${input.answer}`,
    `Diagnostic accuracy: ${input.correct ? "Correct" : "Incorrect"}`,
    `Tests the resident ordered: ${input.ordered.map(testLabel).join(", ") || "none"}`,
    `Ideal Minimum Panel: ${input.idealPanel.map(testLabel).join(", ") || "none"}`,
    `Redundant tests: ${input.score.wasted.map(testLabel).join(", ") || "none"}`,
    `Skipped ideal tests: ${input.score.missing.map(testLabel).join(", ") || "none"}`,
    `Remaining lab budget: ${input.score.remainingBudget} of 100 points`,
    `Stewardship efficiency score: ${input.score.efficiency} of 100`,
    `Attending teaching notes for this case: ${input.teachingNotes || "none"}`,
  ].join("\n");

  try {
    const stream = await streamMessage({
      model: "anthropic/claude-sonnet-5-5",
      max_tokens: 1200,
      system: SYSTEM,
      messages: [{ role: "user", content: prompt }],
    });
    let text = "";
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        text += event.delta.text;
      }
    }
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("Attending reply was not JSON");
    const parsed: unknown = JSON.parse(text.slice(start, end + 1));
    if (!parsed || typeof parsed !== "object") throw new Error("Attending reply was not an object");
    const rec = parsed as Record<string, unknown>;
    const rawPearls = rec["pearls"];
    const pearls = Array.isArray(rawPearls)
      ? rawPearls.filter((p): p is string => typeof p === "string" && p.trim() !== "").slice(0, 6)
      : [];
    const comment = typeof rec["comment"] === "string" ? rec["comment"] : "";
    if (pearls.length === 0) throw new Error("Attending reply had no pearls");
    return { comment: comment || fallback(input).comment, pearls, fromAi: true };
  } catch (error) {
    console.error("[attending] debrief failed", error);
    return fallback(input);
  }
}
