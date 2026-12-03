import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "127.0.0.1";
const mime = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function resolveRequest(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  const relative = normalize(decoded.replace(/^[/\\]+/, ""));
  const absolute = resolve(join(root, relative));
  if (absolute !== root && !absolute.startsWith(root + sep)) return null;

  if (!existsSync(absolute)) return null;
  const info = statSync(absolute);
  if (info.isDirectory()) {
    const index = join(absolute, "index.html");
    return existsSync(index) && statSync(index).isFile() ? index : null;
  }
  return info.isFile() ? absolute : null;
}

const server = createServer((request, response) => {
  let pathname;
  try {
    const requestTarget = (request.url || "/").replace(/^\/{2,}/u, "/");
    pathname = new URL(requestTarget, `http://${request.headers.host || "localhost"}`).pathname;
  } catch {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("400 — некорректный адрес запроса");
    return;
  }
  const file = resolveRequest(pathname);

  if (!file) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("404 — страница не найдена");
    return;
  }

  response.writeHead(200, {
    "Cache-Control": "no-cache",
    "Content-Type": mime[extname(file).toLowerCase()] || "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
  });

  if (request.method === "HEAD") {
    response.end();
    return;
  }

  createReadStream(file).pipe(response);
});

let activePort = port;
server.on("error", (error) => {
  if (error.code === "EADDRINUSE" && activePort < port + 20) {
    activePort += 1;
    server.listen(activePort, host);
    return;
  }
  throw error;
});
server.listen(activePort, host, () => {
  console.log(`Biosphere Dental is available at http://${host}:${activePort}`);
});
