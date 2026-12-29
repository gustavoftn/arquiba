// Telas da torcida: partidas, partida, feed, rankings, perfil e retrospectiva.
import { timePorId, escudo } from "./times.js";
import { LIGAS } from "./ligas.js";
import { conta } from "./conta.js";
import { $, esc, F, chave, hora, maiuscula, semana, camisa, img, disco, tintaPara, contraste, rolando, placar, penaltis, linkJogo, SITUACAO } from "./base.js";

const ic = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`;
export const MENU = [
  ["inicio", "Meu time", ic("M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3c-1 3-7 3-8 0Z")],
  ["partidas", "Partidas", ic("M3 5h18v14H3zM12 5v14M3 9h3v6H3M21 9h-3v6h3")],
  ["feed", "Feed", ic("M4 4h16v12H10l-5 4v-4H4z")],
  ["rankings", "Rankings", ic("M4 21V12h5v9M9 21V4h6v17M15 21v-6h5v6M3 21h18")],
  ["perfil", "Perfil", ic("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-9 16-9 16 0")],
];

// ---------- Ligação com o resto do site ----------
let casa = {};
export const ligar = (x) => { casa = x; };
let vez = 0; // muda a cada tela aberta; resposta atrasada de outra tela é descartada
let relogio = null;
export const parar = () => { vez++; clearTimeout(relogio); };

const caixa = document.getElementById("caixa");
const recadinho = document.getElementById("recadinho");
let sumir = null;
function avisar(m) {
  // Dentro da caixa aberta, senão o aviso fica atrás dela
  (caixa.open ? caixa : document.body).append(recadinho);
  recadinho.textContent = m;
  clearTimeout(sumir);
  sumir = setTimeout(() => { recadinho.textContent = ""; }, 5000);
}

async function ler(url) {
  const r = await fetch(url).catch(() => { throw new Error("Sem conexão. Verifique a internet e tente de novo."); });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.erro || "Não carregou. Tente de novo."), { status: r.status });
  return d;
}

function abrirCaixa(titulo, html) {
  caixa.setAttribute("aria-label", titulo);
  caixa.innerHTML = `<div class="caixa-corpo"><div class="titulo-linha"><h2>${titulo}</h2><button class="fechar" data-s="fechar" aria-label="Fechar">×</button></div>${html}</div>`;
  if (!caixa.open) caixa.showModal();
}
const convidar = () => abrirCaixa("Entre para participar", `<p>Dar nota, torcer e comentar precisa de conta. É grátis e só pede e-mail e senha.</p><button class="botao" data-s="criar-conta">Criar conta ou entrar</button>`);

// Envia uma ação. Devolve null quando ela não foi feita, já com o aviso na tela
async function agir(url, corpo) {
  if (!conta.usuario) { convidar(); return null; }
  if (!conta.usuario.nome) { caixa.close(); casa.pedirNome(); return null; }
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) })
      .catch(() => { throw new Error("Sem conexão. Verifique a internet e tente de novo."); });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401) { convidar(); return null; }
    if (r.status === 409) { casa.pedirNome(); return null; }
    if (!r.ok) throw new Error(d.erro || "Não deu certo. Tente de novo.");
    return d;
  } catch (e) { avisar(e.message); return null; }
}

// ---------- Peças ----------
const nf = (v) => v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const faixa = (v) => (v >= 7 ? "V" : v >= 5 ? "E" : "D");
const plural = (n, um, muitos = `${um}s`) => `${n} ${n === 1 ? um : muitos}`;
const notaCheia = (v, inteira) => `<b class="nota-n n-${faixa(v)}">${inteira ? v : nf(v)}</b>`;
const pessoa = (nome, time) => `<a class="pessoa" href="#u/${esc(nome)}">${time ? img(escudo(time), 26) : ""}<strong>@${esc(nome)}</strong></a>`;
const carregando = (o) => `<div class="recado" role="status"><p>Carregando ${o}</p></div>`;
const falhou = (e) => `<div class="recado"><h1>Não carregou</h1><p>${esc(e.message)}</p><button class="botao" data-s="de-novo">Tentar de novo</button></div>`;
const vazio = (t, link = "") => `<p class="vazio">${t}</p>${link}`;
const botoes = (acao, opcoes, atual, rotulo) => `<div class="passos" role="group" aria-label="${rotulo}">${opcoes.map(([v, n]) => `<button data-s="${acao}" data-v="${v}" aria-pressed="${v === atual}">${n}</button>`).join("")}</div>`;
const haQuanto = (d) => {
  const m = Math.floor((Date.now() - new Date(d)) / 6e4);
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  if (m < 1440) return `há ${Math.floor(m / 60)} h`;
  return m < 10080 ? `há ${plural(Math.floor(m / 1440), "dia")}` : F.dia.format(new Date(d));
};
const linhaPartida = (j, fim, data) => `
  <li><a class="jogo" href="${linkJogo(j)}">
    <span class="jogo-data">${data}</span>
    <span class="jogo-times"><span class="lado casa">${esc(j.casa.nome)} ${img(j.casa.escudo, 26)}</span><b class="jogo-placar">${placar(j)}</b><span class="lado">${img(j.fora.escudo, 26)} ${esc(j.fora.nome)}</span></span>
    <span class="jogo-info">${esc(j.competicao)}</span>
    <span class="jogo-fim">${fim}</span>
  </a></li>`;
const curta = (j) => `<strong>${F.dia.format(new Date(j.data))}</strong> ${semana(j.data)}`;

// Barras de 1 a 10
function barras(por) {
  const max = Math.max(1, ...Object.values(por));
  return `<div class="notas-barras" role="img" aria-label="${Object.entries(por).map(([v, n]) => `nota ${v}: ${n}`).join(", ") || "sem notas"}">${Array.from({ length: 10 }, (_, i) => i + 1)
    .map((v) => `<span><i class="b-${faixa(v)}" style="height:${por[v] ? Math.max(8, Math.round((por[v] / max) * 100)) : 2}%"></i>${v}</span>`).join("")}</div>`;
}
const regua = (acao, atual, extra = "") => `<div class="regua">${Array.from({ length: 10 }, (_, i) => i + 1).map((v) => `<button data-s="${acao}" data-v="${v}" ${extra} class="n-${faixa(v)}" aria-pressed="${v === atual}">${v}</button>`).join("")}</div>`;

// ---------- Rotas ----------
const TELAS = {
  partidas: ["partidas", telaPartidas], partida: ["partidas", telaPartida], feed: ["feed", telaFeed], rankings: ["rankings", telaRankings],
  perfil: ["perfil", telaMeuPerfil], u: ["perfil", telaPessoa], retro: ["perfil", telaRetro], regras: ["", telaRegras], moderar: ["", telaModerar],
};
export function rota() {
  const [nome, ...resto] = location.hash.slice(1).split("/").map((x) => { try { return decodeURIComponent(x); } catch { return ""; } });
  if (!Object.hasOwn(TELAS, nome)) return null;
  const [menu, tela] = TELAS[nome];
  return { menu, abrir: (alvo) => { abrirTela = () => { parar(); return tela(alvo, ...resto); }; return abrirTela(); } };
}
let abrirTela = () => {};
let atos = {}; // ações da tela aberta

// ---------- Partidas ----------
const ini = { sit: "proximas", liga: "minhas" };
const meses = new Map();
const mesMais = (n) => { const [a, m] = chave(Date.now()).split("-").map(Number); return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7); };

async function telaPartidas(alvo) {
  const eu = vez;
  document.title = "Partidas | Arquiba";
  let volta = 1;
  const minhas = conta.usuario?.ligas || [];
  const pegar = async (m) => { if (!meses.has(m)) meses.set(m, (await ler(`/api/partidas?mes=${m}`)).jogos); };
  meses.clear();
  atos = {
    sit: (b) => { ini.sit = b.dataset.v; mostrar(); },
    antes: async (b) => { b.disabled = true; try { await pegar(mesMais(-volta - 1)); volta++; if (eu === vez) mostrar(); } catch (e) { avisar(e.message); b.disabled = false; } },
    liga: (s) => { ini.liga = s.value; mostrar(); },
  };
  const mostrar = () => {
    const hoje = chave(Date.now());
    const passou = (j) => j.situacao === "encerrado";
    let lista = [...meses.values()].flat().filter((j) => (ini.sit === "encerradas" ? passou(j) : rolando(j) || (!passou(j) && chave(j.data) >= hoje)))
      .filter((j) => ini.liga === "todas" || (ini.liga === "minhas" ? !minhas.length || minhas.includes(j.liga) : j.liga === ini.liga))
      .sort((a, b) => new Date(a.data) - new Date(b.data));
    if (ini.sit === "encerradas") lista.reverse();
    const dias = new Map();
    lista.forEach((j) => { const k = chave(j.data); dias.set(k, [...(dias.get(k) || []), j]); });
    const fim = (j) => {
      const t = j.torcida;
      if (passou(j)) return t?.notas ? `${notaCheia(t.media)} <small>${plural(t.notas, "nota")}</small>` : `<span class="chamar">Dar nota</span>`;
      if (rolando(j)) return `<span class="selo vivo">${j.situacao === "intervalo" ? "Intervalo" : `Ao vivo ${esc(j.relogio || "")}`}</span>`;
      if (j.situacao !== "a_jogar") return SITUACAO[j.situacao];
      return t?.vou ? `<small>${plural(t.vou, "vai ver", "vão ver")}</small>` : `<span class="chamar">Vou ver</span>`;
    };
    const op = (v, n) => `<option value="${v}"${v === ini.liga ? " selected" : ""}>${n}</option>`;
    alvo.innerHTML = `<div class="titulo-linha"><h1>Partidas</h1><div class="filtros largo">${botoes("sit", [["proximas", "Próximas"], ["encerradas", "Encerradas"]], ini.sit, "Situação")}
        <label><span class="so-leitor">Campeonato</span><select data-s="liga">${minhas.length ? op("minhas", "Os que acompanho") : ""}${op(minhas.length ? "todas" : "minhas", "Todos os campeonatos")}${LIGAS.map((l) => op(l.codigo, l.nome)).join("")}</select></label></div></div>
      ${[...dias].map(([k, js]) => `<h2 class="mes-nome">${k === hoje ? "Hoje" : maiuscula(F.longo.format(new Date(js[0].data)))}</h2><ul class="lista">${js.map((j) => linhaPartida(j, fim(j), j.horarioCerto ? hora(j) : "A definir")).join("")}</ul>`).join("")
        || vazio(ini.sit === "encerradas" ? "Nenhum jogo encerrado nesse período." : "Nenhum jogo marcado para este mês e o próximo.")}
      ${ini.sit === "encerradas" && volta < 12 ? `<button class="botao vazado mais-jogos" data-s="antes">Carregar mês anterior</button>` : ""}`;
  };
  alvo.innerHTML = carregando("as partidas");
  const r = await Promise.allSettled([-1, 0, 1].map((n) => pegar(mesMais(n))));
  if (eu !== vez) return;
  if (r.every((x) => x.status === "rejected")) { alvo.innerHTML = falhou(r[0].reason); return; }
  mostrar();
}

// ---------- Uma partida ----------
async function telaPartida(alvo, liga, id) {
  const eu = vez;
  const url = `/api/torcida?id=${encodeURIComponent(id)}`;
  let d = null, t = null, aberto = null;
  alvo.innerHTML = carregando("o jogo");

  let pedidos = 0; // com dois toques seguidos, só a resposta do último redesenha
  const fazer = async (acao, corpo = {}) => {
    const este = ++pedidos;
    const n = await agir("/api/torcida", { acao, id, liga, ...corpo });
    if (n && eu === vez && este === pedidos) { t = n; mostrar(); }
    return n;
  };
  const buscar = async () => {
    const antes = pedidos;
    const [a, b] = await Promise.allSettled([ler(`/api/jogo?id=${encodeURIComponent(id)}&liga=${encodeURIComponent(liga)}`), ler(url)]);
    if (eu !== vez) return;
    if (a.status === "fulfilled") d = a.value;
    if (b.status === "fulfilled" && antes === pedidos) t = b.value;
    if (!d || !t) { alvo.innerHTML = falhou((a.reason || b.reason)); return; }
    mostrar();
    clearTimeout(relogio);
    const proximo = () => { relogio = setTimeout(() => (document.hidden ? proximo() : buscar()), rolando(d.jogo) ? 20e3 : 60e3); };
    proximo();
  };

  atos = {
    lado: (b) => fazer("torcer", { lado: b.dataset.v }),
    "vou-ver": async () => { const sim = !t.eu.vou; if (await fazer("vou-ver", { sim }) && sim) oferecerAvisos(); },
    nota: (b) => { const v = Number(b.dataset.v); return fazer("nota", { valor: v === t.eu.nota ? null : v }); },
    favorita: () => fazer("favoritar", { sim: !t.eu.favorita }),
    lista: () => caixaListas(d.jogo),
    jogador: (b) => { aberto = aberto === b.dataset.id ? null : b.dataset.id; mostrar(); },
    "nota-jogador": (b) => { const v = Number(b.dataset.v); return fazer("nota-jogador", { jogador: b.dataset.id, valor: v === t.eu.jogadores[b.dataset.id] ? null : v }); },
    craque: (b) => fazer("craque", { jogador: t.eu.craque === b.dataset.id ? null : b.dataset.id }),
    curtir: (b) => fazer("curtir", { comentario: b.dataset.id, sim: b.getAttribute("aria-pressed") !== "true" }),
    apagar: (b) => confirm("Apagar este comentário?") && fazer("apagar-comentario", { comentario: b.dataset.id }),
    denunciar: (b) => caixaDenuncia("comentário", async (motivo) => fazer("denunciar", { comentario: b.dataset.id, motivo })),
    comentar: async (f) => { const v = f.texto.value; if (!v.trim()) return f.texto.focus(); if (await fazer("comentar", { texto: v })) { f.reset(); f.texto.focus(); } },
    compartilhar: () => compartilhar(`${d.jogo.casa.nome} ${placar(d.jogo)} ${d.jogo.fora.nome}`, linkJogo(d.jogo)),
  };

  const torcidometro = (j) => {
    const g = t.torcidometro;
    const total = g.casa + g.neutro + g.fora;
    if (!total && j.situacao !== "a_jogar") return "";
    const cor = (l) => timePorId(l.id)?.cores[0] || "#5b6064";
    const a = cor(j.casa);
    const b = contraste(a, cor(j.fora)) < 1.3 ? timePorId(j.fora.id)?.cores.find((x) => contraste(a, x) >= 1.3) || "#8b9196" : cor(j.fora);
    const aberta = j.situacao === "a_jogar";
    const lado = (k, nome, fundo) => {
      const pct = total ? Math.round((g[k] / total) * 100) : null;
      return `<button data-s="lado" data-v="${k}" aria-pressed="${t.eu.lado === k}"${aberta ? "" : " disabled"} style="--f:${fundo};--t:${tintaPara(fundo)};flex-grow:${total ? 1 + (g[k] / total) * 4 : 1}"><strong>${esc(nome)}</strong><span>${pct === null ? "Torcer" : `${pct}%`}</span></button>`;
    };
    return `<section class="painel"><h2>Torcidômetro</h2><div class="torcidometro">${lado("casa", j.casa.nome, a)}${lado("neutro", "Só quero ver", "#5b6064")}${lado("fora", j.fora.nome, b)}</div>
      <p class="nota">${total ? `${plural(total, "torcedor", "torcedores")} ${total === 1 ? "escolheu" : "escolheram"} um lado.` : "Ninguém escolheu um lado ainda."}${aberta ? " Fecha quando a bola rolar." : ""}</p></section>`;
  };

  const notas = (j) => {
    if (j.situacao !== "encerrado") return "";
    const n = t.nota;
    return `<section class="painel notas"><div><h2>Sua nota para o jogo</h2>${regua("nota", t.eu.nota)}
        <p class="nota">${t.eu.nota ? "Toque de novo na nota para tirar." : "De 1, jogo para esquecer, a 10, jogo histórico."}</p></div>
      <div class="media"><h2>Nota da torcida</h2>${n.total ? `<p class="media-n">${notaCheia(n.media)}<span>${plural(n.total, "nota")}</span></p>${barras(n.por)}` : vazio("Nenhuma nota ainda. Dê a primeira.")}</div></section>`;
  };

  const times = (j) => {
    if (!d.escalacoes.length) return j.situacao === "a_jogar" ? `<section class="painel"><h2>Escalações</h2>${vazio("Aparecem perto da hora do jogo.")}</section>` : "";
    const fim = j.situacao === "encerrado";
    const nomes = new Map(d.escalacoes.flatMap((e) => [...e.titulares, ...e.entraram]).map((p) => [p.id, p.nome]));
    const top = t.craques[0];
    const linha = (p) => {
      if (!fim || !p.id) return `<li><span class="jogador"><b>${esc(p.numero)}</b><span>${esc(p.nome)}</span></span></li>`;
      const m = t.jogadores[p.id], minha = t.eu.jogadores[p.id], cr = t.eu.craque === p.id;
      return `<li><button class="jogador" id="j-${p.id}" data-s="jogador" data-id="${p.id}" aria-expanded="${aberto === p.id}"><b>${esc(p.numero)}</b><span>${esc(p.nome)}${cr ? ` <em>seu craque</em>` : ""}</span>
          <small>${minha ? `você: ${minha}` : ""}</small>${m ? notaCheia(m.media) : `<span class="chamar">Nota</span>`}</button>
        ${aberto === p.id ? `<div class="jogador-abrir">${regua("nota-jogador", minha, `data-id="${p.id}"`)}<button class="botao vazado" data-s="craque" data-id="${p.id}" aria-pressed="${cr}">${cr ? "Tirar craque do jogo" : "Escolher como craque do jogo"}</button></div>` : ""}</li>`;
    };
    return `<section class="painel"><h2>${fim ? "Notas dos jogadores" : "Escalações"}</h2>
      ${fim ? `<p class="nota">${top && nomes.has(top.id) ? `Craque da torcida: <strong>${esc(nomes.get(top.id))}</strong>, com ${plural(top.n, "voto")}.` : "Toque em um jogador para dar nota ou escolher o craque."}</p>` : ""}
      <div class="escalacoes">${d.escalacoes.map((e) => `<div><h3>${esc(e.time === j.casa.id ? j.casa.nome : j.fora.nome)}${e.formacao ? ` <span>${esc(e.formacao)}</span>` : ""}</h3><ol>${e.titulares.map(linha).join("")}</ol>
        ${e.entraram.length ? `<h4>Entraram no jogo</h4><ol>${e.entraram.map(linha).join("")}</ol>` : ""}</div>`).join("")}</div></section>`;
  };

  const comentario = (x) => `<li class="comentario"><div class="comentario-topo">${pessoa(x.nome, x.time)}<small>${x.placar ? `<b>${esc(x.minuto || "")}</b> ${esc(x.placar)}, ` : ""}${haQuanto(x.quando)}</small></div><p>${esc(x.texto)}</p>
    <div class="comentario-acoes"><button data-s="curtir" data-id="${x.id}" aria-pressed="${x.curti}">${x.curti ? "Curtido" : "Curtir"}${x.curtidas ? ` (${x.curtidas})` : ""}</button>${x.meu ? `<button data-s="apagar" data-id="${x.id}">Apagar</button>` : `<button data-s="denunciar" data-id="${x.id}">Denunciar</button>`}</div></li>`;

  function mostrar() {
    const j = d.jogo;
    document.title = `${j.casa.nome} ${placar(j)} ${j.fora.nome} | Arquiba`;
    if (!$("#p-topo", alvo)) {
      alvo.innerHTML = `<div id="p-topo"></div><div class="partida-colunas"><div class="pilha" id="p-corpo"></div>
        <section class="painel conversa"><h2>Conversa da torcida</h2><form data-s="comentar"><label class="so-leitor" for="p-texto">Seu comentário</label><textarea id="p-texto" name="texto" rows="2" maxlength="280" placeholder="O que você está achando?"></textarea><button class="botao">Comentar</button></form><ul id="p-lista"></ul></section></div>`;
    }
    const foco = document.activeElement;
    const marca = foco?.dataset?.s && alvo.contains(foco) ? `[data-s="${foco.dataset.s}"]${foco.dataset.v ? `[data-v="${foco.dataset.v}"]` : ""}${foco.dataset.id ? `[data-id="${CSS.escape(foco.dataset.id)}"]` : ""}` : null;
    const estado = rolando(j) ? `<span class="selo vivo">${j.situacao === "intervalo" ? "Intervalo" : `Ao vivo ${esc(j.relogio || "")}`}</span>` : `<span class="selo">${SITUACAO[j.situacao]}</span>`;
    $("#p-topo", alvo).innerHTML = `<section class="partida-topo">
      <div class="det-topo" aria-hidden="true">${[j.casa, j.fora].map((l) => `${camisa(timePorId(l.id))}${disco(l.escudo, 72, l.nome)}</div>`).join("")}</div>
      <div class="partida-texto"><h1><span>${esc(j.casa.nome)}</span> <em>${placar(j)}</em> <span>${esc(j.fora.nome)}</span></h1>
        <p>${estado} ${esc(j.competicao)}${penaltis(j) ? `. ${penaltis(j)}` : ""}</p>
        <p>${maiuscula(F.longo.format(new Date(j.data)))}, ${j.horarioCerto ? hora(j) : "horário a definir"}${j.estadio ? `<br>${esc(j.estadio)}${d.cidade ? `, ${esc(d.cidade)}` : ""}` : ""}${d.canais.length ? `<br>Transmissão: ${esc(d.canais.join(", "))}` : ""}</p>
        <div class="acoes">
          ${j.situacao === "a_jogar" ? `<button class="botao${t.eu.vou ? "" : " vazado"}" data-s="vou-ver" aria-pressed="${t.eu.vou}">Vou ver${t.vou ? ` (${t.vou})` : ""}</button>` : ""}
          <button class="botao vazado" data-s="favorita" aria-pressed="${t.eu.favorita}">${t.eu.favorita ? "Nas favoritas" : "Favoritar"}</button>
          <button class="botao vazado" data-s="lista">Pôr em lista</button><button class="botao vazado" data-s="compartilhar">Compartilhar</button></div></div></section>`;
    $("#p-corpo", alvo).innerHTML = torcidometro(j) + notas(j)
      + (d.gols.length ? `<section class="painel"><h2>Gols</h2><ul class="gols">${d.gols.map((g) => `<li><b>${esc(g.minuto)}</b> ${esc(g.jogador)}${g.contra ? " (contra)" : g.penalti ? " (pênalti)" : ""} <span>${esc(g.time === j.casa.id ? j.casa.nome : g.time === j.fora.id ? j.fora.nome : "")}</span></li>`).join("")}</ul></section>` : "")
      + times(j);
    $("#p-lista", alvo).innerHTML = t.comentarios.map(comentario).join("") || `<li>${vazio("Ninguém comentou ainda. Puxe a conversa.")}</li>`;
    if (marca) $(marca, alvo)?.focus({ preventScroll: true });
  }
  await buscar();
}

// ---------- Caixas ----------
function caixaDenuncia(oque, enviar) {
  if (!conta.usuario) return convidar();
  abrirCaixa(`Denunciar ${oque}`, `<p>Por quê?</p><div class="pilha-botoes">${["Ofensa ou preconceito", "Ameaça ou violência", "Propaganda ou golpe", "Outro motivo"].map((m) => `<button class="botao vazado" data-s="motivo" data-v="${m}">${m}</button>`).join("")}</div>`);
  naCaixa = { motivo: async (b) => { if (await enviar(b.dataset.v)) { caixa.close(); avisar("Denúncia enviada. Obrigado por avisar."); } } };
}

async function caixaListas(jogo) {
  if (!conta.usuario?.nome) return agir("");
  let p;
  try { p = await ler(`/api/pessoas?nome=${encodeURIComponent(conta.usuario.nome)}`); } catch (e) { return avisar(e.message); }
  const mostrar = () => abrirCaixa("Pôr em lista", `${p.listas.length ? `<ul class="marcar">${p.listas.map((l) => `<li><label><input type="checkbox" data-s="marcar" data-id="${l.id}"${l.partidas.some((x) => x.id === jogo.id) ? " checked" : ""}> ${esc(l.nome)}</label></li>`).join("")}</ul>` : `<p>Crie sua primeira lista, como "Viradas" ou "Eu estava lá".</p>`}
    <form data-s="nova-lista"><label>Nova lista<input name="titulo" maxlength="40" required></label><button class="botao">Criar lista</button></form>`);
  naCaixa = {
    marcar: async (x) => { const n = await agir("/api/pessoas", { acao: "por-na-lista", lista: x.dataset.id, id: jogo.id, liga: jogo.liga, sim: x.checked }); if (n) p = n; else x.checked = !x.checked; },
    "nova-lista": async (f) => { const n = await agir("/api/pessoas", { acao: "criar-lista", titulo: f.titulo.value }); if (n) { p = n; mostrar(); } },
  };
  mostrar();
}
let naCaixa = {};

async function compartilhar(texto, hash) {
  const url = `${location.origin}/${hash}`;
  try {
    if (navigator.share) await navigator.share({ title: "Arquiba", text: texto, url });
    else { await navigator.clipboard.writeText(`${texto} ${url}`); avisar("Link copiado."); }
  } catch (e) { if (e.name !== "AbortError") avisar("Não deu para compartilhar por aqui."); }
}

// ---------- Avisos ----------
const temAvisos = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const inscricaoAtual = async () => (temAvisos() ? (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() : null);

async function oferecerAvisos() {
  if (await inscricaoAtual()) return avisar("Combinado. O aviso chega antes do jogo e no apito final.");
  if (!temAvisos()) {
    const ios = /iPhone|iPad/.test(navigator.userAgent);
    return avisar(ios ? "Marcado. Para receber avisos no iPhone, adicione a Arquiba à Tela de Início e abra por lá." : "Marcado. Este navegador não recebe avisos.");
  }
  if (Notification.permission === "denied") return avisar("Marcado. Os avisos estão bloqueados nas configurações do navegador.");
  abrirCaixa("Quer que a gente avise?", `<p>Você recebe um aviso antes do jogo e outro no apito final, só das partidas que marcar.</p><div class="acoes"><button class="botao" data-s="ligar-avisos">Ligar avisos</button><button class="botao vazado" data-s="fechar">Agora não</button></div>`);
  naCaixa = { "ligar-avisos": async () => { if (await ligarAvisos()) caixa.close(); } };
}

async function ligarAvisos() {
  try {
    if (await Notification.requestPermission() !== "granted") { avisar("Os avisos não foram liberados no navegador."); return false; }
    const { chave: publica } = await ler("/api/avisos");
    if (!publica) throw new Error("Os avisos ainda não estão ligados.");
    await navigator.serviceWorker.register("/sw.js");
    const reg = await navigator.serviceWorker.ready;
    const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publica });
    if (!(await agir("/api/avisos", { acao: "inscrever", inscricao: s.toJSON() }))) { await s.unsubscribe(); return false; }
    avisar("Avisos ligados neste aparelho.");
    return true;
  } catch (e) { avisar(e.name === "AbortError" ? "O navegador não conseguiu ligar os avisos." : e.message); return false; }
}

async function desligarAvisos() {
  const s = await inscricaoAtual();
  if (!s) return;
  await agir("/api/avisos", { acao: "cancelar", inscricao: s.toJSON() });
  await s.unsubscribe();
  avisar("Avisos desligados neste aparelho.");
}

// ---------- Feed ----------
let feedDe = "todos";
async function telaFeed(alvo) {
  const eu = vez;
  document.title = "Feed | Arquiba";
  let itens = [], mais = false, buscaVez = 0;
  const ops = [["todos", "Todos"], ["seguindo", "Quem eu sigo"], ["time", "Minha torcida"]];
  if (!conta.usuario) feedDe = "todos";
  alvo.innerHTML = `<div class="titulo-linha"><h1>Feed</h1><label class="busca"><span class="so-leitor">Buscar torcedor</span><input type="search" data-s="buscar" placeholder="Buscar torcedor" autocomplete="off" autocapitalize="none"></label></div>
    <ul class="achados" id="f-achados"></ul><div id="f-filtro"></div><div id="f-lista"></div>`;
  const filtro = () => { $("#f-filtro", alvo).innerHTML = botoes("de", ops, feedDe, "Mostrar"); };
  const mostrar = () => {
    $("#f-lista", alvo).innerHTML = itens.length ? `<ul class="feed">${itens.map((i) => `<li class="painel"><div class="comentario-topo">${pessoa(i.nome, i.time)}<small>${haQuanto(i.quando)}</small></div>
        ${i.tipo === "nota" ? `<p>Deu nota ${notaCheia(i.valor, true)} para</p>` : `<p class="fala">${esc(i.texto)}</p>`}
        <a class="mini-jogo" href="${linkJogo(i.jogo)}">${img(i.jogo.casa.escudo, 24)}<b>${esc(i.jogo.casa.nome)} ${placar(i.jogo)} ${esc(i.jogo.fora.nome)}</b>${img(i.jogo.fora.escudo, 24)}<small>${i.placar ? `aos ${esc(i.minuto || "")}, ${esc(i.placar)}` : esc(i.jogo.competicao)}</small></a></li>`).join("")}</ul>${mais ? `<button class="botao vazado mais-jogos" data-s="mais">Carregar mais</button>` : ""}`
      : vazio({ todos: "Ninguém deu nota nem comentou ainda.", seguindo: "Você ainda não segue ninguém que tenha dado nota. Busque um torcedor aqui em cima.", time: "Sua torcida ainda não apareceu por aqui." }[feedDe], `<a class="mais" href="#partidas">Escolher um jogo para dar nota</a>`);
  };
  const buscar = async (seguir) => {
    const de = feedDe;
    if (!seguir) $("#f-lista", alvo).innerHTML = carregando("o feed");
    try {
      const d = await ler(`/api/feed?de=${de}${seguir ? `&antes=${encodeURIComponent(itens.at(-1).quando)}` : ""}`);
      if (eu !== vez || de !== feedDe) return;
      itens = seguir ? [...itens, ...d.itens] : d.itens; mais = d.mais;
      mostrar();
    } catch (e) { if (eu === vez) $("#f-lista", alvo).innerHTML = falhou(e); }
  };
  atos = {
    de: (b) => { if (b.dataset.v !== "todos" && !conta.usuario) return convidar(); feedDe = b.dataset.v; filtro(); return buscar(); },
    mais: (b) => { b.disabled = true; return buscar(true); },
    buscar: async (x) => {
      const n = ++buscaVez;
      const d = x.value.trim().length < 2 ? { pessoas: null } : await ler(`/api/pessoas?busca=${encodeURIComponent(x.value.trim())}`).catch(() => ({ pessoas: null }));
      if (n !== buscaVez || eu !== vez) return;
      $("#f-achados", alvo).innerHTML = !d.pessoas ? "" : d.pessoas.map((p) => `<li>${pessoa(p.nome, p.time)}</li>`).join("") || `<li class="vazio">Nenhum torcedor com esse nome.</li>`;
    },
  };
  filtro();
  await buscar();
}

// ---------- Rankings ----------
const rk = { tipo: "partidas", periodo: "ano" };
async function telaRankings(alvo) {
  const eu = vez;
  document.title = "Rankings | Arquiba";
  const topo = () => `<div class="titulo-linha"><h1>Rankings</h1>${botoes("tipo", [["partidas", "Partidas"], ["jogadores", "Jogadores"]], rk.tipo, "Tipo")}</div>${botoes("periodo", [["mes", "30 dias"], ["ano", "12 meses"], ["sempre", "Desde sempre"]], rk.periodo, "Período")}`;
  const buscar = async () => {
    const { tipo, periodo } = rk;
    alvo.innerHTML = topo() + carregando("o ranking");
    try {
      const { itens } = await ler(`/api/rankings?tipo=${tipo}&periodo=${periodo}`);
      if (eu !== vez || tipo !== rk.tipo || periodo !== rk.periodo) return;
      alvo.innerHTML = topo() + (itens.length ? `<ol class="ranking">${itens.map((x, i) => `<li><b class="pos">${i + 1}</b>${tipo === "partidas"
        ? `<a href="${linkJogo(x.jogo)}"><strong>${esc(x.jogo.casa.nome)} ${placar(x.jogo)} ${esc(x.jogo.fora.nome)}</strong><small>${esc(x.jogo.competicao)}, ${F.dia.format(new Date(x.jogo.data))}</small></a>`
        : `<div>${x.time ? img(escudo(x.time), 28) : ""}<strong>${esc(x.nome)}</strong><small>${plural(x.jogos, "jogo")}</small></div>`}<span class="ranking-nota">${notaCheia(x.media)}<small>${plural(x.votos, "nota")}</small></span></li>`).join("")}</ol>
        <p class="nota">Quem tem poucas notas pesa menos na ordem.</p>` : vazio("Ainda não há notas nesse período.", `<a class="mais" href="#partidas">Dar a primeira nota</a>`));
    } catch (e) { if (eu === vez) alvo.innerHTML = topo() + falhou(e); }
  };
  atos = { tipo: (b) => { rk.tipo = b.dataset.v; return buscar(); }, periodo: (b) => { rk.periodo = b.dataset.v; return buscar(); } };
  await buscar();
}

// ---------- Perfil ----------
function telaMeuPerfil(alvo) {
  if (conta.usuario?.nome) return telaPessoa(alvo, conta.usuario.nome);
  document.title = "Perfil | Arquiba";
  atos = { comecar: () => (conta.usuario ? casa.pedirNome() : casa.pedirConta()) };
  alvo.innerHTML = `<div class="recado"><h1>Seu lugar na arquibancada</h1><p>Com um perfil, você dá nota aos jogos, guarda suas partidas e segue outros torcedores.</p><button class="botao" data-s="comecar">${conta.usuario ? "Escolher nome de usuário" : "Criar conta ou entrar"}</button></div>`;
}

const total = (p) => Object.values(p.por).reduce((a, b) => a + b, 0);
const media = (p) => { const n = total(p); return n ? Object.entries(p.por).reduce((s, [v, q]) => s + v * q, 0) / n : null; };
const CONQUISTAS = [
  ["Estreia", "Dar a primeira nota", (p) => total(p), 1],
  ["Dez jogos", "Dar nota a 10 partidas", (p) => total(p), 10],
  ["Cadeira cativa", "Dar nota a 50 partidas", (p) => total(p), 50],
  ["Olheiro", "Dar nota a 50 jogadores", (p) => p.notas_jogador, 50],
  ["Comentarista", "Fazer 10 comentários", (p) => p.comentarios, 10],
  ["Viajante", "Dar nota em 5 campeonatos", (p) => p.competicoes, 5],
  ["Puxador de canto", "Ter 10 seguidores", (p) => p.seguidores, 10],
  ["Jogo da vida", "Dar uma nota 10", (p) => p.por[10] || 0, 1],
];

async function telaPessoa(alvo, nome) {
  const eu = vez;
  let p, avisosOn = false;
  alvo.innerHTML = carregando("o perfil");
  const url = "/api/pessoas";
  const fazer = async (acao, corpo) => { const n = await agir(url, { acao, ...corpo }); if (n && eu === vez) { p = n; mostrar(); } return n; };
  atos = {
    seguir: () => fazer("seguir", { nome: p.nome, sim: !p.sigo }),
    bloquear: () => (p.bloqueei || confirm(`Bloquear @${p.nome}? Vocês deixam de ver os comentários um do outro.`)) && fazer("bloquear", { nome: p.nome, sim: !p.bloqueei }),
    denunciar: () => caixaDenuncia("perfil", (motivo) => fazer("denunciar", { nome: p.nome, motivo })),
    compartilhar: () => compartilhar(`@${p.nome} na Arquiba`, `#u/${p.nome}`),
    "nova-lista": (f) => fazer("criar-lista", { titulo: f.titulo.value }),
    "apagar-lista": (b) => confirm("Apagar esta lista?") && fazer("apagar-lista", { lista: b.dataset.id }),
    avisos: async () => { if (avisosOn) await desligarAvisos(); else await ligarAvisos(); avisosOn = !!(await inscricaoAtual()); if (eu === vez) mostrar(); },
  };
  const minhaNota = (x) => (x.valor ? notaCheia(x.valor, true) : "");
  function mostrar() {
    const t = timePorId(p.time), n = total(p), m = media(p), ano = chave(Date.now()).slice(0, 4);
    const feitas = CONQUISTAS.filter(([, , f, meta]) => f(p) >= meta).length;
    alvo.innerHTML = `<section class="perfil-topo">${camisa(t, "perfil-manto")}${t ? disco(escudo(t.id), 72, t.nome) : disco(null, 72, p.nome)}</div>
      <div><h1>@${esc(p.nome)}</h1>${p.bio ? `<p>${esc(p.bio)}</p>` : ""}
        <p class="nota">${t ? `Torce para ${esc(t.nome)}. ` : ""}Na Arquiba desde ${F.mes.format(new Date(p.desde))}.</p>
        <p><strong>${p.seguidores}</strong> ${p.seguidores === 1 ? "seguidor" : "seguidores"}, <strong>${p.seguindo}</strong> seguindo</p>
        <div class="acoes">${p.sou ? `<a class="botao" href="#retro/${ano}">Retrospectiva ${ano}</a>${temAvisos() ? `<button class="botao vazado" data-s="avisos">${avisosOn ? "Desligar avisos" : "Ligar avisos"}</button>` : ""}`
          : `<button class="botao${p.sigo ? " vazado" : ""}" data-s="seguir">${p.sigo ? "Deixar de seguir" : "Seguir"}</button><button class="botao vazado" data-s="bloquear">${p.bloqueei ? "Desbloquear" : "Bloquear"}</button><button class="botao vazado" data-s="denunciar">Denunciar</button>`}
          <button class="botao vazado" data-s="compartilhar">Compartilhar</button></div></div></section>
      <div class="duas"><div class="pilha">
        <section><h2>Últimas notas</h2>${p.ultimas.length ? `<ul class="lista curta">${p.ultimas.slice(0, 15).map((x) => linhaPartida(x, minhaNota(x), curta(x))).join("")}</ul>` : vazio(p.sou ? "Você ainda não deu nota a nenhum jogo." : "Nenhuma nota ainda.", p.sou ? `<a class="mais" href="#partidas">Escolher um jogo</a>` : "")}</section>
        <section><h2>Listas</h2>${p.listas.map((l) => `<details class="lista-jogos"><summary><strong>${esc(l.nome)}</strong> <small>${plural(l.partidas.length, "jogo")}</small></summary>${l.partidas.length ? `<ul class="lista curta">${l.partidas.map((x) => linhaPartida(x, minhaNota(x), curta(x))).join("")}</ul>` : vazio("Abra um jogo e toque em Pôr em lista.")}${p.sou ? `<button class="mais" data-s="apagar-lista" data-id="${l.id}">Apagar lista</button>` : ""}</details>`).join("") || (p.sou ? "" : vazio("Nenhuma lista ainda."))}
          ${p.sou ? `<form class="nova-lista" data-s="nova-lista"><label>Nova lista<input name="titulo" maxlength="40" required></label><button class="botao vazado">Criar lista</button></form>` : ""}</section></div>
      <div class="pilha">
        <section class="painel"><h2>Em números</h2>${n ? `<p class="media-n">${notaCheia(m)}<span>média em ${plural(n, "partida")}</span></p>${barras(p.por)}` : vazio("Os números aparecem com a primeira nota.")}</section>
        <section><h2>Favoritas</h2>${p.favoritas.length ? `<ul class="lista curta">${p.favoritas.map((x) => linhaPartida(x, minhaNota(x), curta(x))).join("")}</ul>` : vazio(p.sou ? "Escolha até 3 jogos da sua vida." : "Nenhuma favorita ainda.")}</section>
        <section><h2>Conquistas <span class="conta">${feitas} de ${CONQUISTAS.length}</span></h2><ul class="conquistas">${CONQUISTAS.map(([titulo, como, f, meta]) => { const v = Math.min(f(p), meta); return `<li class="${v >= meta ? "feita" : ""}"><strong>${titulo}</strong><small>${como}</small><span>${v >= meta ? "Feita" : `${v} de ${meta}`}</span></li>`; }).join("")}</ul></section>
      </div></div>`;
  }
  try {
    [p, avisosOn] = await Promise.all([ler(`${url}?nome=${encodeURIComponent(nome || "")}`), inscricaoAtual().then(Boolean, () => false)]);
    if (eu !== vez) return;
    document.title = `@${p.nome} | Arquiba`;
    mostrar();
  } catch (e) { if (eu === vez) alvo.innerHTML = falhou(e); }
}

