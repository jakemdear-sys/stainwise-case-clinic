import { z } from "zod";

export const PGY_YEARS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

/** A resident profile needs a display name (1-80 characters) and a PGY year from 1 to 8. */
export const profileSchema = z.object({
  displayName: z.string().trim().min(1, "Enter your name").max(80, "Use 80 characters or fewer"),
  pgyYear: z.number().int().min(1).max(8),
});

export interface Profile {
  displayName: string;
  pgyYear: number;
}
