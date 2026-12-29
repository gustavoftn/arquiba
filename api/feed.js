// GET /api/feed?de=seguindo|todos|time&antes=<data>: notas e comentários mais recentes.
import { jogoDe } from "./_partidas.js";
import { Falha, lerCookie, rota, sql, usuarioAtual } from "./_sessao.js";

const NINGUEM = "00000000-0000-0000-0000-000000000000";
const PAGINA = 30;

export default rota(async (req, res) => {
  const user = lerCookie(req) ? await usuarioAtual(req, res).catch(() => null) : null;
  const eu = user?.id || NINGUEM;
  const de = ["seguindo", "time"].includes(req.query?.de) ? req.query.de : "todos";
  if (de !== "todos" && !user) throw new Falha(401, "Entre na sua conta para ver essa parte do feed.");
  const antes = Date.parse(req.query?.antes || "") ? new Date(req.query.antes).toISOString() : "2999-01-01";
  const linhas = await sql`
    with gente as (
      select usuario_id, nome, time_id from torcedor t where nome is not null
        and not exists (select 1 from bloqueio b where (b.usuario_id = ${eu} and b.bloqueado_id = t.usuario_id) or (b.usuario_id = t.usuario_id and b.bloqueado_id = ${eu}))
        and (${de} = 'todos' or (${de} = 'seguindo' and exists (select 1 from seguidor where usuario_id = ${eu} and seguido_id = t.usuario_id))
          or (${de} = 'time' and time_id = (select time_id from torcedor where usuario_id = ${eu})))
    ), itens as (
      (select 'nota' as tipo, n.usuario_id, n.partida_id, n.valor, null::text as texto, null::text as minuto, null::text as placar, n.criada_em as quando
        from nota n where n.usuario_id in (select usuario_id from gente) and n.criada_em < ${antes} order by n.criada_em desc limit ${PAGINA})
      union all
      (select 'comentario', c.usuario_id, c.partida_id, null, c.texto, c.minuto, c.placar, c.criado_em
        from comentario c where c.usuario_id in (select usuario_id from gente) and not c.oculto and c.criado_em < ${antes} order by c.criado_em desc limit ${PAGINA})
    )
    select i.tipo, i.valor, i.texto, i.minuto, i.placar, i.quando, g.nome as autor, g.time_id as autor_time, p.*
    from itens i join gente g using (usuario_id) join partida p on p.id = i.partida_id order by i.quando desc limit ${PAGINA}`;
  return {
    itens: linhas.map((l) => ({ tipo: l.tipo, valor: l.valor, texto: l.texto, minuto: l.minuto, placar: l.placar, quando: l.quando, nome: l.autor, time: l.autor_time, jogo: jogoDe(l) })),
    mais: linhas.length === PAGINA,
  };
});
