// Only needed behind an HTTP proxy: the local Workers runtime doesn't use HTTPS_PROXY,
// so the Worker sends Bedrock requests here and this relay forwards them through the proxy.
//   node relay.mjs      then set BEDROCK_URL=http://127.0.0.1:8788 in .dev.vars
import http from "node:http";
import { EnvHttpProxyAgent } from "undici";

const TARGET = `https://bedrock-runtime.${process.env.AWS_REGION ?? "us-east-1"}.amazonaws.com`;
const dispatcher = new EnvHttpProxyAgent();

http.createServer(async (req, res) => {
  const body = await new Promise((ok) => { const c = []; req.on("data", (d) => c.push(d)); req.on("end", () => ok(Buffer.concat(c))); });
  const headers = { ...req.headers }; delete headers.host; delete headers["content-length"];
  try {
    const r = await fetch(TARGET + req.url, { method: req.method, headers, body: body.length ? body : undefined, dispatcher });
    res.writeHead(r.status, Object.fromEntries([...r.headers].filter(([k]) => !["content-encoding", "content-length", "transfer-encoding"].includes(k))));
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    res.writeHead(502).end(String(e.cause ?? e));
  }
}).listen(8788, "127.0.0.1", () => console.log(`relay on http://127.0.0.1:8788 -> ${TARGET}`));
