// Perfis: ver, buscar, seguir, bloquear, listas e retrospectiva.
//   GET  /api/pessoas?nome=<usuario> | ?busca=<texto> | ?retro=<ano>
//   POST /api/pessoas { acao, ... }
import { conferir, garantir, jogoDe } from "./_partidas.js";
import { Falha, lerCookie, rota, sql, texto, torcedorAtual, usuarioAtual } from "./_sessao.js";

const NINGUEM = "00000000-0000-0000-0000-000000000000";
const nomeDe = (v) => String(v || "").toLowerCase().replace(/^@/, "").slice(0, 20);

async function pessoa(nome, eu) {
  const [p] = await sql`select usuario_id as id from torcedor where nome = ${nomeDe(nome)}`;
  if (!p) throw new Falha(404, "Torcedor não encontrado.");
  const [b] = await sql`select 1 from bloqueio where usuario_id = ${p.id} and bloqueado_id = ${eu}`;
  if (b) throw new Falha(404, "Torcedor não encontrado.");
  return p.id;
}

async function perfil(nome, eu) {
  const id = await pessoa(nome, eu);
  const [[t], dist, favoritas, ultimas, listas, itens] = await Promise.all([
    sql`select nome, bio, time_id as time, criado_em as desde, usuario_id = ${eu} as sou,
      (select count(*)::int from seguidor where seguido_id = ${id}) as seguidores,
      (select count(*)::int from seguidor where usuario_id = ${id}) as seguindo,
      exists(select 1 from seguidor where usuario_id = ${eu} and seguido_id = ${id}) as sigo,
      exists(select 1 from bloqueio where usuario_id = ${eu} and bloqueado_id = ${id}) as bloqueei,
      (select count(*)::int from comentario where usuario_id = ${id} and not oculto) as comentarios,
      (select count(*)::int from nota_jogador where usuario_id = ${id}) as notas_jogador,
      (select count(distinct p.liga)::int from nota n join partida p on p.id = n.partida_id where n.usuario_id = ${id}) as competicoes
      from torcedor where usuario_id = ${id}`,
    sql`select valor, count(*)::int as n from nota where usuario_id = ${id} group by valor`,
    sql`select p.*, n.valor from favorita f join partida p on p.id = f.partida_id left join nota n on n.partida_id = p.id and n.usuario_id = ${id} where f.usuario_id = ${id} order by f.criada_em`,
    sql`select p.*, n.valor from nota n join partida p on p.id = n.partida_id where n.usuario_id = ${id} order by p.data desc limit 50`,
    sql`select id::text, nome from lista where usuario_id = ${id} order by id desc`,
    sql`select lp.lista_id::text as lista, p.*, n.valor from lista_partida lp join lista l on l.id = lp.lista_id join partida p on p.id = lp.partida_id
      left join nota n on n.partida_id = p.id and n.usuario_id = ${id} where l.usuario_id = ${id} order by lp.criada_em`,
  ]);
  const comNota = (p) => ({ ...jogoDe(p), valor: p.valor });
  return {
    ...t, por: Object.fromEntries(dist.map((d) => [d.valor, d.n])),
    favoritas: favoritas.map(comNota), ultimas: ultimas.map(comNota),
    listas: listas.map((l) => ({ ...l, partidas: itens.filter((i) => i.lista === l.id).map(comNota) })),
  };
}

// O ano é o da partida, no horário de Brasília
async function retrospectiva(ano, id) {
  const linhas = await sql`select p.*, n.valor, extract(month from p.data at time zone 'America/Sao_Paulo')::int as mes
    from nota n join partida p on p.id = n.partida_id
    where n.usuario_id = ${id} and extract(year from p.data at time zone 'America/Sao_Paulo') = ${ano} order by n.valor desc, p.data desc`;
  const jogador = async (consulta) => (await consulta)[0] || null;
  const [craque, melhor] = await Promise.all([
    jogador(sql`select max(e.nome) as nome, count(*)::int as n from craque c join escalado e using (partida_id, jogador_id) join partida p on p.id = c.partida_id
      where c.usuario_id = ${id} and extract(year from p.data at time zone 'America/Sao_Paulo') = ${ano} group by c.jogador_id order by n desc, nome limit 1`),
    jogador(sql`select max(e.nome) as nome, round(avg(n.valor), 1)::float as media, count(*)::int as n from nota_jogador n join escalado e using (partida_id, jogador_id) join partida p on p.id = n.partida_id
      where n.usuario_id = ${id} and extract(year from p.data at time zone 'America/Sao_Paulo') = ${ano} group by n.jogador_id order by avg(n.valor) desc, n desc limit 1`),
  ]);
  const conta = (chaves) => {
    const m = new Map();
    chaves.forEach(([k, v]) => m.set(k, { ...v, n: (m.get(k)?.n || 0) + 1 }));
    return [...m.values()].sort((a, b) => b.n - a.n)[0] || null;
  };
  return {
    ano, total: linhas.length,
    media: linhas.length ? Math.round((linhas.reduce((s, l) => s + l.valor, 0) / linhas.length) * 10) / 10 : null,
    melhor: linhas[0] ? { ...jogoDe(linhas[0]), valor: linhas[0].valor } : null,
    pior: linhas.length > 1 ? { ...jogoDe(linhas.at(-1)), valor: linhas.at(-1).valor } : null,
    clube: conta(linhas.flatMap((l) => [[l.casa_id, { nome: l.casa_nome, escudo: l.casa_escudo }], [l.fora_id, { nome: l.fora_nome, escudo: l.fora_escudo }]])),
    mes: conta(linhas.map((l) => [l.mes, { mes: l.mes }])),
    gols: linhas.reduce((s, l) => s + (l.casa_gols || 0) + (l.fora_gols || 0), 0),
    craque, jogador: melhor,
  };
}

