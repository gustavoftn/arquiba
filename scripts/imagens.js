// Gera os ícones e a imagem de compartilhamento a partir de js/marca.js. Precisa do Playwright.
import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
import { estadio, COR } from "../js/marca.js";
const { chromium } = createRequire(import.meta.url)("playwright");
const img = new URL("../img/", import.meta.url).pathname;

const dentro = estadio(true).replace("<svg ", '<svg x="6" y="11.5" width="52" height="42.5" ');
await writeFile(`${img}icone.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${COR.preto}"/>${dentro}</svg>\n`);

const b = await chromium.launch();
const p = await b.newPage();
const tirar = async (arquivo, w, h, corpo) => {
  await p.setViewportSize({ width: w, height: h });
  await p.setContent(`<link href="https://fonts.googleapis.com/css2?family=Saira:ital,wght@1,900&display=block" rel="stylesheet"><style>body{margin:0;height:100vh;background:${COR.preto};color:#fff;display:flex;align-items:center;justify-content:center;gap:34px;font:italic 900 176px/1 Saira;letter-spacing:-.045em}svg{width:var(--w)}</style>${corpo}`, { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: img + arquivo });
};
for (const [arquivo, t] of [["icon-192.png", 192], ["icon-512.png", 512], ["apple-touch-icon.png", 180]]) {
  await tirar(arquivo, t, t, `<div style="--w:${t * 0.74}px;display:contents">${estadio()}</div>`);
}
await tirar("og-image.png", 1200, 630, `<div style="--w:300px;display:contents">${estadio()}</div><span>arquiba</span>`);
await b.close();
