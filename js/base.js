// Peças usadas por todas as telas: datas, cores, camisas e escudos.
export const $ = (s, el = document) => el.querySelector(s);
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (m) => `&#${m.charCodeAt(0)};`);

// ---------- Datas, sempre em Brasília ----------
export const fmt = (o) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", ...o });
export const F = {
  chave: new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }),
  dia: fmt({ day: "2-digit", month: "2-digit" }),
  longo: fmt({ weekday: "long", day: "numeric", month: "long" }),
  semana: fmt({ weekday: "short" }),
  mes: fmt({ month: "long", year: "numeric" }),
  hora: fmt({ hour: "2-digit", minute: "2-digit" }),
};
export const chave = (d) => F.chave.format(new Date(d));
export const hora = (j) => (j.horarioCerto ? F.hora.format(new Date(j.data)).replace(":", "h") : "Horário a definir");
export const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const semana = (d) => F.semana.format(new Date(d)).replace(".", "");
export const diasAte = (d) => Math.round((Date.parse(chave(d)) - Date.parse(chave(Date.now()))) / 864e5);
export const quando = (d) => { const n = diasAte(d); return n <= 0 ? "Hoje" : n === 1 ? "Amanhã" : `Faltam ${n} dias`; };

// ---------- Cores do clube ----------
export const luz = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
export const tintaPara = (cor) => (contraste(cor, "#ffffff") >= 4.5 ? "#ffffff" : contraste(cor, "#000000") >= 4.5 ? "#000000" : "#ffffff");

export const camisa = (t, classe = "") => t
  ? `<div class="pano p-${t.padrao} ${classe}" style="${t.cores.map((v, i) => `--c${i + 1}:${v}`).join(";")}">`
  : `<div class="pano p-neutro ${classe}">`;

export function vestir(t) {
  const r = document.documentElement;
  const escuro = r.dataset.tema === "escuro";
  const [fundo, texto] = escuro ? ["#232628", "#ffffff"] : ["#ffffff", "#000000"];
  // Destaque: a primeira cor do clube que se lê sobre os cartões do tema; sem clube, o verde da marca
  const marca = escuro ? "#3ecb6c" : "#147a36";
  const destaque = t ? t.cores.find((v) => contraste(v, fundo) >= 4.5) || texto : marca;
  r.style.setProperty("--destaque", destaque);
  r.style.setProperty("--no-destaque", tintaPara(destaque));
}

// Escudos da ESPN têm 500px; o redimensionador dela entrega no tamanho usado (2x para telas densas)
export const menor = (src, tam) => src.replace(/^https:\/\/a\.espncdn\.com(\/i\/.+)$/, `https://a.espncdn.com/combiner/i?img=$1&w=${tam * 2}&h=${tam * 2}`);
export const img = (src, tam) => src
  ? `<img src="${esc(menor(src, tam))}" alt="" width="${tam}" height="${tam}">`
  : `<span class="sem-escudo" style="width:${tam}px;height:${tam}px"></span>`;
export const disco = (src, tam, nome) => `<span class="disco">${src ? img(src, tam) : `<b>${esc(nome.charAt(0))}</b>`}</span>`;
export const semAcento = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export const SITUACAO = { a_jogar: "A jogar", ao_vivo: "Ao vivo", intervalo: "Intervalo", encerrado: "Encerrado", adiado: "Adiado", cancelado: "Cancelado" };
export const rolando = (j) => j.situacao === "ao_vivo" || j.situacao === "intervalo";
export const placar = (j) => (j.casa.gols === null || j.fora.gols === null ? "x" : `${j.casa.gols} x ${j.fora.gols}`);
export const penaltis = (j) => (j.casa.penaltis !== null && j.fora.penaltis !== null ? `Pênaltis: ${j.casa.penaltis} x ${j.fora.penaltis}` : "");
export const linkJogo = (j) => `#partida/${j.liga}/${j.id}`;
