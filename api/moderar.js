// Denúncias em aberto, só para moderadores (coluna torcedor.moderador).
import { Falha, rota, sql, torcedorAtual } from "./_sessao.js";

async function moderador(req, res) {
  const eu = await torcedorAtual(req, res);
  if (!eu.moderador) throw new Falha(403, "Só moderadores abrem esta página.");
}

const abertas = async () => ({
  comentarios: await sql`select c.id::text, c.texto, c.oculto, t.nome, count(*)::int as n, string_agg(distinct d.motivo, ', ') as motivos
    from denuncia d join comentario c on c.id = d.comentario_id join torcedor t on t.usuario_id = c.usuario_id where not d.resolvida group by c.id, t.nome order by n desc limit 100`,
  perfis: await sql`select t.nome, t.bio, count(*)::int as n, string_agg(distinct d.motivo, ', ') as motivos
    from denuncia d join torcedor t on t.usuario_id = d.denunciado_id where not d.resolvida group by t.usuario_id order by n desc limit 100`,
});

export default rota(async (req, res) => { await moderador(req, res); return abertas(); }, {
  // manter: volta a aparecer e não some mais sozinho; remover: apaga
  async comentario(req, res, b) {
    await moderador(req, res);
    if (!/^\d{1,18}$/.test(String(b.id))) throw new Falha(400, "Comentário não encontrado.");
    if (b.remover) await sql`delete from comentario where id = ${String(b.id)}`;
    else {
      await sql`update denuncia set resolvida = true where comentario_id = ${String(b.id)}`;
      await sql`update comentario set oculto = false where id = ${String(b.id)}`;
    }
    return abertas();
  },
  // remover: apaga nome, bio e comentários; as notas ficam
  async perfil(req, res, b) {
    await moderador(req, res);
    const [p] = await sql`select usuario_id as id from torcedor where nome = ${String(b.nome)}`;
    if (!p) throw new Falha(404, "Torcedor não encontrado.");
    if (b.remover) {
      await sql`delete from comentario where usuario_id = ${p.id}`;
      await sql`update torcedor set nome = null, bio = '' where usuario_id = ${p.id}`;
    }
    await sql`update denuncia set resolvida = true where denunciado_id = ${p.id}`;
    return abertas();
  },
});
