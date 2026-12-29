// O que a torcida fez em uma partida: torcidômetro, notas, craque, "vou ver" e comentários.
//   GET  /api/torcida?id=<evento>
//   POST /api/torcida { acao, id, liga, ... }
import { conferir, garantir, resumo } from "./_partidas.js";
import { Falha, lerCookie, rota, sql, texto, torcedorAtual, usuarioAtual } from "./_sessao.js";

const LIMITE_DENUNCIAS = 3;
const NINGUEM = "00000000-0000-0000-0000-000000000000";

async function estado(id, eu) {
  const [[g], notas, jogadores, craques, comentarios, [m]] = await Promise.all([
    sql`select (select count(*)::int from torcida where partida_id = ${id} and lado = 'casa') as casa,
      (select count(*)::int from torcida where partida_id = ${id} and lado = 'neutro') as neutro,
      (select count(*)::int from torcida where partida_id = ${id} and lado = 'fora') as fora,
      (select count(*)::int from vou_ver where partida_id = ${id}) as vou`,
    sql`select valor, count(*)::int as n from nota where partida_id = ${id} group by valor`,
    sql`select jogador_id as id, round(avg(valor), 1)::float as media, count(*)::int as n from nota_jogador where partida_id = ${id} group by jogador_id`,
    sql`select jogador_id as id, count(*)::int as n from craque where partida_id = ${id} group by jogador_id order by n desc, min(usuario_id::text)`,
    sql`select c.id::text, c.texto, c.minuto, c.placar, c.criado_em as quando, t.nome, t.time_id as time, c.usuario_id = ${eu} as meu,
        (select count(*)::int from curtida where comentario_id = c.id) as curtidas,
        exists(select 1 from curtida where comentario_id = c.id and usuario_id = ${eu}) as curti
      from comentario c join torcedor t using (usuario_id)
      where c.partida_id = ${id} and not c.oculto and not exists (select 1 from bloqueio b where (b.usuario_id = ${eu} and b.bloqueado_id = c.usuario_id) or (b.usuario_id = c.usuario_id and b.bloqueado_id = ${eu}))
      order by c.id desc limit 100`,
    sql`select (select lado from torcida where partida_id = ${id} and usuario_id = ${eu}) as lado,
      exists(select 1 from vou_ver where partida_id = ${id} and usuario_id = ${eu}) as vou,
      (select valor from nota where partida_id = ${id} and usuario_id = ${eu}) as nota,
      (select jogador_id from craque where partida_id = ${id} and usuario_id = ${eu}) as craque,
      exists(select 1 from favorita where partida_id = ${id} and usuario_id = ${eu}) as favorita,
      (select coalesce(jsonb_object_agg(jogador_id, valor), '{}') from nota_jogador where partida_id = ${id} and usuario_id = ${eu}) as jogadores`,
  ]);
  const total = notas.reduce((s, n) => s + n.n, 0);
  return {
    torcidometro: { casa: g.casa, neutro: g.neutro, fora: g.fora }, vou: g.vou,
    nota: { total, media: total ? Math.round((notas.reduce((s, n) => s + n.n * n.valor, 0) / total) * 10) / 10 : null, por: Object.fromEntries(notas.map((n) => [n.valor, n.n])) },
    jogadores: Object.fromEntries(jogadores.map((j) => [j.id, { media: j.media, n: j.n }])),
    craques, comentarios, eu: m,
  };
}

const valorDe = (v) => {
  if (v === null) return null;
  if (!Number.isInteger(v) || v < 1 || v > 10) throw new Falha(400, "A nota vai de 1 a 10.");
  return v;
};

async function encerrada(b) {
  if ((await garantir(String(b.id), b.liga)).situacao !== "encerrado") throw new Falha(400, "As notas abrem quando o jogo acaba.");
}

async function jogadorDe(b) {
  const jogador = texto(b.jogador, 20);
  const [p] = await sql`select 1 from escalado where partida_id = ${String(b.id)} and jogador_id = ${jogador}`;
  if (!p) throw new Falha(400, "Esse jogador não entrou em campo.");
  return jogador;
}

const comentarioDe = (b) => {
  if (!/^\d{1,18}$/.test(String(b.comentario))) throw new Falha(400, "Comentário não encontrado.");
  return String(b.comentario);
};

