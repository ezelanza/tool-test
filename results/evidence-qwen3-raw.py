# Evidence script (see results/evidence-20261216.txt). Needs Ollama with qwen3:8b.
import json, urllib.request
op = urllib.request.build_opener(urllib.request.ProxyHandler({}))
tool = {"type":"function","function":{"name":"codemode","description":"Execute code to achieve a goal.\n\nAvailable:\ndeclare const codemode: {\n  listPullRequests: (input: {}) => Promise<unknown>;\n  getChecks: (input: { number: number }) => Promise<unknown>;\n  getReviews: (input: { number: number }) => Promise<unknown>;\n}\n\nWrite an async arrow function in JavaScript that returns the result.","parameters":{"type":"object","properties":{"code":{"type":"string"}},"required":["code"]}}}
prompt = ("<|im_start|>system\n# Tools\n\nYou may call one or more functions to assist with the user query.\n\nYou are provided with function signatures within <tools></tools> XML tags:\n<tools>\n"
  + json.dumps(tool) + "\n</tools>\n\nFor each function call, return a json object with function name and arguments within <tool_call></tool_call> XML tags:\n<tool_call>\n{\"name\": <function-name>, \"arguments\": <args-json-object>}\n</tool_call><|im_end|>\n"
  "<|im_start|>user\nWhich open pull requests have failing checks and no approving review? Answer with the PR numbers. /no_think<|im_end|>\n<|im_start|>assistant\n")
body = {"model":"qwen3:8b","raw":True,"stream":False,"prompt":prompt,"options":{"num_predict":700}}
r = json.load(op.open(urllib.request.Request("http://127.0.0.1:11434/api/generate", json.dumps(body).encode(), {"Content-Type":"application/json"}), timeout=600))
print(r["response"][:1500])