const minhaLista = async (eu, b) => {
  if (!/^\d{1,18}$/.test(String(b.lista))) throw new Falha(400, "Lista não encontrada.");
  const [l] = await sql`select id from lista where id = ${String(b.lista)} and usuario_id = ${eu.id}`;
  if (!l) throw new Falha(404, "Lista não encontrada.");
  return l.id;
};

const FAZER = {
  async seguir(eu, b) {
    const id = await pessoa(b.nome, eu.id);
    if (id === eu.id) throw new Falha(400, "Esse perfil é o seu.");
    if (!b.sim) return sql`delete from seguidor where usuario_id = ${eu.id} and seguido_id = ${id}`;
    const [bl] = await sql`select 1 from bloqueio where usuario_id = ${eu.id} and bloqueado_id = ${id}`;
    if (bl) throw new Falha(400, "Desbloqueie esse torcedor antes de seguir.");
    await sql`insert into seguidor values (${eu.id}, ${id}) on conflict do nothing`;
  },
  async bloquear(eu, b) {
    const id = await pessoa(b.nome, eu.id);
    if (id === eu.id) throw new Falha(400, "Esse perfil é o seu.");
    if (!b.sim) return sql`delete from bloqueio where usuario_id = ${eu.id} and bloqueado_id = ${id}`;
    await sql`insert into bloqueio values (${eu.id}, ${id}) on conflict do nothing`;
    await sql`delete from seguidor where (usuario_id = ${eu.id} and seguido_id = ${id}) or (usuario_id = ${id} and seguido_id = ${eu.id})`;
  },
  async denunciar(eu, b) {
    const id = await pessoa(b.nome, eu.id);
    if (id === eu.id) throw new Falha(400, "Esse perfil é o seu.");
    await sql`insert into denuncia (usuario_id, denunciado_id, motivo) values (${eu.id}, ${id}, ${texto(b.motivo, 40)}) on conflict do nothing`;
  },
  async "criar-lista"(eu, b) {
    const nome = texto(b.titulo, 40, "Dê um nome de até 40 letras para a lista.").trim();
    const [{ n }] = await sql`select count(*)::int as n from lista where usuario_id = ${eu.id}`;
    if (n >= 30) throw new Falha(400, "Você já tem 30 listas, que é o limite.");
    await sql`insert into lista (usuario_id, nome) values (${eu.id}, ${nome})`;
  },
  async "apagar-lista"(eu, b) { await sql`delete from lista where id = ${await minhaLista(eu, b)}`; },
  async "por-na-lista"(eu, b) {
    const lista = await minhaLista(eu, b);
    conferir(b.id, b.liga);
    const id = String(b.id);
    if (!b.sim) return sql`delete from lista_partida where lista_id = ${lista} and partida_id = ${id}`;
    const [{ n }] = await sql`select count(*)::int as n from lista_partida where lista_id = ${lista}`;
    if (n >= 100) throw new Falha(400, "Essa lista já tem 100 jogos, que é o limite.");
    await garantir(id, b.liga);
    await sql`insert into lista_partida (lista_id, partida_id) values (${lista}, ${id}) on conflict do nothing`;
  },
};

// Responde com o perfil da pessoa em questão ou, nas ações de lista, com o meu
const ACOES = Object.fromEntries(Object.entries(FAZER).map(([nome, f]) => [nome, async (req, res, b) => {
  const eu = await torcedorAtual(req, res);
  await f(eu, b);
  return perfil(b.nome || eu.nome, eu.id);
}]));

export default rota(async (req, res) => {
  const user = lerCookie(req) ? await usuarioAtual(req, res).catch(() => null) : null;
  const eu = user?.id || NINGUEM;
  const q = req.query || {};
  if (q.busca !== undefined) {
    const b = nomeDe(q.busca).replace(/[^a-z0-9_.]/g, "");
    if (b.length < 2) return { pessoas: [] };
    return { pessoas: await sql`select nome, time_id as time from torcedor t where starts_with(nome, ${b})
      and not exists (select 1 from bloqueio where usuario_id = t.usuario_id and bloqueado_id = ${eu}) order by nome limit 20` };
  }
  if (q.retro !== undefined) {
    if (!user) throw new Falha(401, "Entre na sua conta para ver a retrospectiva.");
    if (!/^20\d\d$/.test(q.retro)) throw new Falha(400, "Ano inválido.");
    return retrospectiva(Number(q.retro), user.id);
  }
  return perfil(q.nome, eu);
}, ACOES);
