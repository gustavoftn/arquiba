// Conta do torcedor. O navegador só fala com esta função; ela fala com o login do Neon e com o banco.
// A sessão fica num cookie HttpOnly do próprio site, que o JavaScript da página não lê.
//   GET  /api/conta                     -> { usuario: { email, time } | null }
//   POST /api/conta { acao, ... }       acao: entrar, criar, sair, pedir-senha, trocar-senha, salvar-time
import { neon } from "@neondatabase/serverless";
import { timePorId } from "../js/times.js";

const COOKIE = "arquiba_sessao";
const COOKIE_NEON = "__Secure-neon-auth.session_token";
const SEMANA = 7 * 24 * 60 * 60;

class Falha extends Error {
  constructor(status, erro) { super(erro); this.status = status; }
}

const MENSAGENS = {
  INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha não conferem.",
  USER_ALREADY_EXISTS: "Esse e-mail já tem conta. Use Entrar.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Esse e-mail já tem conta. Use Entrar.",
  INVALID_EMAIL: "Esse e-mail não é válido.",
  PASSWORD_TOO_SHORT: "A senha precisa de pelo menos 8 caracteres.",
  PASSWORD_TOO_LONG: "Essa senha é longa demais. Use até 128 caracteres.",
  INVALID_TOKEN: "Esse link expirou ou já foi usado. Peça outro em Esqueci a senha.",
};

const site = (req) => {
  const host = req.headers.host;
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  return { origem: `${local ? "http" : "https"}://${host}`, local };
};

function gravarCookie(req, res, valor) {
  const seguro = site(req).local ? "" : "; Secure";
  res.setHeader("Set-Cookie", `${COOKIE}=${valor || ""}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${valor ? SEMANA : 0}${seguro}`);
}

const lerCookie = (req) => String(req.headers.cookie || "").split(/;\s*/)
  .find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) || null;

// Devolve { dados, sessao }: "sessao" só vem quando o Neon cria ou renova a sessão
async function login(req, caminho, { corpo, sessao } = {}) {
  const r = await fetch(process.env.NEON_AUTH_URL + caminho, {
    method: corpo ? "POST" : "GET",
    headers: {
      Origin: site(req).origem,
      ...(corpo && { "Content-Type": "application/json" }),
      ...(sessao && { Cookie: `${COOKIE_NEON}=${sessao}` }),
    },
    body: corpo && JSON.stringify(corpo),
    signal: AbortSignal.timeout(10000),
  });
  const dados = await r.json().catch(() => null);
  if (!r.ok) {
    if (r.status === 429) throw new Falha(429, "Muitas tentativas. Espere alguns minutos e tente de novo.");
    if (!MENSAGENS[dados?.code]) console.error("login do Neon:", caminho, r.status, dados?.code);
    throw new Falha(r.status < 500 ? 400 : 502, MENSAGENS[dados?.code] || "Não deu para falar com o servidor. Tente de novo.");
  }
  const cookie = r.headers.getSetCookie().find((c) => c.startsWith(`${COOKIE_NEON}=`));
  return { dados, sessao: cookie?.slice(COOKIE_NEON.length + 1).split(";")[0] || null };
}

const banco = () => neon(process.env.DATABASE_URL);

async function comTime(user) {
  const [linha] = await banco()`select time_id from torcedor where usuario_id = ${user.id}`;
  return { email: user.email, time: linha?.time_id || null };
}

async function usuarioAtual(req, res) {
  const sessao = lerCookie(req);
  if (!sessao) return null;
  const r = await login(req, "/get-session", { sessao });
  if (!r.dados?.user) { gravarCookie(req, res, null); return null; }
  if (r.sessao) gravarCookie(req, res, r.sessao);
  return r.dados.user;
}

const texto = (v, max) => {
  if (typeof v !== "string" || !v || v.length > max) throw new Falha(400, "Preencha os campos e tente de novo.");
  return v;
};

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
    return { usuario: { email: r.dados.user.email, time: null } };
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
    await banco()`insert into torcedor (usuario_id, time_id) values (${user.id}, ${time.id})
      on conflict (usuario_id) do update set time_id = excluded.time_id, atualizado_em = now()`;
    return { usuario: { email: user.email, time: time.id } };
  },
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    if (req.method === "GET") {
      const user = await usuarioAtual(req, res);
      return res.status(200).json({ usuario: user && (await comTime(user)) });
    }
    if (req.method !== "POST") throw new Falha(405, "Método não aceito.");
    // Só aceita chamadas feitas pelas páginas do próprio site
    if (req.headers.origin !== site(req).origem) throw new Falha(403, "Origem não aceita.");
    const b = req.body && typeof req.body === "object" ? req.body : {};
    if (!Object.hasOwn(ACOES, b.acao)) throw new Falha(400, "Ação desconhecida.");
    return res.status(200).json(await ACOES[b.acao](req, res, b));
  } catch (e) {
    if (!(e instanceof Falha)) console.error("api/conta:", e.message);
    return res.status(e.status || 502).json({ erro: e instanceof Falha ? e.message : "Não deu para falar com o servidor. Tente de novo." });
  }
}
