// Marca Arquiba: o estádio. "mini" é a versão simplificada para até uns 60px.
const FORA = "M1 31a31 22 0 1 0 62 0a31 22 0 1 0-62 0ZM7 35.5a25 15.5 0 1 0 50 0a25 15.5 0 1 0-50 0Z";
const DENTRO = "M9.5 36a22.5 13.3 0 1 0 45 0a22.5 13.3 0 1 0-45 0ZM14 37.6a18 9.6 0 1 0 36 0a18 9.6 0 1 0-36 0Z";
export const COR = { preto: "#101112", branco: "#ffffff", cinza: "#8b9196", campo: "#1fa34a" };

// Desenhada para fundo preto: os corredores entre as arquibancadas são da cor do fundo
export const estadio = (mini = false) => `<svg viewBox="-1 5 66 54" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><g transform="rotate(-14 32 33)"><path fill-rule="evenodd" fill="${COR.branco}" d="${FORA}"/><path d="${mini
  ? "M16 6 22 24M48 6 42 24M-1 31 12 36M65 31 52 36"
  : "M32 6V22M12 8 21 25M52 8 43 25M-1 24 11 31M65 24 53 31M4 50 12 44M60 50 52 44M22 57 24 50M42 57 40 50"}" stroke="${COR.preto}" stroke-width="${mini ? 3 : 2}"/>${mini
  ? `<ellipse cx="32" cy="36.5" rx="20" ry="11" fill="${COR.campo}"/>`
  : `<path fill-rule="evenodd" fill="${COR.cinza}" d="${DENTRO}"/><path d="M22.5 32.8H41.5L44.5 42.6H19.5Z" fill="${COR.campo}" stroke="${COR.branco}" stroke-width="1.6"/><path d="M32 32.8V42.6" stroke="${COR.branco}" stroke-width="1.6"/><ellipse cx="32" cy="37.6" rx="3.4" ry="2" fill="${COR.branco}"/>`}</g></svg>`;

export const logo = (mini = false) => `<span class="logo">${estadio(mini)}<span>arquiba</span></span>`;
