// Conta do torcedor. Com o Supabase configurado, login de verdade e o time salvo na conta
// (user_metadata.time). Sem conta, o time fica guardado só neste aparelho.
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

export const loginLigado = Boolean(SUPABASE_URL && SUPABASE_KEY);

const guarda = {
  ler: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  gravar: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* navegação privada */ } },
};

let cliente = null;
let usuario = null;
export const conta = {
  get usuario() { return usuario; },
  get visitante() { return !usuario && guarda.ler("visitante") === "1"; },
  get time() { return usuario ? usuario.user_metadata?.time || null : guarda.ler("time"); },
};

const MENSAGENS = {
  invalid_credentials: "E-mail ou senha não conferem.",
  email_not_confirmed: "Confirme seu e-mail pelo link que enviamos antes de entrar.",
  user_already_exists: "Esse e-mail já tem conta. Use Entrar.",
  email_exists: "Esse e-mail já tem conta. Use Entrar.",
  weak_password: "Senha fraca. Use pelo menos 8 caracteres, com letras e números.",
  same_password: "A senha nova precisa ser diferente da atual.",
  email_address_invalid: "Esse e-mail não é válido.",
  over_email_send_rate_limit: "Muitos e-mails enviados. Espere alguns minutos e tente de novo.",
  over_request_rate_limit: "Muitas tentativas. Espere alguns minutos e tente de novo.",
};
function conferir({ data, error }) {
  if (error) throw new Error(MENSAGENS[error.code] || "Não deu para falar com o servidor. Tente de novo.");
  return data;
}
const exigirLogin = () => {
  if (!cliente) throw new Error("O login não está disponível agora. Use Continuar sem conta.");
};

// aoMudar("recuperar") quando a pessoa chega pelo link de nova senha; aoMudar("saiu") quando a sessão acaba
export async function iniciar(aoMudar) {
  if (!loginLigado) return;
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
  cliente = createClient(SUPABASE_URL, SUPABASE_KEY);
  cliente.auth.onAuthStateChange((evento, sessao) => {
    const tinha = usuario;
    usuario = sessao?.user || null;
    if (evento === "PASSWORD_RECOVERY") aoMudar("recuperar");
    if (evento === "SIGNED_OUT" && tinha) aoMudar("saiu");
  });
  const { data } = await cliente.auth.getSession();
  usuario = data.session?.user || null;
}

export async function entrar(email, password) {
  exigirLogin();
  usuario = conferir(await cliente.auth.signInWithPassword({ email, password })).user;
}

// Devolve false quando ainda falta confirmar o e-mail
export async function criar(email, password) {
  exigirLogin();
  const d = conferir(await cliente.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } }));
  usuario = d.session ? d.user : null;
  return Boolean(d.session);
}

export async function pedirNovaSenha(email) {
  exigirLogin();
  conferir(await cliente.auth.resetPasswordForEmail(email, { redirectTo: location.origin }));
}

export async function trocarSenha(password) {
  exigirLogin();
  usuario = conferir(await cliente.auth.updateUser({ password })).user;
}

export function continuarSemConta() { guarda.gravar("visitante", "1"); }

export async function salvarTime(id) {
  if (usuario) usuario = conferir(await cliente.auth.updateUser({ data: { time: id } })).user;
  else guarda.gravar("time", id);
}

export async function sair() {
  guarda.gravar("visitante", null);
  if (usuario) {
    usuario = null;
    await cliente.auth.signOut({ scope: "local" });
  }
}
