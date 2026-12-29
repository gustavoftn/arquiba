import { timePorId } from "../js/times.js";

export const BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer";

export { LIGAS } from "../js/ligas.js";

export async function getJson(url) {
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

const ENCERRADOS = new Set(["STATUS_FINAL", "STATUS_FULL_TIME", "STATUS_FINAL_AET", "STATUS_FINAL_PEN"]);

// a_jogar | ao_vivo | intervalo | encerrado | adiado | cancelado
export function situacao(tipo) {
  const n = tipo?.name;
  if (ENCERRADOS.has(n)) return "encerrado";
  if (n === "STATUS_HALFTIME") return "intervalo";
  if (n === "STATUS_POSTPONED" || n === "STATUS_SUSPENDED") return "adiado";
  if (n === "STATUS_CANCELED" || n === "STATUS_ABANDONED") return "cancelado";
  if (tipo?.state === "in") return "ao_vivo";
  if (tipo?.state === "post") return "encerrado";
  return "a_jogar";
}

// O placar pode vir como número, texto ou objeto { value, displayValue }
function gols(score) {
  const v = score !== null && typeof score === "object" ? score.value ?? score.displayValue : score;
  if (v === null || v === undefined || v === "") return null;
  return Number.isFinite(Number(v)) ? Number(v) : null;
}

function lado(c, temPlacar) {
  const id = c?.team?.id ? String(c.team.id) : null;
  return {
    id,
    nome: timePorId(id)?.nome || (c?.team?.shortDisplayName || c?.team?.displayName || "A definir").trim(),
    escudo: c?.team?.logo || c?.team?.logos?.[0]?.href || null,
    gols: temPlacar ? gols(c?.score) : null,
    penaltis: temPlacar ? gols(c?.shootoutScore) : null,
  };
}

export function lerJogo(event, liga) {
  const comp = event.competitions?.[0] || {};
  const status = comp.status || event.status;
  const s = situacao(status?.type);
  const temPlacar = ["encerrado", "ao_vivo", "intervalo"].includes(s);
  const de = (l) => lado(comp.competitors?.find((c) => c.homeAway === l), temPlacar);
  return {
    id: String(event.id),
    liga: liga.codigo,
    competicao: liga.nome,
    data: event.date || comp.date,
    // false quando a ESPN só sabe o dia e usa um horário provisório
    horarioCerto: (event.timeValid ?? comp.timeValid) !== false,
    situacao: s,
    relogio: s === "ao_vivo" ? status?.displayClock || null : null,
    estadio: comp.venue?.fullName || null,
    casa: de("home"),
    fora: de("away"),
  };
}
