// Sessão, erros e moldura comuns a todas as funções que usam a conta do torcedor.
import { neon } from "@neondatabase/serverless";

const COOKIE = "arquiba_sessao";
const COOKIE_NEON = "__Secure-neon-auth.session_token";
export const COOKIE_GOOGLE = "arquiba_google";
const DESAFIO_NEON = "__Secure-neon-auth.session_challenge";
const SEMANA = 7 * 24 * 60 * 60;

export class Falha extends Error {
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

export const site = (req) => {
  const host = req.headers.host;
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  return { origem: `${local ? "http" : "https"}://${host}`, local };
};

export function gravarCookie(req, res, valor) {
  const seguro = site(req).local ? "" : "; Secure";
  res.setHeader("Set-Cookie", `${COOKIE}=${valor || ""}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${valor ? SEMANA : 0}${seguro}`);
}

export const lerCookie = (req, nome = COOKIE) => String(req.headers.cookie || "").split(/;\s*/)
  .find((c) => c.startsWith(`${nome}=`))?.slice(nome.length + 1) || null;

// Devolve { dados, sessao }: "sessao" só vem quando o Neon cria ou renova a sessão
export async function login(req, caminho, { corpo, sessao, desafio } = {}) {
  const r = await fetch(process.env.NEON_AUTH_URL + caminho, {
    method: corpo ? "POST" : "GET",
    headers: {
      Origin: site(req).origem,
      ...(corpo && { "Content-Type": "application/json" }),
      ...(sessao && { Cookie: `${COOKIE_NEON}=${sessao}` }),
      ...(desafio && { Cookie: `${DESAFIO_NEON}=${desafio}` }),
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
  const cookie = (nome) => r.headers.getSetCookie().find((c) => c.startsWith(`${nome}=`))?.slice(nome.length + 1).split(";")[0] || null;
  return { dados, sessao: cookie(COOKIE_NEON), desafio: cookie(DESAFIO_NEON) };
}

let conexao;
export const sql = (...a) => (conexao ||= neon(process.env.DATABASE_URL))(...a);

export async function usuarioAtual(req, res) {
  const sessao = lerCookie(req);
  if (!sessao) return null;
  const r = await login(req, "/get-session", { sessao });
  if (!r.dados?.user) { gravarCookie(req, res, null); return null; }
  if (r.sessao) gravarCookie(req, res, r.sessao);
  return r.dados.user;
}

// Quem vai aparecer para os outros precisa de conta e nome de usuário
export async function torcedorAtual(req, res) {
  const user = await usuarioAtual(req, res);
  if (!user) throw new Falha(401, "Entre na sua conta para participar.");
  const [t] = await sql`select usuario_id as id, nome, moderador from torcedor where usuario_id = ${user.id}`;
  if (!t?.nome) throw new Falha(409, "Escolha seu nome de usuário para participar.");
  return t;
}

export const texto = (v, max, erro = "Preencha os campos e tente de novo.") => {
  if (typeof v !== "string" || !v.trim() || v.length > max) throw new Falha(400, erro);
  return v;
};

// ler(req, res) responde ao GET; acoes[nome](req, res, corpo) respondem ao POST
export const rota = (ler, acoes = {}) => async (req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    if (req.method === "GET") return res.status(200).json(await ler(req, res));
    if (req.method !== "POST") throw new Falha(405, "Método não aceito.");
    // Só aceita chamadas feitas pelas páginas do próprio site
    if (req.headers.origin !== site(req).origem) throw new Falha(403, "Origem não aceita.");
    const b = req.body && typeof req.body === "object" ? req.body : {};
    if (!Object.hasOwn(acoes, b.acao)) throw new Falha(400, "Ação desconhecida.");
    return res.status(200).json(await acoes[b.acao](req, res, b));
  } catch (e) {
    if (!(e instanceof Falha)) console.error(req.url, e.message);
    return res.status(e instanceof Falha ? e.status : 502).json({ erro: e instanceof Falha ? e.message : "Não deu para falar com o servidor. Tente de novo." });
  }
};
