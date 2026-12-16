// One Worker, two ways to answer the same question with the same tools.
//   GET /run?mode=tools&model=qwen3:8b   direct tool calls
//   GET /run?mode=code&model=qwen3:8b    Code Mode: the model writes one function
import { generateText, tool, stepCountIs } from "ai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { createAmazonBedrock } from "@ai-sdk/amazon-bedrock";
import { DynamicWorkerExecutor } from "@cloudflare/codemode";
import { createCodeTool } from "@cloudflare/codemode/ai";
import { z } from "zod";
import { PullRequests, CheckRuns, Reviews } from "./schemas.mjs";
import { PULL_REQUESTS, CHECKS, REVIEWS } from "./data.mjs";

const QUESTION =
  "Which open pull requests have failing checks and no approving review? Answer with the PR numbers.";
// The same in both modes: one language, and a last line the grader can read.
const SYSTEM = "Answer in English. End your answer with one line: ANSWER: followed by the pull request numbers, comma-separated.";

// The same three tools in both modes. `calls` records every call, so the grader can tell a lookup from a guess.
function repoTools(calls) {
  return {
    listPullRequests: tool({
      description: "List the open pull requests in the repository",
      inputSchema: z.object({}),
      outputSchema: PullRequests,
      execute: async () => {
        calls.push({ tool: "listPullRequests" });
        return PULL_REQUESTS;
      },
    }),
    getChecks: tool({
      description: "Get the CI check runs for a pull request",
      inputSchema: z.object({ number: z.number().describe("Pull request number") }),
      outputSchema: CheckRuns,
      execute: async ({ number }) => {
        calls.push({ tool: "getChecks", number });
        return CHECKS[number] ?? [];
      },
    }),
    getReviews: tool({
      description: "Get the reviews for a pull request",
      inputSchema: z.object({ number: z.number().describe("Pull request number") }),
      outputSchema: Reviews,
      execute: async ({ number }) => {
        calls.push({ tool: "getReviews", number });
        return REVIEWS[number] ?? [];
      },
    }),
  };
}

// "bedrock:<model id>" runs on Amazon Bedrock (put AWS_BEARER_TOKEN_BEDROCK and AWS_REGION in .dev.vars);
// any other name is an Ollama model.
function pickModel(name, env) {
  if (name.startsWith("bedrock:")) {
    const bedrock = createAmazonBedrock({
      region: env.AWS_REGION ?? "us-east-1", apiKey: env.AWS_BEARER_TOKEN_BEDROCK,
      ...(env.BEDROCK_URL && { baseURL: env.BEDROCK_URL }), // behind a proxy: relay.mjs
    });
    return bedrock(name.slice("bedrock:".length));
  }
  const ollama = createOpenAICompatible({ name: "ollama", baseURL: env.OLLAMA_URL ?? "http://127.0.0.1:11434/v1" });
  return ollama(name);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const mode = url.searchParams.get("mode") ?? "tools";
    const model = pickModel(url.searchParams.get("model") ?? "qwen3:8b", env);

    const calls = [];
    const tools =
      mode === "code"
        ? { codemode: createCodeTool({ tools: repoTools(calls), executor: new DynamicWorkerExecutor({ loader: env.LOADER }) }) }
        : repoTools(calls);

    const t = Date.now();
    try {
      const r = await generateText({ model, system: SYSTEM, prompt: QUESTION, tools, stopWhen: stepCountIs(30), maxOutputTokens: 4096, abortSignal: req.signal });
      // maxOutputTokens: a model stuck in a loop otherwise generates until the server is restarted, and blocks every request behind it
      const code = r.steps.flatMap((s) => s.toolCalls).filter((c) => c.toolName === "codemode").map((c) => c.input?.code);
      return Response.json({
        mode, answer: r.text, calls, steps: r.steps.length,
        tokens: r.totalUsage?.totalTokens, seconds: (Date.now() - t) / 1000, code,
        inputTokens: r.totalUsage?.inputTokens, outputTokens: r.totalUsage?.outputTokens,
        // what each trip sent to the model, and how much tool data came back into the conversation
        tripInputTokens: r.steps.map((s) => s.usage?.inputTokens),
        toolDataChars: r.steps.flatMap((s) => s.toolResults).reduce((n, tr) => n + JSON.stringify(tr.output ?? "").length, 0),
      });
    } catch (e) {
      return Response.json({ mode, error: String(e?.message ?? e).slice(0, 300), calls, seconds: (Date.now() - t) / 1000 });
    }
  },
};
