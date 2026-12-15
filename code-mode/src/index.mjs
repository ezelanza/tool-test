// One Worker, two ways to answer the same question with the same tool.
//   GET /run?mode=tools&model=qwen3:8b   direct tool calls
//   GET /run?mode=code&model=qwen3:8b    Code Mode: the model writes one function
import { generateText, tool, stepCountIs } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { DynamicWorkerExecutor } from "@cloudflare/codemode";
import { createCodeTool } from "@cloudflare/codemode/ai";
import { z } from "zod";

const QUESTION = "Which of Toronto, Montreal and Vancouver is warmest right now, in celsius?";

// Made-up weather, so a model that guesses gets caught: Montreal is the warmest.
const WEATHER = { toronto: 2, montreal: 9, vancouver: -4 };

function weatherTools(calls) {
  return {
    getWeather: tool({
      description: "Current temperature for a city",
      inputSchema: z.object({ city: z.string(), unit: z.enum(["celsius", "fahrenheit"]) }),
      outputSchema: z.object({ city: z.string(), temp: z.number(), unit: z.string() }),
      execute: async ({ city, unit }) => {
        calls.push(city);
        const c = WEATHER[city.toLowerCase().split(",")[0].trim()] ?? 0;
        return { city, temp: unit === "fahrenheit" ? c * 9 / 5 + 32 : c, unit };
      },
    }),
  };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const mode = url.searchParams.get("mode") ?? "tools";
    const ollama = createOpenAICompatible({ name: "ollama", baseURL: env.OLLAMA_URL ?? "http://127.0.0.1:11434/v1" });
    const model = ollama(url.searchParams.get("model") ?? "qwen3:8b");

    const calls = [];
    const tools = mode === "code"
      ? { codemode: createCodeTool({ tools: weatherTools(calls), executor: new DynamicWorkerExecutor({ loader: env.LOADER }) }) }
      : weatherTools(calls);

    const t = Date.now();
    try {
      const r = await generateText({ model, prompt: QUESTION, tools, stopWhen: stepCountIs(6) });
      const code = r.steps.flatMap((s) => s.toolCalls).filter((c) => c.toolName === "codemode").map((c) => c.input?.code);
      return Response.json({
        mode, answer: r.text, toolCalls: calls, steps: r.steps.length,
        tokens: r.totalUsage?.totalTokens, finish: r.steps.map((s) => s.finishReason), reasoning: (r.reasoningText ?? "").slice(-400), seconds: (Date.now() - t) / 1000, code,
      });
    } catch (e) {
      return Response.json({ mode, error: String(e?.message ?? e).slice(0, 300), toolCalls: calls, seconds: (Date.now() - t) / 1000 });
    }
  },
};
