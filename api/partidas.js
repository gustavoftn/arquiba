// GET /api/partidas?mes=2026-12: jogos dos clubes da Arquiba no mês, com a nota da torcida.
import { timePorId } from "../js/times.js";
import { BASE, LIGAS, getJson, lerJogo } from "./_espn.js";
import { sql } from "./_sessao.js";

export default async function handler(req, res) {
  const mes = String(req.query?.mes || "");
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(mes)) return res.status(400).json({ erro: "Mês inválido" });
  const r = await Promise.allSettled(LIGAS.map(async (l) =>
    ((await getJson(`${BASE}/${l.codigo}/scoreboard?dates=${mes.replace("-", "")}&limit=300`)).events || []).map((e) => lerJogo(e, l))));
  if (r.every((x) => x.status === "rejected")) return res.status(502).json({ erro: "A ESPN não respondeu" });
  const jogos = r.flatMap((x) => (x.status === "fulfilled" ? x.value : []))
    .filter((j) => j.data && (timePorId(j.casa.id) || timePorId(j.fora.id)))
    .sort((a, b) => new Date(a.data) - new Date(b.data));
  const ids = jogos.map((j) => j.id);
  const extras = ids.length ? await sql`
    select p.id, (select round(avg(valor), 1)::float from nota where partida_id = p.id) as media,
      (select count(*)::int from nota where partida_id = p.id) as notas,
      (select count(*)::int from vou_ver where partida_id = p.id) as vou,
      (select count(*)::int from comentario where partida_id = p.id and not oculto) as comentarios
    from partida p where p.id = any(${ids})`.catch(() => []) : [];
  const por = new Map(extras.map((e) => [e.id, e]));
  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
  return res.status(200).json({ jogos: jogos.map((j) => ({ ...j, torcida: por.get(j.id) || null })) });
}
