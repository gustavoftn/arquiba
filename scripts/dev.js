// Servidor local: arquivos estáticos + as funções de api/, sem precisar da Vercel.
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const porta = Number(process.env.PORT) || 3000;
const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png" };

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.setHeader("Content-Type", "application/json; charset=utf-8"); res.end(JSON.stringify(b)); };
  try {
    const rota = url.pathname.match(/^\/api\/([a-z]+)$/);
    if (rota) {
      req.query = Object.fromEntries(url.searchParams);
      let corpo = "";
      for await (const parte of req) corpo += parte;
      try { req.body = JSON.parse(corpo); } catch { req.body = undefined; }
      return await (await import(`../api/${rota[1]}.js`)).default(req, res);
    }
    const arquivo = path.join(raiz, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname));
    if (!arquivo.startsWith(raiz + path.sep) || arquivo.includes(`${path.sep}.`)) return res.status(404).end();
    const corpo = await readFile(arquivo);
    res.setHeader("Content-Type", `${tipos[path.extname(arquivo)] || "application/octet-stream"}; charset=utf-8`);
    res.setHeader("Cache-Control", "no-store");
    res.end(corpo);
  } catch (e) {
    if (e.code !== "ENOENT") console.error(e);
    res.status(e.code === "ENOENT" ? 404 : 500).end();
  }
}).listen(porta, "127.0.0.1", () => console.log(`http://localhost:${porta}`));
