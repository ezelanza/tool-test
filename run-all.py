"""Runs the one-tool check N times per model and grades each answer.
   python3 run-all.py 5"""
import json, sys, time, urllib.request, datetime
N = int(sys.argv[1]) if len(sys.argv) > 1 else 5
MODELS = sys.argv[2:] or ["llama3.1:8b", "qwen3:8b", "gpt-oss:20b", "deepseek-r1:8b"]
TOOL = {"type": "function", "function": {"name": "get_weather", "description": "Current weather for a city",
        "parameters": {"type": "object", "properties": {"city": {"type": "string"},
        "unit": {"type": "string", "enum": ["celsius", "fahrenheit"]}}, "required": ["city", "unit"]}}}
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))

def ask(model):
    body = json.dumps({"model": model, "stream": False, "tools": [TOOL],
                       "messages": [{"role": "user", "content": "What is the weather in Toronto, in celsius?"}]}).encode()
    t = time.time()
    r = json.load(opener.open(urllib.request.Request("http://localhost:11434/api/chat", body, {"Content-Type": "application/json"}), timeout=600))
    return r["message"], time.time() - t

def grade(msg):
    calls = msg.get("tool_calls") or []
    if not calls:
        return "IGNORED", (msg.get("content") or "").strip().replace("\n", " ")[:90]
    f = calls[0]["function"]; a = f.get("arguments") or {}
    if f.get("name") != "get_weather": return "WRONG_TOOL", f.get("name")
    if a.get("unit") not in ("celsius", "fahrenheit") or "toronto" not in str(a.get("city", "")).lower():
        return "WRONG_ARG", json.dumps(a)
    return "RIGHT", json.dumps(a)

print(f"{datetime.datetime.now():%Y-%m-%d %H:%M} · {N} runs per model · same question, same tool\n")
summary = {}
for m in MODELS:
    ask(m)  # warm-up: loads the model into memory, not counted
    res = []
    for i in range(N):
        msg, secs = ask(m)
        g, detail = grade(msg)
        res.append(g)
        print(f"  {m:15} run {i+1}  {g:10} {secs:5.1f}s  {detail}")
    summary[m] = res
    print()
print("Summary")
for m, res in summary.items():
    print(f"  {m:15} " + "  ".join(f"{k} {res.count(k)}/{N}" for k in ["RIGHT", "WRONG_ARG", "WRONG_TOOL", "IGNORED"] if res.count(k)))
