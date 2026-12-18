import { z } from "zod";

export const reviewSchema = z.strictObject({
  source: z.enum(["gemini", "preview"]),
  summary: z
    .string()
    .trim()
    .max(200)
    .regex(/^[^\r\n]*$/),
  interest: z.enum(["Hot", "Warm", "Cold", ""]),
  action: z
    .string()
    .trim()
    .max(180)
    .regex(/^[^\r\n]*$/),
});
export type Review = z.infer<typeof reviewSchema>;
export type Suggestion = { review: Review; proposed: string; evidence: string };
