#!/bin/bash
# Does this model call a tool? One request to Ollama, one tool offered.
#   ./tool-check.sh qwen3:8b
# A model that can call tools answers with "tool_calls"; one that can't answers in text or errors.
MODEL=${1:?usage: ./tool-check.sh <ollama-model>}
curl -s http://localhost:11434/api/chat -d '{
  "model": "'"$MODEL"'",
  "stream": false,
  "messages": [{"role": "user", "content": "What is the weather in Toronto, in celsius?"}],
  "tools": [{
    "type": "function",
    "function": {
      "name": "get_weather",
      "description": "Current weather for a city",
      "parameters": {
        "type": "object",
        "properties": {
          "city": {"type": "string"},
          "unit": {"type": "string", "enum": ["celsius", "fahrenheit"]}
        },
        "required": ["city", "unit"]
      }
    }
  }]
}' | python3 -c 'import json,sys; m=json.load(sys.stdin); print(json.dumps(m.get("message", m).get("tool_calls") or m.get("message", m), indent=2))'
