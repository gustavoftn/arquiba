// Partidas guardadas no banco: só entram as que alguém avaliou, comentou ou marcou.
import { BASE, LIGAS, getJson, lerJogo } from "./_espn.js";
import { Falha, sql } from "./_sessao.js";

export const minuto = (m) => {
  const [a, b] = String(m || "999").replace(/'/g, "").split("+");
  return Number(a) + (Number(b) || 0) / 100;
};

export function conferir(id, codigo) {
  const liga = LIGAS.find((l) => l.codigo === codigo);
  if (!/^\d{1,12}$/.test(String(id)) || !liga) throw new Falha(400, "Jogo não encontrado.");
  return liga;
}

// Resumo da ESPN: { jogo, escalacoes }. Quem saiu do banco entra em "entraram".
export async function resumo(id, codigo) {
  const liga = conferir(id, codigo);
  const d = await getJson(`${BASE}/${liga.codigo}/summary?event=${id}`);
  const comp = d.header?.competitions?.[0];
  if (!comp) throw new Error("resumo sem jogo");
  const jogo = lerJogo({ id, competitions: [{ ...comp, venue: d.gameInfo?.venue || comp.venue }] }, liga);
  const pessoa = (p) => ({ id: String(p.athlete?.id || ""), numero: p.jersey || "", nome: p.athlete?.displayName || "" });
  const escalacoes = (d.rosters || []).map((r) => ({
    time: String(r.team?.id || ""),
    formacao: r.formation || null,
    titulares: (r.roster || []).filter((p) => p.starter)
      .sort((a, b) => (Number(a.formationPlace) || 99) - (Number(b.formationPlace) || 99)).map(pessoa),
    entraram: (r.roster || []).filter((p) => !p.starter && p.subbedIn).map(pessoa),
  })).filter((r) => r.titulares.length);
  return { jogo, escalacoes, bruto: d };
}

export async function gravar({ jogo: j, escalacoes }) {
  await sql`insert into partida (id, liga, competicao, data, situacao, casa_id, casa_nome, casa_escudo, casa_gols, fora_id, fora_nome, fora_escudo, fora_gols)
    values (${j.id}, ${j.liga}, ${j.competicao}, ${j.data}, ${j.situacao}, ${j.casa.id}, ${j.casa.nome}, ${j.casa.escudo}, ${j.casa.gols}, ${j.fora.id}, ${j.fora.nome}, ${j.fora.escudo}, ${j.fora.gols})
    on conflict (id) do update set data = excluded.data, situacao = excluded.situacao, casa_id = excluded.casa_id, casa_nome = excluded.casa_nome,
      casa_escudo = excluded.casa_escudo, casa_gols = excluded.casa_gols, fora_id = excluded.fora_id, fora_nome = excluded.fora_nome,
      fora_escudo = excluded.fora_escudo, fora_gols = excluded.fora_gols, atualizada_em = now()`;
  const linhas = j.situacao === "encerrado" ? escalacoes.flatMap((e) => [
    ...e.titulares.map((p) => ({ ...p, time: e.time, titular: true })),
    ...e.entraram.map((p) => ({ ...p, time: e.time, titular: false })),
  ]).filter((p) => p.id && p.nome) : [];
  if (linhas.length) {
    await sql`insert into escalado (partida_id, jogador_id, time_id, nome, numero, titular)
      select ${j.id}, x.id, x.time, x.nome, x.numero, x.titular from jsonb_to_recordset(${JSON.stringify(linhas)}::jsonb)
        as x(id text, time text, nome text, numero text, titular boolean)
      on conflict (partida_id, jogador_id) do nothing`;
  }
}

// Confere o jogo na ESPN e deixa no banco. Jogo encerrado com escalação não muda mais.
export async function garantir(id, codigo) {
  conferir(id, codigo);
  const [p] = await sql`select situacao, exists(select 1 from escalado where partida_id = id) as completa from partida where id = ${id}`;
  if (p?.situacao === "encerrado" && p.completa) return { situacao: "encerrado" };
  let r;
  try { r = await resumo(id, codigo); } catch { throw new Falha(502, "A ESPN não respondeu. Tente de novo em instantes."); }
  if (!r.jogo.data) throw new Falha(400, "Jogo não encontrado.");
  await gravar(r);
  return r.jogo;
}

// Colunas de partida no mesmo formato que a página usa para os jogos da ESPN
export const jogoDe = (p) => ({
  id: p.id, liga: p.liga, competicao: p.competicao, data: p.data, situacao: p.situacao, horarioCerto: true, relogio: null, estadio: null,
  casa: { id: p.casa_id, nome: p.casa_nome, escudo: p.casa_escudo, gols: p.casa_gols, penaltis: null },
  fora: { id: p.fora_id, nome: p.fora_nome, escudo: p.fora_escudo, gols: p.fora_gols, penaltis: null },
});
