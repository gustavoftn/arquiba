// GET /api/jogo?id=<evento>&liga=<codigo>: gols, escalações, estádio e transmissão de um jogo.
import { BASE, LIGAS, getJson } from "./_espn.js";

const minuto = (m) => {
  const [a, b] = String(m || "999").replace(/'/g, "").split("+");
  return Number(a) + (Number(b) || 0) / 100;
};

export default async function handler(req, res) {
  const id = String(req.query?.id || "");
  const liga = String(req.query?.liga || "");
  if (!/^\d+$/.test(id) || !LIGAS.some((l) => l.codigo === liga)) {
    return res.status(400).json({ erro: "Jogo inválido" });
  }
  try {
    const d = await getJson(`${BASE}/${liga}/summary?event=${id}`);
    const comp = d.header?.competitions?.[0] || {};
    const local = d.gameInfo?.venue || comp.venue || {};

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

    const escalacoes = (d.rosters || []).map((r) => ({
      time: String(r.team?.id || ""),
      formacao: r.formation || null,
      titulares: (r.roster || [])
        .filter((p) => p.starter)
        .sort((a, b) => (Number(a.formationPlace) || 99) - (Number(b.formationPlace) || 99))
        .map((p) => ({ numero: p.jersey || "", nome: p.athlete?.displayName || "" })),
    })).filter((r) => r.titulares.length);

    const canais = (d.broadcasts || []).flatMap((b) => b?.names || b?.media?.shortName || []);
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
    return res.status(200).json({
      estadio: local.fullName || null,
      cidade: local.address?.city || null,
      canais: [...new Set(canais)],
      gols,
      escalacoes,
    });
  } catch {
    return res.status(502).json({ erro: "A ESPN não respondeu" });
  }
}
