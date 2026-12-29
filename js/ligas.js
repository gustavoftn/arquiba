// Competições acompanhadas. O código é o da ESPN.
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
