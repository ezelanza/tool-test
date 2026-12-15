# Tool test

Small, repeatable checks of how local models use tools. Each one asks the same question many times and grades every answer, so you see what a model does in practice, not what its model card says.

| Check | What it answers |
|---|---|
| [`tool-check.sh`](tool-check.sh) | Does this model call a tool at all? One request to Ollama, one tool offered. |
| [`run-all.py`](run-all.py) | How often does each model call the tool correctly? Same question N times per model, each answer graded RIGHT, WRONG_ARG, WRONG_TOOL or IGNORED. |
| [`code-mode/`](code-mode/) | Does a model do better when it writes code instead of making tool calls? Cloudflare's Code Mode against direct tool calls, on the same question and the same tool. |

## What you need

- [Ollama](https://ollama.com) with the models you want to test, for example `ollama pull qwen3:8b`
- Python 3 for `run-all.py`; Node.js 20 or later for `code-mode/`

## Run it

```bash
./tool-check.sh qwen3:8b
python3 run-all.py 5 llama3.1:8b qwen3:8b
```

For `code-mode/`, see its [README](code-mode/README.md).

## Results

[`results/`](results/) has the raw output of each published run, with the date in the file name.

## License

Apache 2.0