// ---------- Retrospectiva ----------
const MINIMO = 5;
async function telaRetro(alvo, ano) {
  const eu = vez;
  document.title = `Retrospectiva ${ano} | Arquiba`;
  if (!conta.usuario?.nome) return telaMeuPerfil(alvo);
  alvo.innerHTML = carregando("a retrospectiva");
  try {
    const r = await ler(`/api/pessoas?retro=${encodeURIComponent(ano)}`);
    if (eu !== vez) return;
    const jogo = (x) => `<a href="${linkJogo(x)}">${esc(x.casa.nome)} ${placar(x)} ${esc(x.fora.nome)}</a>`;
    const falta = MINIMO - r.total;
    const mes = r.mes ? maiuscula(new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, r.mes.mes - 1, 1)))) : "";
    atos = { compartilhar: () => compartilhar(`Minha temporada ${ano} na Arquiba: ${plural(r.total, "jogo")}, nota média ${nf(r.media)} e ${plural(r.gols, "gol")}.`, `#u/${conta.usuario.nome}`) };
    const outro = Number(ano) - 1;
    alvo.innerHTML = `<section class="retro"><h1>${falta > 0 ? `Sua retrospectiva de ${r.ano} está quase lá` : `Seu ${r.ano} na arquibancada`}</h1>
      ${falta > 0 ? `<p>Dê nota a mais ${plural(falta, "partida")} de ${r.ano} para abrir. Você já tem ${r.total}.</p><div class="retro-meta" aria-hidden="true">${Array.from({ length: MINIMO }, (_, i) => `<i class="${i < r.total ? "on" : ""}"></i>`).join("")}</div><a class="botao" href="#partidas">Dar nota aos jogos</a>`
      : `<p class="retro-total"><b>${r.total}</b> partidas, <b>${r.gols}</b> gols e nota média <b>${nf(r.media)}</b></p>
        <dl><div><dt>Melhor jogo</dt><dd>${jogo(r.melhor)}, nota ${r.melhor.valor}</dd></div><div><dt>Pior jogo</dt><dd>${jogo(r.pior)}, nota ${r.pior.valor}</dd></div>
        <div><dt>Time que você mais viu</dt><dd>${esc(r.clube.nome)}, ${plural(r.clube.n, "vez", "vezes")}</dd></div><div><dt>Mês mais cheio</dt><dd>${mes}, ${plural(r.mes.n, "jogo")}</dd></div>
        ${r.craque ? `<div><dt>Seu craque</dt><dd>${esc(r.craque.nome)}, ${plural(r.craque.n, "voto")}</dd></div>` : ""}${r.jogador ? `<div><dt>Maior média de jogador</dt><dd>${esc(r.jogador.nome)}, ${nf(r.jogador.media)}</dd></div>` : ""}</dl>
        <button class="botao" data-s="compartilhar">Compartilhar</button>`}</section>
      <a class="mais" href="#retro/${outro}">Ver ${outro}</a>`;
  } catch (e) { if (eu === vez) alvo.innerHTML = falhou(e); }
}

