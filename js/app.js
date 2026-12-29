import { TIMES, timePorId, escudo } from "./times.js";
import * as c from "./conta.js";
import { logo } from "./marca.js";

const app = document.getElementById("app");
const detalhe = document.getElementById("detalhe");
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (m) => `&#${m.charCodeAt(0)};`);

// ---------- Datas, sempre em Brasília ----------
const fmt = (o) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", ...o });
const F = {
  chave: new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }),
  dia: fmt({ day: "2-digit", month: "2-digit" }),
  longo: fmt({ weekday: "long", day: "numeric", month: "long" }),
  semana: fmt({ weekday: "short" }),
  mes: fmt({ month: "long", year: "numeric" }),
  hora: fmt({ hour: "2-digit", minute: "2-digit" }),
};
const chave = (d) => F.chave.format(new Date(d));
const hora = (j) => (j.horarioCerto ? F.hora.format(new Date(j.data)).replace(":", "h") : "Horário a definir");
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const semana = (d) => F.semana.format(new Date(d)).replace(".", "");
const diasAte = (d) => Math.round((Date.parse(chave(d)) - Date.parse(chave(Date.now()))) / 864e5);
const quando = (d) => { const n = diasAte(d); return n <= 0 ? "Hoje" : n === 1 ? "Amanhã" : `Faltam ${n} dias`; };

// ---------- Cores do clube ----------
const luz = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const tintaPara = (cor) => (contraste(cor, "#ffffff") >= 4.5 ? "#ffffff" : contraste(cor, "#000000") >= 4.5 ? "#000000" : "#ffffff");

const camisa = (t, classe = "") => t
  ? `<div class="pano p-${t.padrao} ${classe}" style="${t.cores.map((v, i) => `--c${i + 1}:${v}`).join(";")}">`
  : `<div class="pano p-neutro ${classe}">`;

function vestir(t) {
  const r = document.documentElement;
  const escuro = r.dataset.tema === "escuro";
  const [fundo, texto] = escuro ? ["#232628", "#ffffff"] : ["#ffffff", "#000000"];
  // Destaque: a primeira cor do clube que se lê sobre os cartões do tema; sem clube, o verde da marca
  const marca = escuro ? "#3ecb6c" : "#147a36";
  const destaque = t ? t.cores.find((v) => contraste(v, fundo) >= 4.5) || texto : marca;
  r.style.setProperty("--destaque", destaque);
  r.style.setProperty("--no-destaque", tintaPara(destaque));
}

// Escudos da ESPN têm 500px; o redimensionador dela entrega no tamanho usado (2x para telas densas)
const menor = (src, tam) => src.replace(/^https:\/\/a\.espncdn\.com(\/i\/.+)$/, `https://a.espncdn.com/combiner/i?img=$1&w=${tam * 2}&h=${tam * 2}`);
const img = (src, tam) => src
  ? `<img src="${esc(menor(src, tam))}" alt="" width="${tam}" height="${tam}">`
  : `<span class="sem-escudo" style="width:${tam}px;height:${tam}px"></span>`;
const disco = (src, tam, nome) => `<span class="disco">${src ? img(src, tam) : `<b>${esc(nome.charAt(0))}</b>`}</span>`;
// "do Galo", "da Chapecoense"
const artigo = () => (time.apelido.startsWith("da ") ? "a" : "o");

// ---------- Estado ----------
let time = null;
let dados = null;
let falha = false;
let filtro = { competicao: "", situacao: "" };
let mes = null;

let tabelaAberta = 0;
let relogio = null;

const ABAS = [["inicio", "Início"], ["calendario", "Calendário"], ["jogos", "Jogos"], ["tabela", "Tabela"], ["desempenho", "Desempenho"]];
const aba = () => { const h = location.hash.slice(1); return ABAS.some(([id]) => id === h) ? h : "inicio"; };

