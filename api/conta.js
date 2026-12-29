// Conta do torcedor. O navegador só fala com esta função; ela fala com o login do Neon e com o banco.
// A sessão fica num cookie HttpOnly do próprio site, que o JavaScript da página não lê.
//   GET  /api/conta                     -> { usuario: { email, time, nome, bio, ligas } | null, google }
//   POST /api/conta { acao, ... }       ver ACOES
import { timePorId } from "../js/times.js";
import { LIGAS } from "./_espn.js";
import { COOKIE_GOOGLE, Falha, gravarCookie, lerCookie, login, rota, site, sql, texto, usuarioAtual } from "./_sessao.js";

async function comTime(user) {
  const [t] = await sql`select time_id, nome, bio, ligas, moderador from torcedor where usuario_id = ${user.id}`;
  return { email: user.email, time: t?.time_id || null, nome: t?.nome || null, bio: t?.bio || "", ligas: t?.ligas || [], moderador: !!t?.moderador };
}

const ACOES = {
  async entrar(req, res, b) {
    const r = await login(req, "/sign-in/email", { corpo: { email: texto(b.email, 254), password: texto(b.senha, 200) } });
    if (!r.sessao) throw new Falha(502, "Não deu para falar com o servidor. Tente de novo.");
    gravarCookie(req, res, r.sessao);
    return { usuario: await comTime(r.dados.user) };
  },
  async criar(req, res, b) {
    const email = texto(b.email, 254);
    const r = await login(req, "/sign-up/email", { corpo: { email, password: texto(b.senha, 200), name: email.split("@")[0] } });
    if (!r.sessao) throw new Falha(502, "A conta foi criada. Use Entrar para continuar.");
    gravarCookie(req, res, r.sessao);
    return { usuario: { email: r.dados.user.email, time: null, nome: null, ligas: [] } };
  },
  async sair(req, res) {
    const sessao = lerCookie(req);
    gravarCookie(req, res, null);
    // Mesmo se o Neon não responder, o cookie some deste aparelho
    if (sessao) await login(req, "/sign-out", { corpo: {}, sessao }).catch(() => {});
    return { usuario: null };
  },
  async "pedir-senha"(req, res, b) {
    await login(req, "/request-password-reset", { corpo: { email: texto(b.email, 254), redirectTo: `${site(req).origem}/` } });
    return {};
  },
  async "trocar-senha"(req, res, b) {
    await login(req, "/reset-password", { corpo: { newPassword: texto(b.senha, 200), token: texto(b.token, 500) } });
    return {};
  },
  async "salvar-time"(req, res, b) {
    const time = timePorId(b.time);
    if (!time) throw new Falha(400, "Time não encontrado.");
    const user = await usuarioAtual(req, res);
    if (!user) throw new Falha(401, "Sua sessão terminou. Saia e entre de novo.");
    await sql`insert into torcedor (usuario_id, time_id) values (${user.id}, ${time.id})
      on conflict (usuario_id) do update set time_id = excluded.time_id, atualizado_em = now()`;
    return { usuario: await comTime(user) };
  },
  async "salvar-perfil"(req, res, b) {
    const user = await usuarioAtual(req, res);
    if (!user) throw new Falha(401, "Sua sessão terminou. Saia e entre de novo.");
    const nome = String(b.nome || "").trim().toLowerCase().replace(/^@/, "");
    if (!/^[a-z0-9_.]{3,20}$/.test(nome)) throw new Falha(400, "Use de 3 a 20 letras sem acento, números, ponto ou underline.");
    const bio = String(b.bio || "").trim().slice(0, 160);
    const ligas = LIGAS.map((l) => l.codigo).filter((l) => Array.isArray(b.ligas) && b.ligas.includes(l));
    try {
      await sql`insert into torcedor (usuario_id, nome, bio, ligas) values (${user.id}, ${nome}, ${bio}, ${ligas})
        on conflict (usuario_id) do update set nome = excluded.nome, bio = excluded.bio, ligas = excluded.ligas, atualizado_em = now()`;
    } catch (e) {
      if (e.code === "23505") throw new Falha(400, "Esse nome já está em uso. Tente outro.");
      throw e;
    }
    return { usuario: await comTime(user) };
  },
  // Apaga perfil, notas, comentários e tudo o que está ligado a ele
  async "apagar-perfil"(req, res, b) {
    const user = await usuarioAtual(req, res);
    if (!user) throw new Falha(401, "Sua sessão terminou. Saia e entre de novo.");
    if (b.confirmo !== true) throw new Falha(400, "Confirme para apagar.");
    await sql`delete from torcedor where usuario_id = ${user.id}`;
    return { usuario: await comTime(user) };
  },
  async google(req, res) {
    if (!process.env.GOOGLE_LIGADO) throw new Falha(400, "O login com Google ainda não está ligado.");
    const volta = `${site(req).origem}/api/google`;
    const r = await login(req, "/sign-in/social", { corpo: { provider: "google", callbackURL: volta, errorCallbackURL: `${volta}?falhou=1`, disableRedirect: true } });
    if (!r.desafio || !r.dados?.url) throw new Falha(502, "O Google não respondeu. Tente de novo.");
    res.setHeader("Set-Cookie", `${COOKIE_GOOGLE}=${r.desafio}; Path=/api/google; HttpOnly; SameSite=Lax; Max-Age=600${site(req).local ? "" : "; Secure"}`);
    return { url: r.dados.url };
  },
};

export default rota(async (req, res) => {
  const user = await usuarioAtual(req, res);
  return { usuario: user && (await comTime(user)), google: !!process.env.GOOGLE_LIGADO };
}, ACOES);
