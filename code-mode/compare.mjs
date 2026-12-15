// Asks each model the same question N times in both modes and grades the answers.
//   npm start                       all models, 5 runs
//   node compare.mjs 3 qwen3:8b     3 runs, one model
const N = Number(process.argv[2] ?? 5);
const MODELS = process.argv.slice(3).length ? process.argv.slice(3) : ["llama3.1:8b", "qwen3:8b", "gpt-oss:20b", "deepseek-r1:8b"];
const WORKER = process.env.WORKER ?? "http://127.0.0.1:8787";

// Right = names Montreal as warmest AND got it from the tool (all three cities looked up).
function grade(r) {
  if (r.error) return "ERROR";
  const looked = new Set(r.toolCalls.map((c) => c.toLowerCase().split(",")[0].trim()));
  const said = /montr[eé]al/i.test(r.answer ?? "");
  if (looked.size === 0) return said ? "GUESSED" : "NO_TOOL";
  if (looked.size < 3) return "PARTIAL";
  return said ? "RIGHT" : "WRONG";
}

const rows = [];
for (const model of MODELS) {
  for (const mode of ["tools", "code"]) {
    await fetch(`${WORKER}/run?mode=${mode}&model=${model}`); // warm-up, not counted
    for (let i = 1; i <= N; i++) {
      const r = await (await fetch(`${WORKER}/run?mode=${mode}&model=${encodeURIComponent(model)}`)).json();
      const g = grade(r);
      rows.push({ model, mode, g, ...r });
      const said = (r.error ?? r.answer ?? "").replace(/\s+/g, " ").slice(0, 70);
      console.log(`${model.padEnd(15)} ${mode.padEnd(5)} run ${i}  ${g.padEnd(8)} steps=${r.steps ?? "-"} tokens=${r.tokens ?? "-"} ${r.seconds}s  ${said}`);
    }
  }
}

console.log("\nSummary (right answers out of " + N + ", average model round trips, average tokens)");
for (const model of MODELS) {
  const line = ["tools", "code"].map((mode) => {
    const rs = rows.filter((r) => r.model === model && r.mode === mode);
    const avg = (k) => Math.round(rs.reduce((s, r) => s + (r[k] ?? 0), 0) / rs.length);
    return `${mode}: ${rs.filter((r) => r.g === "RIGHT").length}/${N} right, ${avg("steps")} trips, ${avg("tokens")} tokens`;
  });
  console.log(`  ${model.padEnd(15)} ${line.join("   |   ")}`);
}
console.log("\nFull results: results.json");
(await import("node:fs")).writeFileSync("results.json", JSON.stringify(rows, null, 2));
