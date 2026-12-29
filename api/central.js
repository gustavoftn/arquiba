// GET /api/central?time=<id>: jogos do clube em todas as competições e a tabela da divisão dele.
import { timePorId } from "../js/times.js";
import { BASE, LIGAS, getJson, situacao } from "./_espn.js";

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

function lerJogo(event, liga) {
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

async function jogosDaLiga(liga, id) {
  const url = `${BASE}/${liga.codigo}/teams/${id}/schedule`;
  const partes = await Promise.allSettled([getJson(url), getJson(`${url}?fixture=true`)]);
  if (partes.every((p) => p.status === "rejected")) throw partes[0].reason;
  return partes.flatMap((p) => (p.status === "fulfilled" ? p.value.events || [] : [])).map((e) => lerJogo(e, liga));
}

async function tabela(codigo, ano) {
  const d = await getJson(`https://site.web.api.espn.com/apis/v2/sports/soccer/${codigo}/standings${ano ? `?season=${ano}` : ""}`);
  const grupo = d.children?.[0]?.standings || d.standings || {};
  const clubes = (grupo.entries || []).map((e) => {
    const s = Object.fromEntries((e.stats || []).map((x) => [x.name, Number(x.value) || 0]));
    const id = String(e.team.id);
    return {
      id,
      nome: timePorId(id)?.nome || e.team.shortDisplayName || e.team.displayName,
      escudo: e.team.logos?.[0]?.href || null,
      posicao: s.rank, pontos: s.points, jogos: s.gamesPlayed, vitorias: s.wins, empates: s.ties,
      derrotas: s.losses, pro: s.pointsFor, contra: s.pointsAgainst, saldo: s.pointDifferential,
    };
  }).sort((a, b) => a.posicao - b.posicao);
  return { codigo, temporada: grupo.season || ano || null, clubes };
}

// Tabelas em que o clube aparece, da mais nova para a mais antiga. Quando a temporada acaba,
// busca também a do ano seguinte, na divisão em que o clube estiver (ele pode ter subido ou caído).
async function tabelasDoClube(id) {
  const atuais = await Promise.allSettled([tabela("bra.1"), tabela("bra.2")]);
  const ok = atuais.filter((r) => r.status === "fulfilled").map((r) => r.value);
  if (!ok.length) throw atuais[0].reason;
  const encerradas = ok.filter((t) => t.clubes.length && t.clubes.every((c) => c.jogos >= 38));
  const novas = await Promise.allSettled(encerradas.map((t) => tabela(t.codigo, t.temporada + 1)));
  const futuras = novas.filter((r) => r.status === "fulfilled").map((r) => r.value);
  return [...futuras, ...ok]
    .filter((t) => t.clubes.some((c) => c.id === id))
    .map((t) => ({ ...t, nome: t.codigo === "bra.1" ? "Série A" : "Série B" }));
}

export default async function handler(req, res) {
  const time = timePorId(req.query?.time);
  if (!time) return res.status(400).json({ erro: "Time não encontrado" });

  const ligas = LIGAS.filter((l) => !l.ufs || l.ufs.includes(time.uf));
  const [agendas, tab] = await Promise.all([
    Promise.allSettled(ligas.map((l) => jogosDaLiga(l, time.id))),
    tabelasDoClube(time.id).catch(() => null),
  ]);

  // Uma competição que o clube não disputa pode responder erro; só é falha se nenhuma responder
  if (agendas.every((a) => a.status === "rejected")) {
    return res.status(502).json({ erro: "A ESPN não respondeu" });
  }
  const unicos = new Map();
  agendas.forEach((a) => a.status === "fulfilled" && a.value.forEach((j) => unicos.set(j.id, j)));
  const jogos = [...unicos.values()].filter((j) => j.data).sort((a, b) => new Date(a.data) - new Date(b.data));

  const aoVivo = jogos.some((j) => j.situacao === "ao_vivo" || j.situacao === "intervalo");
  res.setHeader("Cache-Control", aoVivo ? "s-maxage=30, stale-while-revalidate=30" : "s-maxage=300, stale-while-revalidate=600");
  return res.status(200).json({ time: time.id, jogos, tabelas: tab || [], tabelaFalhou: tab === null });
}
