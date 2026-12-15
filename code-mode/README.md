# Code Mode vs tool calls

Ask a model the same question two ways and compare the results:

- **Tool calls:** the model gets a `getWeather` tool and calls it once per city.
- **Code Mode:** the model gets one tool that runs code, and writes a single function that calls `getWeather` for every city and picks the warmest.

The question is "Which of Toronto, Montreal and Vancouver is warmest right now, in celsius?". The weather is made up, and Montreal is the warmest, so a model that guesses instead of calling the tool gets caught.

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

To try a single question in your browser while `wrangler dev` runs, open `http://127.0.0.1:8787/run?mode=code&model=qwen3:8b`. It returns the answer, the cities the tool was called for, the code the model wrote, the model round trips and the tokens.

## How runs are graded

| Grade | Meaning |
|---|---|
| RIGHT | Looked up all three cities and named Montreal |
| WRONG | Looked up all three cities and named another city |
| PARTIAL | Looked up only some of the cities |
| GUESSED | Called no tool, but still named Montreal |
| NO_TOOL | Called no tool |
| ERROR | The request failed, or the generated code didn't run |

`results.json` keeps every run, including the code the model wrote.

## Files

- `src/index.mjs`: the Worker. Same model, same tool, two modes (`/run?mode=tools` or `/run?mode=code`).
- `compare.mjs`: runs the question N times per model and mode, grades each answer and prints a summary.
- `wrangler.jsonc`: the Worker config. `worker_loaders` is the binding Code Mode's sandbox needs.
