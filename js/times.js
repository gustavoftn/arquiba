// Clubes disponíveis. O id é o da ESPN; as cores e o padrão desenham a camisa (css: .p-*).
// Usado tanto no navegador quanto nas funções de api/.
const t = (id, nome, central, uf, padrao, ...cores) => ({ id, nome, central, uf, padrao, cores });

export const TIMES = [
  t("3458", "Athletico-PR", "do Furacão", "PR", "listras", "#c8102e", "#000000"),
  t("7632", "Atlético-MG", "do Galo", "MG", "listras", "#000000", "#ffffff"),
  t("9967", "Bahia", "do Bahia", "BA", "tri", "#0b4ea2", "#e1241b", "#ffffff"),
  t("6086", "Botafogo", "do Fogão", "RJ", "listras", "#000000", "#ffffff"),
  t("6079", "Bragantino", "do Bragantino", "SP", "liso", "#ffffff", "#d2002e"),
  t("9318", "Chapecoense", "da Chape", "SC", "liso", "#00813a", "#ffffff"),
  t("874", "Corinthians", "do Timão", "SP", "risca", "#000000", "#ffffff"),
  t("3456", "Coritiba", "do Coxa", "PR", "peito", "#ffffff", "#00543d", "#00543d"),
  t("2022", "Cruzeiro", "do Cruzeiro", "MG", "liso", "#003a94", "#ffffff"),
  t("819", "Flamengo", "do Mengão", "RJ", "faixas", "#c3161c", "#000000"),
  t("3445", "Fluminense", "do Flu", "RJ", "tri", "#7a0f2b", "#00613c", "#ffffff"),
  t("6272", "Fortaleza", "do Leão do Pici", "CE", "trifaixas", "#0a3a82", "#c8102e", "#ffffff"),
  t("6273", "Grêmio", "do Grêmio", "RS", "tri", "#0a6ea8", "#000000", "#ffffff"),
  t("1936", "Internacional", "do Colorado", "RS", "liso", "#d50a14", "#ffffff"),
  t("6270", "Juventude", "do Ju", "RS", "listras", "#007a3a", "#ffffff"),
  t("9169", "Mirassol", "do Mirassol", "SP", "liso", "#ffd900", "#006b3c"),
  t("18127", "Novorizontino", "do Tigre do Vale", "SP", "listras", "#ffd500", "#000000"),
  t("2029", "Palmeiras", "do Verdão", "SP", "liso", "#006437", "#ffffff"),
  t("4936", "Remo", "do Leão Azul", "PA", "liso", "#0a2240", "#ffffff"),
  t("2674", "Santos", "do Peixe", "SP", "liso", "#ffffff", "#000000"),
  t("2026", "São Paulo", "do São Paulo", "SP", "peito", "#ffffff", "#d40026", "#000000"),
  t("3454", "Vasco", "do Vascão", "RJ", "diagonal", "#000000", "#ffffff"),
  t("9973", "Vila Nova", "do Vila", "GO", "liso", "#c8102e", "#ffffff"),
  t("3457", "Vitória", "do Vitória", "BA", "faixas", "#d3121a", "#000000"),
];

export const timePorId = (id) => TIMES.find((x) => x.id === String(id)) || null;
export const escudo = (id) => `https://a.espncdn.com/i/teamlogos/soccer/500/${id}.png`;