// Cada ação recebe o torcedor, o corpo e o id da partida; a resposta é sempre o estado atualizado
const FAZER = {
  async torcer(eu, b, id) {
    if (!["casa", "neutro", "fora"].includes(b.lado)) throw new Falha(400, "Escolha um lado.");
    if ((await garantir(id, b.liga)).situacao !== "a_jogar") throw new Falha(400, "O torcidômetro fecha quando a bola rola.");
    await sql`insert into torcida values (${eu.id}, ${id}, ${b.lado}) on conflict (partida_id, usuario_id) do update set lado = excluded.lado`;
  },
  async "vou-ver"(eu, b, id) {
    if (!b.sim) return sql`delete from vou_ver where partida_id = ${id} and usuario_id = ${eu.id}`;
    if ((await garantir(id, b.liga)).situacao !== "a_jogar") throw new Falha(400, "Esse jogo já começou.");
    await sql`insert into vou_ver (usuario_id, partida_id) values (${eu.id}, ${id}) on conflict do nothing`;
  },
  async nota(eu, b, id) {
    const v = valorDe(b.valor);
    if (v === null) return sql`delete from nota where partida_id = ${id} and usuario_id = ${eu.id}`;
    await encerrada(b);
    await sql`insert into nota (usuario_id, partida_id, valor) values (${eu.id}, ${id}, ${v}) on conflict (partida_id, usuario_id) do update set valor = excluded.valor`;
  },
  async "nota-jogador"(eu, b, id) {
    const v = valorDe(b.valor);
    await encerrada(b);
    const j = await jogadorDe(b);
    if (v === null) return sql`delete from nota_jogador where partida_id = ${id} and jogador_id = ${j} and usuario_id = ${eu.id}`;
    await sql`insert into nota_jogador values (${eu.id}, ${id}, ${j}, ${v}) on conflict (partida_id, jogador_id, usuario_id) do update set valor = excluded.valor`;
  },
  async craque(eu, b, id) {
    await encerrada(b);
    if (b.jogador === null) return sql`delete from craque where partida_id = ${id} and usuario_id = ${eu.id}`;
    const j = await jogadorDe(b);
    await sql`insert into craque values (${eu.id}, ${id}, ${j}) on conflict (partida_id, usuario_id) do update set jogador_id = excluded.jogador_id`;
  },
  async favoritar(eu, b, id) {
    if (!b.sim) return sql`delete from favorita where partida_id = ${id} and usuario_id = ${eu.id}`;
    await garantir(id, b.liga);
    const [{ n }] = await sql`select count(*)::int as n from favorita where usuario_id = ${eu.id} and partida_id <> ${id}`;
    if (n >= 3) throw new Falha(400, "Você já tem 3 favoritas. Tire uma antes de pôr outra.");
    await sql`insert into favorita (usuario_id, partida_id) values (${eu.id}, ${id}) on conflict do nothing`;
  },
  async comentar(eu, b, id) {
    const t = texto(b.texto, 280, "Escreva um comentário de até 280 caracteres.").trim();
    const [{ n }] = await sql`select count(*)::int as n from comentario where usuario_id = ${eu.id} and criado_em > now() - interval '1 minute'`;
    if (n >= 5) throw new Falha(429, "Calma, torcedor. Espere um minuto para comentar de novo.");
    await garantir(id, b.liga);
    // Com a bola rolando, o comentário guarda o minuto e o placar do lance
    let minuto = null, placar = null;
    const [p] = await sql`select situacao from partida where id = ${id}`;
    if (p.situacao === "ao_vivo" || p.situacao === "intervalo") {
      const { jogo: j } = await resumo(id, b.liga).catch(() => ({}));
      if (j && j.casa.gols !== null) { minuto = j.situacao === "intervalo" ? "Intervalo" : j.relogio; placar = `${j.casa.gols} x ${j.fora.gols}`; }
    }
    await sql`insert into comentario (usuario_id, partida_id, texto, minuto, placar) values (${eu.id}, ${id}, ${t}, ${minuto}, ${placar})`;
  },
  async "apagar-comentario"(eu, b) {
    await sql`delete from comentario where id = ${comentarioDe(b)} and usuario_id = ${eu.id}`;
  },
  async curtir(eu, b) {
    const c = comentarioDe(b);
    if (!b.sim) return sql`delete from curtida where comentario_id = ${c} and usuario_id = ${eu.id}`;
    await sql`insert into curtida (usuario_id, comentario_id) select ${eu.id}, id from comentario where id = ${c} and not oculto on conflict do nothing`;
  },
  async denunciar(eu, b) {
    const c = comentarioDe(b);
    await sql`insert into denuncia (usuario_id, comentario_id, motivo) select ${eu.id}, id, ${texto(b.motivo, 40)} from comentario where id = ${c} and usuario_id <> ${eu.id} on conflict do nothing`;
    // Some sozinho com denúncias de pessoas diferentes, até um moderador decidir
    await sql`update comentario set oculto = true where id = ${c} and not exists (select 1 from denuncia where comentario_id = ${c} and resolvida)
      and (select count(*) from denuncia where comentario_id = ${c}) >= ${LIMITE_DENUNCIAS}`;
  },
};

const ACOES = Object.fromEntries(Object.entries(FAZER).map(([nome, f]) => [nome, async (req, res, b) => {
  conferir(b.id, b.liga);
  const eu = await torcedorAtual(req, res);
  await f(eu, b, String(b.id));
  return estado(String(b.id), eu.id);
}]));

export default rota(async (req, res) => {
  const id = String(req.query?.id || "");
  if (!/^\d{1,12}$/.test(id)) throw new Falha(400, "Jogo não encontrado.");
  const user = lerCookie(req) ? await usuarioAtual(req, res).catch(() => null) : null;
  return estado(id, user?.id || NINGUEM);
}, ACOES);
