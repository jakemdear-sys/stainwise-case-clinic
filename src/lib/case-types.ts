import type { Diagnosis, Score, TestKey } from "./game";
import type { Pattern } from "./histology";

export const IMAGE_BUCKET = "case-images";

/** What a resident sees while playing. Never includes the answer key. */
export interface PlayCase {
  id: string;
  title: string;
  vignette: string;
  pattern: Pattern | null;
  lowPower: string | null;
  highPower: string | null;
  stainImages: Record<string, string>;
  readouts: Record<string, string>;
  imageCredit: string;
}

export interface CaseResult {
  bestScore: number;
  attempts: number;
  everCorrect: boolean;
}

export interface Debrief {
  correct: boolean;
  submitted: Diagnosis;
  answer: string;
  idealPanel: string[];
  ordered: TestKey[];
  score: Score;
  comment: string;
  pearls: string[];
  /** False when the AI attending was unreachable and stored teaching notes were used. */
  fromAi: boolean;
  result: CaseResult;
}

/** Full case as edited in the Case Builder. Image fields hold storage paths. */
export interface AdminCase {
  id: string | null;
  title: string;
  vignette: string;
  sortOrder: number;
  pattern: Pattern | null;
  lowPower: string | null;
  highPower: string | null;
  stainImages: Record<string, string>;
  readouts: Record<string, string>;
  imageCredit: string;
  diagnosis: Diagnosis;
  idealPanel: string[];
  teachingNotes: string;
}

export function stringRecord(value: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) if (typeof v === "string" && v) out[k] = v;
  }
  return out;
}
