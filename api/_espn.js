export const BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer";

// "ufs": competição regional, consultada só para os clubes desses estados.
// Os outros estaduais (PR, BA, CE, GO, SC, PA) não existem na ESPN.
export const LIGAS = [
  { codigo: "bra.1", nome: "Brasileirão Série A" },
  { codigo: "bra.2", nome: "Brasileirão Série B" },
  { codigo: "bra.copa_do_brazil", nome: "Copa do Brasil" },
  { codigo: "bra.supercopa_do_brazil", nome: "Supercopa do Brasil" },
  { codigo: "conmebol.libertadores", nome: "Libertadores" },
  { codigo: "conmebol.sudamericana", nome: "Sul-Americana" },
  { codigo: "bra.copa_do_nordeste", nome: "Copa do Nordeste", ufs: ["BA", "CE"] },
  { codigo: "bra.camp.mineiro", nome: "Campeonato Mineiro", ufs: ["MG"] },
  { codigo: "bra.camp.paulista", nome: "Campeonato Paulista", ufs: ["SP"] },
  { codigo: "bra.camp.carioca", nome: "Campeonato Carioca", ufs: ["RJ"] },
  { codigo: "bra.camp.gaucho", nome: "Campeonato Gaúcho", ufs: ["RS"] },
];

export async function getJson(url) {
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

const ENCERRADOS = new Set(["STATUS_FINAL", "STATUS_FULL_TIME", "STATUS_FINAL_AET", "STATUS_FINAL_PEN"]);

// a_jogar | ao_vivo | intervalo | encerrado | adiado | cancelado
export function situacao(tipo) {
  const n = tipo?.name;
  if (ENCERRADOS.has(n)) return "encerrado";
  if (n === "STATUS_HALFTIME") return "intervalo";
  if (n === "STATUS_POSTPONED" || n === "STATUS_SUSPENDED") return "adiado";
  if (n === "STATUS_CANCELED" || n === "STATUS_ABANDONED") return "cancelado";
  if (tipo?.state === "in") return "ao_vivo";
  if (tipo?.state === "post") return "encerrado";
  return "a_jogar";
}
