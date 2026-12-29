// GET /api/rankings?tipo=partidas|jogadores&periodo=mes|ano|sempre
// A ordem puxa quem tem poucos votos para perto de 6, para uma nota 10 isolada não liderar.
import { jogoDe } from "./_partidas.js";
import { sql } from "./_sessao.js";

export default async function handler(req, res) {
  const { tipo, periodo } = req.query || {};
  const desde = new Date(Date.now() - ({ mes: 30, ano: 365 }[periodo] || 36500) * 864e5).toISOString();
  try {
    const itens = tipo === "jogadores"
      ? await sql`select max(e.nome) as nome, (array_agg(e.time_id order by p.data desc))[1] as time, round(avg(n.valor), 1)::float as media, count(*)::int as votos,
            count(distinct n.partida_id)::int as jogos
          from nota_jogador n join escalado e using (partida_id, jogador_id) join partida p on p.id = n.partida_id
          where p.data > ${desde} group by n.jogador_id order by (sum(n.valor) + 18.0) / (count(*) + 3) desc, votos desc limit 50`
      : (await sql`select p.*, x.media, x.votos from (select partida_id, round(avg(valor), 1)::float as media, count(*)::int as votos, (sum(valor) + 18.0) / (count(*) + 3) as peso
            from nota group by partida_id) x join partida p on p.id = x.partida_id where p.data > ${desde} order by x.peso desc, x.votos desc limit 50`)
        .map((p) => ({ jogo: jogoDe(p), media: p.media, votos: p.votos }));
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
    return res.status(200).json({ itens });
  } catch (e) {
    console.error("api/rankings:", e.message);
    return res.status(502).json({ erro: "O ranking não carregou. Tente de novo." });
  }
}
