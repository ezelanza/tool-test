# Code Mode vs tool calls

An agent that calls tools sends every result back through the model, even when it needs one field. Code Mode sends the model your tools as typed functions instead: the model writes one function that calls them, filters the results and returns only the answer.

This check asks the same question both ways and measures what changes: right answers, model round trips, tool calls, tokens and time.

**The question:** "Which open pull requests have failing checks and no approving review?"

**The tools:** `listPullRequests`, `getChecks(number)` and `getReviews(number)`, over a made-up repository with 12 open pull requests. The results look like real API payloads (titles, branches, timestamps, check runs), so the tokens are realistic. The right answer is 103, 106, 109 and 112, so a model that guesses gets caught.

- **Tool calls:** the model gets the three tools and calls them one by one.
- **Code Mode:** the model gets one tool that runs code, plus TypeScript declarations of the three tools, and writes a single function.

Code Mode is [Cloudflare's](https://developers.cloudflare.com/agents/tools/codemode/) `@cloudflare/codemode` package (MIT license, experimental). Everything here runs on your machine: the models run on Ollama, and the generated code runs in a local Workers sandbox through `wrangler dev`. You don't need a Cloudflare account.

## What you need

- Node.js 20 or later
- [Ollama](https://ollama.com) with at least one model that supports tools, for example `ollama pull qwen3:8b`

## Run it

```bash
npm install
npx wrangler dev
```

Leave `wrangler dev` running, and in a second terminal run:

```bash
node compare.mjs 5 qwen3:8b llama3.1:8b
```

The first argument is the number of runs per model and mode. The rest are Ollama model names; without them the script uses llama3.1:8b, qwen3:8b, gpt-oss:20b and deepseek-r1:8b.

If you use an HTTP proxy, add `NO_PROXY='*'` before both commands, so the calls to Ollama and to the Worker stay local.

### Hosted models on Amazon Bedrock

Model names that start with `bedrock:` run on Amazon Bedrock, for example `bedrock:us.anthropic.claude-sonnet-5-5`. Put your Bedrock API key in `.dev.vars` (it's in `.gitignore`), then restart `wrangler dev`:

```
AWS_BEARER_TOKEN_BEDROCK=<your Bedrock API key>
AWS_REGION=us-east-2
```

Behind an HTTP proxy, the local Workers runtime can't reach Bedrock, because it doesn't use `HTTPS_PROXY`. Run `node relay.mjs` in a third terminal and add `BEDROCK_URL=http://127.0.0.1:8788` to `.dev.vars`: the Worker then sends Bedrock requests to the relay, and the relay forwards them through your proxy.

### One question in your browser

To try one question in your browser while `wrangler dev` runs, open `http://127.0.0.1:8787/run?mode=code&model=qwen3:8b`. It returns the answer, every tool call, the code the model wrote, the model round trips, the tokens (in total and per trip) and how much tool data reached the model.

## How runs are graded

| Grade | Meaning |
|---|---|
| RIGHT | Checked every pull request and named exactly 103, 106, 109 and 112 on the `ANSWER:` line |
| WRONG | Checked every pull request and named other numbers |
| PARTIAL | Didn't check every pull request |
| TEXT_CALL | Wrote a tool call as text instead of making it |
| GUESSED | Called no tool, but still named pull requests |
| NO_TOOL | Called no tool and named none |
| TIMEOUT | No answer within 10 minutes (set `LIMIT` in seconds to change it) |
| ERROR | The request failed, or the generated code didn't run |

Every model call has a 4,096-token output limit and is cancelled when the run times out: a model stuck in a loop otherwise keeps generating and blocks every request behind it.

Both modes get the same system prompt: answer in English, and end with a line `ANSWER:` followed by the numbers. The grader reads only that line.

`results.json` keeps every run, including the code each model wrote. `node compare.mjs --regrade` prints the summary again from it.

## Files

- `src/index.mjs`: the Worker. Same model, same tools, two modes (`/run?mode=tools` or `/run?mode=code`).
- `src/data.mjs`: the made-up repository.
- `src/schemas.mjs`: the tools' output types. Code Mode turns them into the TypeScript the model reads. Without them every result is `unknown`, and the model guesses field names.
- `compare.mjs`: runs the question N times per model and mode, grades each answer and prints a summary.
- `relay.mjs`: only behind an HTTP proxy, forwards Bedrock requests through it.
- `wrangler.jsonc`: the Worker config. `worker_loaders` is the binding Code Mode's sandbox needs.
