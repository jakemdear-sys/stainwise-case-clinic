// Game rules for SignOutDx: test catalogue, costs and scoring. Pure and shared by browser and server.

export const TEST_KEYS = [
  "CD20",
  "CD3",
  "BCL2",
  "BCL6",
  "CD10",
  "CD5",
  "CD23",
  "CyclinD1",
  "LEF1",
  "SOX11",
  "Ki67",
  "MNDA",
  "KL_ISH",
  "FLOW",
  "FISH",
] as const;
export type TestKey = (typeof TEST_KEYS)[number];

export const STAINS: { key: TestKey; label: string }[] = [
  { key: "CD20", label: "CD20" },
  { key: "CD3", label: "CD3" },
  { key: "BCL2", label: "BCL2" },
  { key: "BCL6", label: "BCL6" },
  { key: "CD10", label: "CD10" },
  { key: "CD5", label: "CD5" },
  { key: "CD23", label: "CD23" },
  { key: "CyclinD1", label: "Cyclin D1" },
  { key: "LEF1", label: "LEF1" },
  { key: "SOX11", label: "SOX11" },
  { key: "Ki67", label: "Ki-67" },
  { key: "MNDA", label: "MNDA" },
  { key: "KL_ISH", label: "Kappa/Lambda ISH" },
];

export const ANCILLARY: { key: TestKey; label: string }[] = [
  { key: "FLOW", label: "Flow Cytometry" },
  { key: "FISH", label: "FISH Panel (t(14;18) / t(11;14))" },
];

/** Free high-power morphology description; never part of the ordered list. */
export const HE40_KEY = "HE40";

export const DIAGNOSES = [
  "Reactive Follicular Hyperplasia",
  "Follicular Lymphoma",
  "Mantle Cell Lymphoma",
  "CLL/SLL",
  "Nodal Marginal Zone Lymphoma",
] as const;
export type Diagnosis = (typeof DIAGNOSES)[number];

export const START_BUDGET = 100;
export const STAIN_COST = 15;
export const ANCILLARY_COST = 25;

const ANCILLARY_KEYS = new Set<string>(ANCILLARY.map((a) => a.key));

export function isTestKey(key: string): key is TestKey {
  return (TEST_KEYS as readonly string[]).includes(key);
}

export function testLabel(key: string): string {
  if (key === HE40_KEY) return "High-Power H&E (40x)";
  return [...STAINS, ...ANCILLARY].find((t) => t.key === key)?.label ?? key;
}

export function testCost(key: string): number {
  return ANCILLARY_KEYS.has(key) ? ANCILLARY_COST : STAIN_COST;
}

export function remainingBudget(ordered: readonly string[]): number {
  return START_BUDGET - ordered.reduce((sum, key) => sum + testCost(key), 0);
}

export function canOrder(ordered: readonly string[], key: string): boolean {
  return !ordered.includes(key) && remainingBudget(ordered) >= testCost(key);
}

export interface ScoreInput {
  ordered: readonly string[];
  idealPanel: readonly string[];
  correct: boolean;
}

export interface Score {
  remainingBudget: number;
  /** Ordered tests that are not in the Ideal Minimum Panel. */
  wasted: string[];
  /** Ideal Minimum Panel tests that were not ordered. */
  missing: string[];
  /** 0-100: 100 minus the cost of every non-ideal test, minus 10 per skipped ideal test. */
  efficiency: number;
  /** 0-100 case score: 60 for the right diagnosis plus 40% of efficiency; 20% of efficiency if wrong. */
  total: number;
}

export function scoreSignOut({ ordered, idealPanel, correct }: ScoreInput): Score {
  const wasted = ordered.filter((key) => !idealPanel.includes(key));
  const missing = idealPanel.filter((key) => !ordered.includes(key));
  const wastedCost = wasted.reduce((sum, key) => sum + testCost(key), 0);
  const efficiency = Math.max(0, Math.min(100, 100 - wastedCost - 10 * missing.length));
  const total = correct ? 60 + Math.round(efficiency * 0.4) : Math.round(efficiency * 0.2);
  return { remainingBudget: remainingBudget(ordered), wasted, missing, efficiency, total };
}
