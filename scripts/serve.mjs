import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "out");
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://127.0.0.1");
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === "/smooth-groove") {
      res.writeHead(302, { Location: "/smooth-groove/" });
      res.end();
      return;
    }
    if (!pathname.startsWith("/smooth-groove/")) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    let rel = pathname.slice("/smooth-groove/".length);
    if (!rel || rel.endsWith("/")) rel += "index.html";
    const file = path.join(root, rel);
    const info = await stat(file);
    if (!info.isFile()) throw new Error("not file");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("Not found");
  }
});

server.listen(4173, "127.0.0.1", () => {
  console.log("http://127.0.0.1:4173/smooth-groove/");
});
