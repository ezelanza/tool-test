// A made-up repository with 12 open pull requests.
// The right answer is 103, 106, 109 and 112: failing checks, and no review that approves.
// 102 and 108 also fail, but are approved. 105 and 111 are still pending.

const pr = (number, title, author, updated) => ({
  number, title, author, state: "open", draft: false, base: "main",
  head: `feature/${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
  created_at: "2026-12-01T09:00:00Z", updated_at: updated, labels: [], comments: 2,
});

export const PULL_REQUESTS = [
  pr(101, "Add retry to the model client", "ana", "2026-12-14T10:12:00Z"),
  pr(102, "Stream tokens in the chat UI", "ben", "2026-12-14T11:40:00Z"),
  pr(103, "Cache tool schemas between turns", "chen", "2026-12-14T12:05:00Z"),
  pr(104, "Fix typo in the install guide", "dina", "2026-12-14T13:30:00Z"),
  pr(105, "Upgrade the vector store client", "eli", "2026-12-14T14:02:00Z"),
  pr(106, "Limit agent steps per request", "fatima", "2026-12-14T15:18:00Z"),
  pr(107, "Add tracing to the router", "gus", "2026-12-14T16:44:00Z"),
  pr(108, "Move prompts to files", "hana", "2026-12-15T08:10:00Z"),
  pr(109, "Validate tool arguments with Zod", "ivan", "2026-12-15T09:25:00Z"),
  pr(110, "Rename the config keys", "jo", "2026-12-15T10:50:00Z"),
  pr(111, "Add a health check endpoint", "kai", "2026-12-15T11:35:00Z"),
  pr(112, "Run evals on every merge", "lena", "2026-12-15T12:20:00Z"),
];

const run = (name, conclusion) => ({
  name, status: conclusion === "pending" ? "in_progress" : "completed",
  conclusion: conclusion === "pending" ? null : conclusion,
  started_at: "2026-12-15T12:00:00Z", details_url: `https://ci.example.com/runs/${name}`,
});
const checks = (build, tests, lint) => [run("build", build), run("tests", tests), run("lint", lint)];

export const CHECKS = {
  101: checks("success", "success", "success"),
  102: checks("success", "failure", "success"),
  103: checks("success", "failure", "success"),
  104: checks("success", "success", "success"),
  105: checks("success", "pending", "pending"),
  106: checks("failure", "failure", "success"),
  107: checks("success", "success", "success"),
  108: checks("success", "success", "failure"),
  109: checks("success", "failure", "failure"),
  110: checks("success", "success", "success"),
  111: checks("success", "pending", "success"),
  112: checks("success", "success", "failure"),
};

const review = (user, state) => ({ user, state, submitted_at: "2026-12-15T13:00:00Z", body: "" });

export const REVIEWS = {
  101: [review("mo", "APPROVED")],
  102: [review("ana", "COMMENTED"), review("mo", "APPROVED")],
  103: [],
  104: [],
  105: [],
  106: [review("gus", "CHANGES_REQUESTED")],
  107: [review("mo", "APPROVED")],
  108: [review("ben", "APPROVED")],
  109: [],
  110: [review("dina", "CHANGES_REQUESTED")],
  111: [review("mo", "APPROVED")],
  112: [review("kai", "COMMENTED")],
};
