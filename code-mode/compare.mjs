// Asks each model the same question N times in both modes and grades the answers.
//   node compare.mjs 5                    all models, 5 runs
//   node compare.mjs 3 qwen3:8b           3 runs, one model
//   node compare.mjs --regrade            grade results.json again, no model calls
import fs from "node:fs";
import { Agent } from "undici";

const dispatcher = new Agent({ headersTimeout: 0, bodyTimeout: 0 }); // the limit is LIMIT below, not Node's 5 minutes

const RIGHT = [103, 106, 109, 112];
const ALL = Array.from({ length: 12 }, (_, i) => 101 + i);

// RIGHT: checked every PR and named exactly 103, 106, 109 and 112 on the ANSWER: line.
export function grade(r) {
  if (r.error) return /timed out|timeout/i.test(r.error) ? "TIMEOUT" : "ERROR";
  const answer = r.answer ?? "";
  const checked = new Set(r.calls.filter((c) => c.tool === "getChecks").map((c) => c.number));
  // The numbers on the ANSWER: line; without one, every PR number in the answer.
  const line = answer.match(/ANSWER:\s*(.*)/i)?.[1] ?? answer;
  const named = [...new Set((line.match(/\b1(0[1-9]|1[0-2])\b/g) ?? []).map(Number))].sort();
  if (r.calls.length === 0) {
    if (/\{\s*"name"\s*:\s*"[^"]+"\s*,\s*"(parameters|arguments)"/.test(answer)) return "TEXT_CALL"; // wrote a call as text
    return named.length ? "GUESSED" : "NO_TOOL";
  }
  if (ALL.some((n) => !checked.has(n))) return "PARTIAL";
  return JSON.stringify(named) === JSON.stringify(RIGHT) ? "RIGHT" : "WRONG";
}

function summary(rows, models, n) {
  console.log(`\nSummary: right answers out of ${n}, then averages per run (model round trips, tool calls, tokens, seconds)`);
  for (const model of models) {
    const line = ["tools", "code"].map((mode) => {
      const rs = rows.filter((r) => r.model === model && r.mode === mode);
      const avg = (f) => Math.round(rs.reduce((s, r) => s + (f(r) ?? 0), 0) / (rs.length || 1));
      return `${mode}: ${rs.filter((r) => grade(r) === "RIGHT").length}/${n} right, ${avg((r) => r.steps)} trips, ` +
        `${avg((r) => r.calls.length)} calls, ${avg((r) => r.tokens)} tokens (${avg((r) => r.inputTokens)} in), ` +
        `${avg((r) => r.toolDataChars)} chars of tool data to the model, ${avg((r) => r.seconds)}s`;
    });
    console.log(`  ${model.padEnd(15)} ${line.join("  |  ")}`);
  }
}

// One run, at most LIMIT seconds: an answer that takes longer is a failure in production anyway.
const LIMIT = Number(process.env.LIMIT ?? 600);
async function ask(url, mode) {
  const t = Date.now();
  try {
    return await (await fetch(url, { signal: AbortSignal.timeout(LIMIT * 1000), dispatcher })).json();
  } catch (e) {
    return { mode, error: `timed out after ${LIMIT}s or failed: ${e.cause?.code ?? e.name}`, calls: [], seconds: (Date.now() - t) / 1000 };
  }
}

async function main() {
  if (process.argv[2] === "--regrade") {
    const rows = JSON.parse(fs.readFileSync("results.json", "utf8"));
    const models = [...new Set(rows.map((r) => r.model))];
    const n = Math.max(...models.map((m) => rows.filter((r) => r.model === m && r.mode === "tools").length));
    return summary(rows, models, n);
  }
  const N = Number(process.argv[2] ?? 5);
  const MODELS = process.argv.slice(3).length ? process.argv.slice(3) : ["llama3.1:8b", "qwen3:8b", "gpt-oss:20b", "deepseek-r1:8b"];
  const WORKER = process.env.WORKER ?? "http://127.0.0.1:8787";
  const rows = [];
  for (const model of MODELS) {
    await ask(`${WORKER}/run?mode=tools&model=${encodeURIComponent(model)}`, "tools"); // loads the model, not counted
    for (const mode of ["tools", "code"]) {
      for (let i = 1; i <= N; i++) {
        const r = await ask(`${WORKER}/run?mode=${mode}&model=${encodeURIComponent(model)}`, mode);
        rows.push({ model, ...r });
        fs.writeFileSync("results.json", JSON.stringify(rows, null, 2));
        const said = (r.error ?? r.answer ?? "").replace(/\s+/g, " ").slice(0, 70);
        console.log(`${model.padEnd(15)} ${mode.padEnd(5)} run ${i}  ${grade(r).padEnd(9)} trips=${r.steps ?? "-"} ` +
          `calls=${r.calls.length} tokens=${r.tokens ?? "-"} perTrip=[${r.tripInputTokens ?? ""}] toolData=${r.toolDataChars ?? "-"} ${r.seconds}s  ${said}`);
      }
    }
  }
  summary(rows, MODELS, N);
  console.log("\nEvery run, with the code each model wrote: results.json");
}

if (process.argv[1]?.endsWith("compare.mjs")) await main();
