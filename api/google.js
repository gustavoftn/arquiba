// Volta do login com Google: troca o código que veio no endereço pela sessão e abre o site.
import { COOKIE_GOOGLE, gravarCookie, lerCookie, login } from "./_sessao.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const codigo = String(req.query?.neon_auth_session_verifier || "");
  const desafio = lerCookie(req, COOKIE_GOOGLE);
  let destino = "/?google=falhou";
  try {
    if (codigo && desafio) {
      const r = await login(req, `/get-session?neon_auth_session_verifier=${encodeURIComponent(codigo)}`, { desafio });
      if (r.sessao) { gravarCookie(req, res, r.sessao); destino = "/"; }
    }
  } catch { /* cai na tela de entrada com o aviso */ }
  res.setHeader("Location", destino);
  return res.status(302).end();
}
