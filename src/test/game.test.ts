import { describe, expect, it } from "vitest";
import { canOrder, remainingBudget, scoreSignOut, START_BUDGET } from "@/lib/game";

describe("lab budget", () => {
  it("starts each case at 100 points", () => {
    expect(START_BUDGET).toBe(100);
    expect(remainingBudget([])).toBe(100);
  });

  it("charges 15 points per IHC stain", () => {
    expect(remainingBudget(["CD20"])).toBe(85);
    expect(remainingBudget(["CD20", "CD3", "Ki67"])).toBe(55);
  });

  it("charges 25 points each for flow cytometry and FISH", () => {
    expect(remainingBudget(["FLOW"])).toBe(75);
    expect(remainingBudget(["FLOW", "FISH"])).toBe(50);
  });

  it("refuses a test the budget cannot cover or that was already ordered", () => {
    const six = ["CD20", "CD3", "BCL2", "BCL6", "CD10", "CD5"];
    expect(remainingBudget(six)).toBe(10);
    expect(canOrder(six, "CD23")).toBe(false);
    expect(canOrder(["CD20"], "CD20")).toBe(false);
    expect(canOrder(["CD20"], "FISH")).toBe(true);
  });
});

describe("stewardship scoring", () => {
  const ideal = ["CD20", "CD3", "CD5", "CyclinD1"];

  it("gives full marks for the right diagnosis with exactly the ideal panel", () => {
    const s = scoreSignOut({ ordered: ideal, idealPanel: ideal, correct: true });
    expect(s).toMatchObject({ remainingBudget: 40, wasted: [], missing: [], efficiency: 100, total: 100 });
  });

  it("flags stains outside the ideal panel as wasted and deducts their cost", () => {
    const s = scoreSignOut({ ordered: [...ideal, "SOX11", "FISH"], idealPanel: ideal, correct: true });
    expect(s.wasted).toEqual(["SOX11", "FISH"]);
    expect(s.efficiency).toBe(60);
    expect(s.total).toBe(84);
  });

  it("lists skipped ideal stains and scores a wrong diagnosis far lower", () => {
    const s = scoreSignOut({ ordered: ["CD20"], idealPanel: ideal, correct: false });
    expect(s.missing).toEqual(["CD3", "CD5", "CyclinD1"]);
    expect(s.efficiency).toBe(70);
    expect(s.total).toBe(14);
  });
});