const meu = (j) => (j.casa.id === time.id ? j.casa : j.fora);
const rival = (j) => (j.casa.id === time.id ? j.fora : j.casa);
const rolando = (j) => j.situacao === "ao_vivo" || j.situacao === "intervalo";
const encerrados = () => dados.jogos.filter((j) => j.situacao === "encerrado" && meu(j).gols !== null && rival(j).gols !== null);
const futuros = () => dados.jogos.filter((j) => rolando(j) || (j.situacao === "a_jogar" && diasAte(j.data) >= 0));
// Resultado no tempo normal; decisão por pênaltis conta como empate
const resultado = (j) => { const d = meu(j).gols - rival(j).gols; return d > 0 ? "V" : d < 0 ? "D" : "E"; };
const NOME = { V: "Vitória", E: "Empate", D: "Derrota" };
const SITUACAO = { a_jogar: "A jogar", ao_vivo: "Ao vivo", intervalo: "Intervalo", encerrado: "Encerrado", adiado: "Adiado", cancelado: "Cancelado" };

// ---------- Entrada ----------
function telaEntrada(modo = "entrar", aviso = "") {
  vestir(null);
  document.title = "Arquiba";
  const T = {
    entrar: ["Entrar", "Entrar", "current-password"],
    criar: ["Criar conta", "Criar conta", "new-password"],
    esqueci: ["Recuperar senha", "Enviar link"],
    nova: ["Escolha uma senha nova", "Salvar senha", "new-password"],
  }[modo];
  app.innerHTML = `
  <main class="entrada">
    <div class="palco">${logo()}<div class="varal" aria-hidden="true">${TIMES.map((t) => `${camisa(t)}</div>`).join("")}</div></div>
    <section class="porta">
      <h1>Seu time, jogo a jogo</h1>
      <p class="apoio">Jogos, resultados e tabela do clube que você escolher.</p>
      <form novalidate>
        <h2>${T[0]}</h2>
        ${modo !== "nova" ? `<label>E-mail<input name="email" type="email" autocomplete="email" required></label>` : ""}
        ${modo !== "esqueci" ? `<label>Senha<input name="senha" type="password" autocomplete="${T[2]}" required>
          ${modo !== "entrar" ? "<small>Pelo menos 8 caracteres.</small>" : ""}</label>` : ""}
        <p class="aviso" role="status">${esc(aviso)}</p>
        <button class="botao">${T[1]}</button>
      </form>
      <div class="trocas">
        ${modo === "entrar" ? `<button data-modo="criar">Criar conta</button><button data-modo="esqueci">Esqueci a senha</button>` : ""}
        ${modo === "criar" || modo === "esqueci" ? `<button data-modo="entrar">Já tenho conta</button>` : ""}
      </div>
      ${modo !== "nova" ? `<div class="sem-conta"><button class="botao vazado" data-visitante>Continuar sem conta</button>
        <p>O time fica salvo só neste aparelho.</p></div>` : ""}
    </section>
  </main>`;

  app.querySelectorAll("[data-modo]").forEach((b) => { b.onclick = () => { telaEntrada(b.dataset.modo); $("input", app).focus(); }; });
  const v = $("[data-visitante]", app);
  if (v) v.onclick = () => { c.continuarSemConta(); rotear(); };

  $("form", app).onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const dizer = (m, erro = true) => { const p = $(".aviso", f); p.textContent = m; p.classList.toggle("erro", erro); };
    const email = f.email?.value.trim();
    const senha = f.senha?.value;
    if (f.email && !f.email.checkValidity()) { dizer("Digite um e-mail válido."); return f.email.focus(); }
    if (f.senha && senha.length < (modo === "entrar" ? 1 : 8)) {
      dizer(modo === "entrar" ? "Digite sua senha." : "A senha precisa de pelo menos 8 caracteres.");
      return f.senha.focus();
    }
    const botao = $(".botao", f);
    botao.disabled = true;
    dizer("", false);
    try {
      if (modo === "entrar") await c.entrar(email, senha);
      if (modo === "criar") await c.criar(email, senha);
      if (modo === "esqueci") {
        await c.pedirNovaSenha(email);
        return dizer("Se esse e-mail tiver conta, o link chega em alguns minutos.", false);
      }
      if (modo === "nova") {
        await c.trocarSenha(senha, tokenSenha);
        return telaEntrada("entrar", "Senha nova salva. Entre com ela.");
      }
      rotear();
    } catch (err) {
      dizer(err.message);
    } finally {
      botao.disabled = false;
    }
  };
}

