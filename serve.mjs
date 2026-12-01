import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
http.createServer((request, response) => {
  let filename;
  try {
    filename = path.resolve(root, "." + decodeURIComponent(new URL(request.url, "http://localhost").pathname));
  } catch {
    response.writeHead(400).end();
    return;
  }
  if (filename !== root && !filename.startsWith(root + path.sep)) {
    response.writeHead(403).end();
    return;
  }
  if (filename === root) filename = path.join(root, "index.html");
  fs.readFile(filename, (error, data) => {
    if (error) response.writeHead(404).end("Page not found");
    else response.writeHead(200, { "Content-Type": types[path.extname(filename)] || "application/octet-stream" }).end(data);
  });
}).listen(4173, "127.0.0.1", () => console.log("SiteRicept: http://127.0.0.1:4173"));