// ---------- Regras ----------
function telaRegras(alvo) {
  document.title = "Regras e privacidade | Arquiba";
  alvo.innerHTML = `<article class="texto"><h1>Regras e privacidade</h1>
    <h2>Regras da arquibancada</h2><ul><li>Zoeira com o rival vale. Ofensa pessoal, ameaça e preconceito, não.</li><li>Não divulgue dados de outras pessoas, propaganda, apostas ou golpes.</li><li>Não crie contas para inflar notas.</li><li>Comentário denunciado por 3 torcedores some até um moderador decidir. Quem insiste perde o nome e os comentários.</li></ul>
    <h2>O que todo mundo vê</h2><p>Nome de usuário, bio, time, notas de partidas, comentários, listas, favoritas, conquistas e o número de seguidores.</p>
    <h2>O que só você vê</h2><p>Seu e-mail, o lado que escolheu no torcidômetro, as notas de cada jogador, os jogos que marcou para ver, quem você bloqueou e o que denunciou. O e-mail serve só para entrar e recuperar a senha.</p>
    <h2>Onde fica</h2><p>Conta e dados ficam em servidores do Neon e da Vercel, em São Paulo. Os jogos e escudos vêm da ESPN, e as letras, do Google. Os avisos passam pelo serviço do seu navegador. Não há anúncios nem rastreamento.</p>
    <h2>Como apagar</h2><p>Em Editar perfil, toque em Apagar meu perfil. Somem seu nome, notas, comentários, listas e seguidores. O login por e-mail continua existindo.</p></article>`;
}

