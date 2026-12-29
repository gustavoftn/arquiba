// GET /api/jogo?id=<evento>&liga=<codigo>: placar, gols, escalações, estádio e transmissão de um jogo.
import { Falha } from "./_sessao.js";
import { minuto, resumo } from "./_partidas.js";

export default async function handler(req, res) {
  try {
    const { jogo, escalacoes, bruto: d } = await resumo(String(req.query?.id || ""), String(req.query?.liga || ""));
    const comp = d.header.competitions[0];
    const gols = (d.keyEvents || comp.details || [])
      .filter((e) => e.scoringPlay && !e.shootout)
      .map((e) => ({
        time: e.team?.id ? String(e.team.id) : null,
        jogador: e.participants?.[0]?.athlete?.displayName || "Gol",
        minuto: e.clock?.displayValue || "",
        contra: /own goal/i.test(e.type?.text || ""),
        penalti: /penalty/i.test(e.type?.text || ""),
      }))
      .sort((a, b) => minuto(a.minuto) - minuto(b.minuto));
    const canais = (d.broadcasts || []).flatMap((b) => b?.names || b?.media?.shortName || []);
    const vivo = jogo.situacao === "ao_vivo" || jogo.situacao === "intervalo";
    res.setHeader("Cache-Control", vivo ? "s-maxage=20, stale-while-revalidate=20" : "s-maxage=60, stale-while-revalidate=300");
    return res.status(200).json({ jogo, cidade: d.gameInfo?.venue?.address?.city || null, canais: [...new Set(canais)], gols, escalacoes });
  } catch (e) {
    if (e instanceof Falha) return res.status(e.status).json({ erro: e.message });
    return res.status(502).json({ erro: "A ESPN não respondeu" });
  }
}
