// Output types for the three tools. Code Mode turns them into TypeScript declarations, so the model
// knows the field names. Without them every result is `unknown`, and the model guesses (status vs conclusion).
import { z } from "zod";

export const PullRequests = z.array(z.object({
  number: z.number(), title: z.string(), author: z.string(), state: z.string(), draft: z.boolean(),
  base: z.string(), head: z.string(), created_at: z.string(), updated_at: z.string(),
  labels: z.array(z.string()), comments: z.number(),
}));

export const CheckRuns = z.array(z.object({
  name: z.string(),
  status: z.enum(["in_progress", "completed"]),
  conclusion: z.enum(["success", "failure"]).nullable().describe("null while the check is still running"),
  started_at: z.string(), details_url: z.string(),
}));

export const Reviews = z.array(z.object({
  user: z.string(),
  state: z.enum(["APPROVED", "CHANGES_REQUESTED", "COMMENTED"]),
  submitted_at: z.string(), body: z.string(),
}));
