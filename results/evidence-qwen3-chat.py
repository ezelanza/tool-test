# Evidence script (see results/evidence-20261216.txt). Needs Ollama with qwen3:8b.
import json, urllib.request
op = urllib.request.build_opener(urllib.request.ProxyHandler({}))
desc = """Execute code to achieve a goal.

Available:
declare const codemode: {
  listPullRequests: (input: {}) => Promise<unknown>;
  getChecks: (input: { number: number }) => Promise<unknown>;
  getReviews: (input: { number: number }) => Promise<unknown>;
}

Write an async arrow function in JavaScript that returns the result."""
tool = {"type":"function","function":{"name":"codemode","description":desc,"parameters":{"type":"object","properties":{"code":{"type":"string","description":"JavaScript async arrow function to execute"}},"required":["code"]}}}
body = {"model":"qwen3:8b","stream":False,"tools":[tool],"messages":[{"role":"user","content":"Which open pull requests have failing checks and no approving review? Answer with the PR numbers."}]}
r = json.load(op.open(urllib.request.Request("http://127.0.0.1:11434/api/chat", json.dumps(body).encode(), {"Content-Type":"application/json"}), timeout=600))
m = r["message"]
print("tool_calls:", json.dumps(m.get("tool_calls"))[:600])
print("content:", repr((m.get("content") or "")[:600]))
print("thinking tail:", repr((m.get("thinking") or "")[-300:]))
