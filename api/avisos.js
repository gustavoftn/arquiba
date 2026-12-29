// Avisos no celular e no navegador para quem marcou "Vou ver".
//   GET  /api/avisos            chave pública para inscrever o aparelho
//   GET  /api/avisos?enviar=1   chamado a cada 5 minutos por .github/workflows/avisos.yml. Não precisa de
//                               senha: cada aviso sai uma vez só e a checagem roda no máximo 1 vez por minuto
//   POST /api/avisos { acao: inscrever | cancelar, inscricao }
import * as webpush from "web-push";
import { garantir, jogoDe } from "./_partidas.js";
import { Falha, rota, sql, texto, torcedorAtual } from "./_sessao.js";

// Só servidores de aviso dos navegadores; impede usar o site para chamar outros endereços
const SERVIDORES = /^https:\/\/([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)\//;

async function mandar(p, titulo, corpo) {
  const alvos = await sql`select i.* from vou_ver v join inscricao i using (usuario_id) where v.partida_id = ${p.id}`;
  await Promise.allSettled(alvos.map(async (a) => {
    try {
      await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } },
        JSON.stringify({ titulo, corpo, url: `/#partida/${p.liga}/${p.id}` }), { TTL: 3600, timeout: 8000 });
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await sql`delete from inscricao where endpoint = ${a.endpoint}`;
      else console.error("aviso:", e.statusCode || e.message);
    }
  }));
  return alvos.length;
}

async function enviar() {
  const [vez] = await sql`update controle set quando = now() where chave = 'avisos' and quando < now() - interval '1 minute' returning 1`;
  if (!vez) return { enviados: 0 };
  webpush.setVapidDetails("https://arquiba.vercel.app", process.env.VAPID_PUBLICA, process.env.VAPID_PRIVADA);
  const perto = await sql`select id, liga from partida p where exists (select 1 from vou_ver where partida_id = p.id)
    and ((aviso_inicio is null and data between now() and now() + interval '40 minutes') or (aviso_fim is null and data between now() - interval '5 hours' and now() - interval '90 minutes'))`;
  let enviados = 0;
  for (const { id, liga } of perto) {
    // Confere na ESPN antes de avisar: o jogo pode ter sido adiado
    try { await garantir(id, liga); } catch { continue; }
    const [p] = await sql`select * from partida where id = ${id}`;
    const falta = Math.round((new Date(p.data) - Date.now()) / 6e4);
    const confronto = `${p.casa_nome} x ${p.fora_nome}`;
    if (p.situacao === "a_jogar" && falta > 0 && falta <= 40) {
      const [meu] = await sql`update partida set aviso_inicio = now() where id = ${id} and aviso_inicio is null returning 1`;
      if (meu) enviados += await mandar(p, `Começa em ${falta} min`, `${confronto}, ${p.competicao}`);
    } else if (p.situacao === "encerrado") {
      const [meu] = await sql`update partida set aviso_fim = now() where id = ${id} and aviso_fim is null returning 1`;
      const j = jogoDe(p);
      if (meu) enviados += await mandar(p, "Fim de jogo", `${p.casa_nome} ${j.casa.gols ?? ""} x ${j.fora.gols ?? ""} ${p.fora_nome}. Dê a sua nota.`);
    }
  }
  return { enviados };
}

export default rota((req) => (req.query?.enviar ? enviar() : { chave: process.env.VAPID_PUBLICA || null }), {
  async inscrever(req, res, b) {
    const eu = await torcedorAtual(req, res);
    const { endpoint, keys } = b.inscricao || {};
    if (!SERVIDORES.test(texto(endpoint, 1000))) throw new Falha(400, "Este navegador não é compatível com os avisos.");
    await sql`insert into inscricao values (${endpoint}, ${eu.id}, ${texto(keys?.p256dh, 200)}, ${texto(keys?.auth, 100)})
      on conflict (endpoint) do update set usuario_id = excluded.usuario_id, p256dh = excluded.p256dh, auth = excluded.auth`;
    return {};
  },
  async cancelar(req, res, b) {
    const eu = await torcedorAtual(req, res);
    await sql`delete from inscricao where endpoint = ${texto(b.inscricao?.endpoint, 1000)} and usuario_id = ${eu.id}`;
    return {};
  },
});
