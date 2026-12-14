import { describe, expect, it } from "vitest";
import { profileSchema } from "@/lib/profile";

describe("resident profile", () => {
  it("requires a display name", () => {
    expect(profileSchema.safeParse({ displayName: "   ", pgyYear: 2 }).success).toBe(false);
  });
  it("accepts PGY years 1 to 8 only", () => {
    expect(profileSchema.safeParse({ displayName: "Dana Ortiz", pgyYear: 1 }).success).toBe(true);
    expect(profileSchema.safeParse({ displayName: "Dana Ortiz", pgyYear: 8 }).success).toBe(true);
    expect(profileSchema.safeParse({ displayName: "Dana Ortiz", pgyYear: 0 }).success).toBe(false);
    expect(profileSchema.safeParse({ displayName: "Dana Ortiz", pgyYear: 9 }).success).toBe(false);
  });
});