// ---------- Escolha do time ----------
const semAcento = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function telaEscolha() {
  vestir(null);
  document.title = "Escolha seu time | Arquiba";
  const atual = c.conta.time;
  app.innerHTML = `
  <div class="topo"><div class="topo-linha">${logo(true)}</div></div>
  <main class="escolha">
    <header>
      <div><h1>Qual é o seu time?</h1><p class="apoio">Dá para trocar quando quiser.</p></div>
      <label class="busca"><span class="so-leitor">Buscar clube</span><input type="search" placeholder="Buscar clube" autocomplete="off"></label>
      ${timePorId(atual) ? `<button class="botao vazado" data-voltar>Voltar</button>` : `<button class="botao vazado" data-sair>Sair</button>`}
    </header>
    <p class="aviso erro" role="status"></p>
    <ul class="clubes">${TIMES.map((t) => `
      <li data-busca="${esc(semAcento(`${t.nome} ${t.apelido}`))}"><button data-time="${t.id}"${t.id === atual ? ' aria-current="true"' : ""}>
        ${camisa(t)}${disco(escudo(t.id), 56, t.nome)}</div>
        <strong>${esc(t.nome)}</strong></button></li>`).join("")}</ul>
    <p class="vazio" hidden>Nenhum clube com esse nome. A Arquiba tem os times da Série A de 2026 e de 2027.</p>
  </main>`;

  $("input", app).oninput = (e) => {
    const q = semAcento(e.target.value.trim());
    let n = 0;
    app.querySelectorAll("li").forEach((li) => { li.hidden = !li.dataset.busca.includes(q); n += !li.hidden; });
    $(".vazio", app).hidden = n > 0;
  };
  const volta = $("[data-voltar]", app);
  if (volta) volta.onclick = () => rotear();
  const sai = $("[data-sair]", app);
  if (sai) sai.onclick = sair;
  app.querySelectorAll("[data-time]").forEach((b) => {
    b.onclick = async () => {
      b.disabled = true;
      try {
        await c.salvarTime(b.dataset.time);
        // Sem armazenamento (navegação privada) o time vale só até fechar a página
        abrirCentral(timePorId(b.dataset.time));
        scrollTo(0, 0);
      } catch (err) { $(".aviso", app).textContent = err.message; b.disabled = false; }
    };
  });
}

async function sair() {
  try { await c.sair(); } catch (err) { return alert(err.message); }
  clearTimeout(relogio);
  time = dados = null;
  history.replaceState(null, "", location.pathname);
  telaEntrada();
}

// ---------- Central ----------
function abrirCentral(t) {
  if (time?.id !== t.id) {
    dados = null; falha = false; mes = null; tabelaAberta = 0;
    filtro = { competicao: "", situacao: "" };
  }
  time = t;
  vestir(t);
  document.title = `${t.nome} | Arquiba`;
  app.innerHTML = `
  <header class="topo">
    <div class="topo-linha">
      <a class="marca" href="#inicio" aria-label="Arquiba, início">${logo(true)}</a>
      <nav aria-label="Seções">${ABAS.map(([id, n]) => `<a href="#${id}">${n}</a>`).join("")}</nav>
      <details class="menu"><summary aria-label="${esc(t.nome)}, opções">${img(escudo(t.id), 28)}<span>${esc(t.nome)}</span></summary><div>
        ${c.conta.usuario ? `<p>${esc(c.conta.usuario.email)}</p>` : ""}
        <button data-acao="trocar">Trocar de time</button>
        <button data-acao="tema"></button>
        <button data-acao="sair">${c.conta.usuario ? "Sair" : "Entrar ou criar conta"}</button>
      </div></details>
    </div>
  </header>
  <main class="central" id="conteudo"></main>
  <footer class="rodape"><p>Projeto de torcedor, sem vínculo com os clubes. Dados da ESPN, no horário de Brasília.</p></footer>`;

  const rotulo = () => { $("[data-acao=tema]").textContent = document.documentElement.dataset.tema === "escuro" ? "Usar tema claro" : "Usar tema escuro"; };
  rotulo();
  $(".menu").onclick = (e) => {
    const acao = e.target.dataset.acao;
    if (!acao) return;
    if (acao === "trocar") { clearTimeout(relogio); telaEscolha(); scrollTo(0, 0); }
    if (acao === "sair") sair();
    if (acao === "tema") {
      const novo = document.documentElement.dataset.tema === "escuro" ? "claro" : "escuro";
      document.documentElement.dataset.tema = novo;
      try { localStorage.setItem("tema", novo); } catch { /* navegação privada */ }
      vestir(time); rotulo();
    }
  };
  desenhar();
  buscar();
}

