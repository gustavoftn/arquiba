// Conta do torcedor. Com conta, o time fica salvo no banco (api/conta.js); sem conta, só neste aparelho.
const guarda = {
  ler: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  gravar: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* navegação privada */ } },
};

let usuario = null;
let comGoogle = false;
export const conta = {
  get google() { return comGoogle; },
  get usuario() { return usuario; },
  get visitante() { return !usuario && guarda.ler("visitante") === "1"; },
  get time() { return usuario ? usuario.time : guarda.ler("time"); },
};

async function pedir(corpo) {
  let r;
  try {
    r = await fetch("/api/conta", corpo && {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo),
    });
  } catch { throw new Error("Sem conexão. Verifique a internet e tente de novo."); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || "Não deu para falar com o servidor. Tente de novo.");
  if ("usuario" in d) usuario = d.usuario;
  if ("google" in d) comGoogle = d.google;
  return d;
}

export const iniciar = () => pedir();

// Quem já tinha escolhido um time sem conta leva essa escolha para a conta nova
async function levarTime() {
  const local = guarda.ler("time");
  if (!usuario.time && local) await pedir({ acao: "salvar-time", time: local }).catch(() => {});
}
export async function entrar(email, senha) { await pedir({ acao: "entrar", email, senha }); await levarTime(); }
export async function criar(email, senha) { await pedir({ acao: "criar", email, senha }); await levarTime(); }
export const pedirNovaSenha = (email) => pedir({ acao: "pedir-senha", email });
export const trocarSenha = (senha, token) => pedir({ acao: "trocar-senha", senha, token });

export const salvarPerfil = (p) => pedir({ acao: "salvar-perfil", ...p });
export const apagarPerfil = () => pedir({ acao: "apagar-perfil", confirmo: true });
export async function google() { location.href = (await pedir({ acao: "google" })).url; }

export function continuarSemConta() { guarda.gravar("visitante", "1"); }

export async function salvarTime(id) {
  if (usuario) await pedir({ acao: "salvar-time", time: id });
  else guarda.gravar("time", id);
}

export async function sair() {
  if (usuario) await pedir({ acao: "sair" });
  guarda.gravar("visitante", null);
}