// ---------- Moderação ----------
async function telaModerar(alvo) {
  const eu = vez;
  document.title = "Denúncias | Arquiba";
  const mostrar = (d) => {
    if (eu !== vez) return;
    alvo.innerHTML = `<h1>Denúncias</h1><h2>Comentários</h2>${d.comentarios.map((x) => `<div class="painel"><p>${esc(x.texto)}</p><p class="nota">@${esc(x.nome)}. ${plural(x.n, "denúncia")}: ${esc(x.motivos)}.${x.oculto ? " Escondido." : ""}</p><div class="acoes"><button class="botao" data-s="comentario" data-id="${x.id}" data-v="1">Apagar comentário</button><button class="botao vazado" data-s="comentario" data-id="${x.id}">Manter comentário</button></div></div>`).join("") || vazio("Nenhum comentário denunciado.")}
      <h2>Perfis</h2>${d.perfis.map((x) => `<div class="painel"><p><a href="#u/${esc(x.nome)}">@${esc(x.nome)}</a> ${esc(x.bio)}</p><p class="nota">${plural(x.n, "denúncia")}: ${esc(x.motivos)}.</p><div class="acoes"><button class="botao" data-s="perfil" data-id="${esc(x.nome)}" data-v="1">Tirar nome e comentários</button><button class="botao vazado" data-s="perfil" data-id="${esc(x.nome)}">Manter perfil</button></div></div>`).join("") || vazio("Nenhum perfil denunciado.")}`;
  };
  const fazer = async (corpo) => { const d = await agir("/api/moderar", corpo); if (d) mostrar(d); };
  atos = {
    comentario: (b) => fazer({ acao: "comentario", id: b.dataset.id, remover: !!b.dataset.v }),
    perfil: (b) => (!b.dataset.v || confirm(`Tirar o nome e os comentários de @${b.dataset.id}?`)) && fazer({ acao: "perfil", nome: b.dataset.id, remover: !!b.dataset.v }),
  };
  alvo.innerHTML = carregando("as denúncias");
  try { mostrar(await ler("/api/moderar")); } catch (e) { if (eu === vez) alvo.innerHTML = falhou(e); }
}

// ---------- Cliques ----------
const comuns = {
  fechar: () => caixa.close(),
  "criar-conta": () => { caixa.close(); casa.pedirConta(); },
  "de-novo": () => abrirTela(),
};
const ocupados = new Set();
async function tratar(e, tipo) {
  const el = e.target.closest("[data-s]");
  if (!el) return;
  const nativo = el.tagName === "FORM" ? "submit" : el.type === "search" ? "input" : el.matches("select, input") ? "change" : "click";
  if (tipo !== nativo) return;
  if (tipo === "submit") e.preventDefault();
  const f = comuns[el.dataset.s] || (caixa.contains(el) ? naCaixa : atos)[el.dataset.s];
  if (!f) return;
  if (tipo === "input") return f(el);
  // Ignora só o toque repetido no mesmo botão enquanto o primeiro não termina
  const id = [el.dataset.s, el.dataset.v, el.dataset.id].join();
  if (ocupados.has(id)) return;
  ocupados.add(id);
  try { await f(el); } finally { ocupados.delete(id); }
}
["click", "submit", "change", "input"].forEach((t) => document.addEventListener(t, (e) => tratar(e, t)));
caixa.addEventListener("click", (e) => { if (e.target === caixa) caixa.close(); });