async function buscar() {
  clearTimeout(relogio);
  const alvo = time;
  try {
    const r = await fetch(`/api/central?time=${alvo.id}`);
    if (!r.ok) throw new Error();
    const d = await r.json();
    if (time !== alvo) return;
    dados = d; falha = false;
  } catch {
    if (time !== alvo) return;
    falha = true;
  }
  if ($("#conteudo")) desenhar();
  relogio = setTimeout(() => (document.hidden ? null : buscar()), dados?.jogos.some(rolando) ? 30e3 : 5 * 60e3);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && time && $("#conteudo")) buscar(); });

function desenhar() {
  const alvo = $("#conteudo");
  if (!alvo) return;
  const atual = aba();
  document.querySelectorAll(".topo nav a").forEach((a) => {
    if (a.hash === `#${atual}`) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  if (!dados) {
    alvo.innerHTML = falha
      ? `<div class="recado"><h1>Os jogos não carregaram</h1><p>A ESPN não respondeu. Tente de novo em instantes.</p><button class="botao" data-tentar>Tentar de novo</button></div>`
      : `<div class="recado" role="status"><p>Carregando os jogos</p></div>`;
    const b = $("[data-tentar]", alvo);
    if (b) b.onclick = () => { falha = false; desenhar(); buscar(); };
    return;
  }
  const foco = document.activeElement?.id;
  alvo.innerHTML = (falha ? `<p class="faixa-aviso" role="status">Não deu para atualizar agora. Estes são os últimos dados carregados.</p>` : "")
    + { inicio, calendario, jogos, tabela, desempenho }[atual]();
  if (foco) document.getElementById(foco)?.focus();
}

const placar = (j) => (j.casa.gols === null || j.fora.gols === null ? "x"
  : `${j.casa.gols} x ${j.fora.gols}`);
const penaltis = (j) => (j.casa.penaltis !== null && j.fora.penaltis !== null ? `Pênaltis: ${j.casa.penaltis} x ${j.fora.penaltis}` : "");
const selo = (j) => j.situacao === "encerrado" && meu(j).gols !== null
  ? `<span class="selo r-${resultado(j)}">${NOME[resultado(j)]}</span>`
  : rolando(j) ? `<span class="selo vivo">${j.situacao === "intervalo" ? "Intervalo" : `Ao vivo ${esc(j.relogio || "")}`}</span>`
  : j.situacao !== "a_jogar" ? `<span class="selo">${SITUACAO[j.situacao]}</span>` : "";

const linhaJogo = (j) => `
  <li><button class="jogo" data-jogo="${j.id}">
    <span class="jogo-data"><strong>${F.dia.format(new Date(j.data))}</strong> ${semana(j.data)}</span>
    <span class="jogo-times">
      <span class="lado casa">${esc(j.casa.nome)} ${img(j.casa.escudo, 26)}</span>
      <b class="jogo-placar">${placar(j)}</b>
      <span class="lado">${img(j.fora.escudo, 26)} ${esc(j.fora.nome)}</span>
    </span>
    <span class="jogo-info">${esc(j.competicao)}</span>
    <span class="jogo-fim">${selo(j) || hora(j)}</span>
  </button></li>`;

function inicio() {
  const prox = futuros();
  const ultimos = encerrados().slice(-5);
  const j = prox.find(rolando) || prox[0] || ultimos.at(-1);
  if (!j) return `<div class="recado"><h1>Sem jogos por enquanto</h1><p>A ESPN ainda não publicou jogos d${artigo()} ${esc(time.nome)}.</p></div>`;
  const acabou = j.situacao === "encerrado";
  const titulo = rolando(j) ? "Jogando agora" : acabou ? "Último jogo" : "Próximo jogo";
  const seguintes = prox.filter((x) => x !== j).slice(0, 5);
  const n = (r) => ultimos.filter((x) => resultado(x) === r).length;
  const plural = (q, s) => `${q} ${s}${q === 1 ? "" : "s"}`;

  return `
  <section class="confronto">
    <div class="confronto-texto">
      <p class="confronto-tipo">${titulo}</p>
      <h1><span>${esc(j.casa.nome)}</span> <em>${placar(j)}</em> <span>${esc(j.fora.nome)}</span></h1>
      <p class="confronto-quando">${maiuscula(F.longo.format(new Date(j.data)))}${acabou ? "" : `, ${j.horarioCerto ? hora(j) : "horário a definir"}`}</p>
      <p>${esc(j.competicao)}${j.estadio ? `<br>${esc(j.estadio)}` : ""}${penaltis(j) ? `<br>${penaltis(j)}` : ""}</p>
      <div class="confronto-acoes">
        <strong>${rolando(j) ? (j.situacao === "intervalo" ? "Intervalo" : esc(j.relogio || "Ao vivo")) : acabou ? NOME[resultado(j)] : quando(j.data)}</strong>
        <button data-jogo="${j.id}">Ver detalhes</button>
      </div>
    </div>
    <div class="mantos" aria-hidden="true">
      ${[j.casa, j.fora].map((l) => `${camisa(timePorId(l.id))}${disco(l.escudo, 100, l.nome)}</div>`).join("")}
    </div>
  </section>
  <div class="duas">
    <section>
      <h2>Próximos jogos</h2>
      ${seguintes.length ? `<ul class="lista curta">${seguintes.map(linhaJogo).join("")}</ul><a class="mais" href="#jogos">Ver todos os jogos</a>`
        : `<p class="vazio">A ESPN ainda não publicou os próximos jogos d${artigo()} ${esc(time.nome)}.</p>`}
    </section>
    <div class="pilha">
      ${ultimos.length ? `<section>
        <h2>Últimos ${ultimos.length} jogos</h2>
        <ol class="forma">${ultimos.map((x) => `<li><button class="r-${resultado(x)}" data-jogo="${x.id}" aria-label="${NOME[resultado(x)]}: ${esc(x.casa.nome)} ${placar(x)} ${esc(x.fora.nome)}">${resultado(x)}</button>${img(rival(x).escudo, 28)}</li>`).join("")}</ol>
        <p class="nota">${plural(n("V"), "vitória")}, ${plural(n("E"), "empate")} e ${plural(n("D"), "derrota")}.</p>
      </section>` : ""}
      ${recorte()}
    </div>
  </div>`;
}

const semBola = (t) => t.clubes.every((x) => !x.jogos);

// Pedaço da tabela em volta do time
function recorte() {
  const t = dados.tabelas.find((x) => !semBola(x)) || dados.tabelas[0];
  if (!t) return "";
  const i = t.clubes.findIndex((x) => x.id === time.id);
  const ini = Math.max(0, Math.min(i - 2, t.clubes.length - 5));
  return `<section><h2>${t.nome} ${t.temporada}</h2>
    <table class="tabela mini"><thead><tr><th>Pos.</th><th class="clube">Clube</th><th>Jogos</th><th>Pontos</th></tr></thead>
    <tbody>${t.clubes.slice(ini, ini + 5).map((x) => `<tr${x.id === time.id ? ' class="meu"' : ""}><td>${x.posicao}</td><td class="clube">${img(x.escudo, 22)}<span>${esc(x.nome)}</span></td><td>${x.jogos}</td><td><b>${x.pontos}</b></td></tr>`).join("")}</tbody></table>
    <a class="mais" href="#tabela">Ver tabela completa</a></section>`;
}

const mesAtual = () => mes || (mes = chave(Date.now()).slice(0, 7));
const andarMes = (n) => { const [a, m] = mesAtual().split("-").map(Number); mes = new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7); };

function calendario() {
  const [a, m] = mesAtual().split("-").map(Number);
  const primeiro = new Date(Date.UTC(a, m - 1, 1, 12));
  const recuo = (primeiro.getUTCDay() + 6) % 7;
  const total = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const porDia = new Map();
  dados.jogos.forEach((j) => { const k = chave(j.data); if (k.startsWith(mes)) porDia.set(k, [...(porDia.get(k) || []), j]); });
  const hoje = chave(Date.now());
  const dias = Array.from({ length: total }, (_, i) => {
    const k = `${mes}-${String(i + 1).padStart(2, "0")}`;
    const j = porDia.get(k)?.[0];
    const cls = `dia${k === hoje ? " hoje" : ""}`;
    if (!j) return `<div class="${cls}"><span>${i + 1}</span></div>`;
    const r = j.situacao === "encerrado" && meu(j).gols !== null ? ` r-${resultado(j)}` : "";
    const texto = r ? placar(j) : j.situacao === "a_jogar" ? (j.horarioCerto ? hora(j) : "A definir") : SITUACAO[j.situacao];
    return `<button class="${cls} tem${r}" data-jogo="${j.id}" aria-label="${i + 1}, ${esc(j.casa.nome)} ${placar(j)} ${esc(j.fora.nome)}, ${texto}">
      <span>${i + 1}</span>${img(rival(j).escudo, 34)}<b>${texto}</b><small>${j.casa.id === time.id ? "em casa" : "fora"}</small></button>`;
  });
  return `<section>
    <div class="titulo-linha"><h1>${maiuscula(F.mes.format(primeiro))}</h1>
      <div class="passos"><button id="mes-antes" data-mes="-1" aria-label="Mês anterior">‹</button><button id="mes-hoje" data-mes="0">Hoje</button><button id="mes-depois" data-mes="1" aria-label="Próximo mês">›</button></div></div>
    <div class="semana" aria-hidden="true">${["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((d) => `<span>${d}</span>`).join("")}</div>
    <div class="mes">${"<i></i>".repeat(recuo)}${dias.join("")}</div>
    ${porDia.size ? "" : `<p class="vazio">Nenhum jogo d${artigo()} ${esc(time.nome)} neste mês.</p>`}
  </section>`;
}

function jogos() {
  const comps = [...new Set(dados.jogos.map((j) => j.competicao))];
  const passa = { "": () => true, proximos: (j) => futuros().includes(j), encerrados: (j) => j.situacao === "encerrado" };
  const sit = filtro.situacao || (futuros().length ? "proximos" : "encerrados");
  let lista = dados.jogos.filter((j) => (!filtro.competicao || j.competicao === filtro.competicao) && passa[sit === "todos" ? "" : sit](j));
  if (sit === "encerrados") lista = lista.reverse();
  const grupos = [];
  lista.forEach((j) => {
    const nome = maiuscula(F.mes.format(new Date(j.data)));
    if (grupos.at(-1)?.nome !== nome) grupos.push({ nome, jogos: [] });
    grupos.at(-1).jogos.push(j);
  });
  const op = (v, n, sel) => `<option value="${esc(v)}"${v === sel ? " selected" : ""}>${esc(n)}</option>`;
  return `<section>
    <div class="titulo-linha"><h1>Jogos</h1><div class="filtros">
      <label>Mostrar<select id="f-sit" data-filtro="situacao">${op("proximos", "Próximos", sit)}${op("encerrados", "Encerrados", sit)}${op("todos", "Todos", sit)}</select></label>
      <label>Competição<select id="f-comp" data-filtro="competicao">${op("", "Todas", filtro.competicao)}${comps.map((x) => op(x, x, filtro.competicao)).join("")}</select></label>
    </div></div>
    ${grupos.map((g) => `<h2 class="mes-nome">${g.nome}</h2><ul class="lista">${g.jogos.map(linhaJogo).join("")}</ul>`).join("")
      || `<p class="vazio">Nenhum jogo com esses filtros. Mude a competição ou mostre todos.</p>`}
  </section>`;
}

function tabela() {
  if (!dados.tabelas.length) {
    return `<div class="recado"><h1>Tabela indisponível</h1><p>${dados.tabelaFalhou ? "A ESPN não respondeu. Tente de novo em instantes." : `${artigo().toUpperCase()} ${esc(time.nome)} ainda não aparece nas tabelas da ESPN.`}</p></div>`;
  }
  const i = Math.min(tabelaAberta, dados.tabelas.length - 1);
  const t = dados.tabelas[i];
  return `<section>
    <div class="titulo-linha"><h1>${t.nome} ${t.temporada}</h1>
      ${dados.tabelas.length > 1 ? `<div class="passos">${dados.tabelas.map((x, k) => `<button id="tab-${k}" data-tabela="${k}" aria-pressed="${k === i}">${x.nome} ${x.temporada}</button>`).join("")}</div>` : ""}</div>
    ${semBola(t) ? `<p class="nota">O campeonato ainda não começou, por isso todos estão com zero.</p>` : ""}
    <div class="rolagem" tabindex="0" role="region" aria-label="Classificação"><table class="tabela">
      <thead><tr><th>Pos.</th><th class="clube">Clube</th><th>Pontos</th><th>Jogos</th><th>V</th><th>E</th><th>D</th><th>Gols pró</th><th>Contra</th><th>Saldo</th></tr></thead>
      <tbody>${t.clubes.map((x) => `<tr${x.id === time.id ? ' class="meu"' : ""}><td>${x.posicao}</td><td class="clube">${img(x.escudo, 26)}<span>${esc(x.nome)}</span></td><td><b>${x.pontos}</b></td><td>${x.jogos}</td><td>${x.vitorias}</td><td>${x.empates}</td><td>${x.derrotas}</td><td>${x.pro}</td><td>${x.contra}</td><td>${x.saldo > 0 ? "+" : ""}${x.saldo}</td></tr>`).join("")}</tbody>
    </table></div></section>`;
}

function desempenho() {
  const todos = encerrados();
  if (!todos.length) return `<div class="recado"><h1>Sem jogos encerrados</h1><p>O desempenho aparece depois do primeiro resultado.</p></div>`;
  const ano = chave(todos.at(-1).data).slice(0, 4);
  const lista = todos.filter((j) => chave(j.data).startsWith(ano));
  const conta = (js) => {
    const s = { V: 0, E: 0, D: 0, pro: 0, contra: 0, n: js.length };
    js.forEach((j) => { s[resultado(j)]++; s.pro += meu(j).gols; s.contra += rival(j).gols; });
    return { ...s, ap: Math.round(((s.V * 3 + s.E) / (s.n * 3)) * 100) };
  };
  const linha = (nome, js) => {
    if (!js.length) return "";
    const s = conta(js);
    return `<tr><th scope="row">${esc(nome)}</th><td class="barra-cel"><div class="barra" role="img" aria-label="${s.V} vitórias, ${s.E} empates, ${s.D} derrotas">${["V", "E", "D"].map((r) => (s[r] ? `<i class="r-${r}" style="flex:${s[r]}">${s[r]}</i>` : "")).join("")}</div></td><td>${s.n}</td><td>${s.pro}</td><td>${s.contra}</td><td><b>${s.ap}%</b></td></tr>`;
  };
  const bloco = (titulo, linhas) => `<h2>${titulo}</h2><div class="rolagem" tabindex="0" role="region" aria-label="${titulo}"><table class="tabela medida">
    <thead><tr><th></th><th>Resultados</th><th>Jogos</th><th>Gols pró</th><th>Contra</th><th>Aproveit.</th></tr></thead><tbody>${linhas}</tbody></table></div>`;
  const s = conta(lista);
  return `<section>
    <h1>Desempenho em ${ano}</h1>
    <p class="frase">Em ${s.n} jogos, ${artigo()} ${esc(time.nome)} fez ${s.pro} gols, sofreu ${s.contra} e ganhou <strong>${s.ap}%</strong> dos pontos.</p>
    <p class="legenda"><span class="r-V">Vitórias</span><span class="r-E">Empates</span><span class="r-D">Derrotas</span></p>
    ${bloco("Por competição", [...new Set(lista.map((j) => j.competicao))].map((n) => linha(n, lista.filter((j) => j.competicao === n))).join(""))}
    ${bloco("Mando de campo", linha("Em casa", lista.filter((j) => j.casa.id === time.id)) + linha("Fora", lista.filter((j) => j.casa.id !== time.id)))}
    <p class="nota">Jogo decidido nos pênaltis conta como empate.</p>
  </section>`;
}

// ---------- Detalhes do jogo ----------
async function abrirJogo(id) {
  const j = dados.jogos.find((x) => x.id === id);
  if (!j) return;
  detalhe.dataset.id = id;
  detalhe.innerHTML = `
    <div class="det-topo">${[j.casa, j.fora].map((l) => `${camisa(timePorId(l.id))}${disco(l.escudo, 60, l.nome)}</div>`).join("")}</div>
    <button class="fechar" data-fechar aria-label="Fechar">×</button>
    <div class="det-corpo">
      <h2>${esc(j.casa.nome)} <em>${placar(j)}</em> ${esc(j.fora.nome)}</h2>
      <p>${selo(j)} ${esc(j.competicao)}</p>
      <p>${maiuscula(F.longo.format(new Date(j.data)))}, ${j.horarioCerto ? hora(j) : "horário a definir"}${penaltis(j) ? `<br>${penaltis(j)}` : ""}</p>
      <div class="det-extra" role="status"><p class="nota">Carregando detalhes</p></div>
    </div>`;
  if (!detalhe.open) detalhe.showModal();
  let html;
  try {
    const r = await fetch(`/api/jogo?id=${j.id}&liga=${encodeURIComponent(j.liga)}`);
    if (!r.ok) throw new Error();
    const d = await r.json();
    const nomeDe = (x) => (x === j.casa.id ? j.casa.nome : x === j.fora.id ? j.fora.nome : "");
    const local = d.estadio || j.estadio;
    html = `
      ${local ? `<p><strong>Local</strong> ${esc(local)}${d.cidade ? `, ${esc(d.cidade)}` : ""}</p>` : ""}
      ${d.canais.length ? `<p><strong>Transmissão</strong> ${esc(d.canais.join(", "))}</p>` : ""}
      ${d.gols.length ? `<h3>Gols</h3><ul class="gols">${d.gols.map((g) => `<li><b>${esc(g.minuto)}</b> ${esc(g.jogador)}${g.contra ? " (contra)" : g.penalti ? " (pênalti)" : ""} <span>${esc(nomeDe(g.time))}</span></li>`).join("")}</ul>` : ""}
      ${d.escalacoes.length ? `<h3>Escalações</h3><div class="escalacoes">${d.escalacoes.map((e) => `<div><h4>${esc(nomeDe(e.time))}${e.formacao ? ` <span>${esc(e.formacao)}</span>` : ""}</h4><ol>${e.titulares.map((p) => `<li><b>${esc(p.numero)}</b> ${esc(p.nome)}</li>`).join("")}</ol></div>`).join("")}</div>`
        : j.situacao === "a_jogar" ? `<p class="nota">As escalações aparecem perto da hora do jogo.</p>` : ""}`;
  } catch { html = `<p class="nota">Os detalhes não carregaram. Feche e abra o jogo de novo.</p>`; }
  if (detalhe.dataset.id === id) $(".det-extra", detalhe).innerHTML = html;
}
detalhe.onclick = (e) => { if (e.target === detalhe || e.target.closest("[data-fechar]")) detalhe.close(); };

app.addEventListener("click", (e) => {
  if (!e.target.closest(".menu")) $(".menu[open]", app)?.removeAttribute("open");
  const b = e.target.closest("[data-jogo],[data-mes],[data-tabela]");
  if (!b) return;
  if (b.dataset.jogo) return abrirJogo(b.dataset.jogo);
  if (b.dataset.mes) { if (b.dataset.mes === "0") mes = null; else andarMes(Number(b.dataset.mes)); }
  if (b.dataset.tabela) tabelaAberta = Number(b.dataset.tabela);
  desenhar();
});
app.addEventListener("change", (e) => {
  const f = e.target.dataset.filtro;
  if (f) { filtro[f] = e.target.value; desenhar(); }
});
addEventListener("hashchange", () => { if ($("#conteudo")) { desenhar(); scrollTo(0, 0); } });

// ---------- Início ----------
function rotear() {
  if (!c.conta.usuario && !c.conta.visitante) return telaEntrada();
  const t = timePorId(c.conta.time);
  if (t) abrirCentral(t); else telaEscolha();
}

// O link de nova senha volta para cá com ?token=... (ou ?error=... quando já não vale)
const chegada = new URLSearchParams(location.search);
const tokenSenha = chegada.get("token");
if (location.search) history.replaceState(null, "", location.pathname + location.hash);

if (tokenSenha) telaEntrada("nova");
else if (chegada.has("error")) telaEntrada("esqueci", "Esse link expirou ou já foi usado. Peça outro.");
else {
  // Se o serviço de login falhar, a entrada aparece e o modo sem conta continua valendo
  await c.iniciar().catch(() => {});
  rotear();
}
