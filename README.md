# Arquiba

Entre, escolha seu clube e veja próximos jogos, resultados, tabela e desempenho.

São 24 clubes: todos os da Série A de 2026 e de 2027.

## Rodar no computador

Precisa do Node 22 ou mais novo.

```bash
npm install
```

Copie `env.exemplo` para `.env.local` e preencha as duas variáveis. Sem elas, só funciona o "Continuar sem conta".

```bash
npm run dev
```

Depois abra http://localhost:3000.

## Login e banco

Os dois ficam no Neon. O navegador nunca fala com ele: tudo passa por `api/conta.js`, e a sessão fica num cookie HttpOnly.

| Variável | O que é |
|---|---|
| `NEON_AUTH_URL` | Endereço do login (Settings > Better Auth, no painel do Neon) |
| `DATABASE_URL` | Conexão do usuário `arquiba_site`, que só acessa o schema `public`. É secreta |

## Publicação

O site está em https://arquiba.vercel.app. Cada envio para a branch `main` publica sozinho na Vercel, onde as duas variáveis já estão cadastradas (só em produção).

- **Mudou de endereço?** Adicione o novo em Better Auth > Trusted domains, senão login e nova senha são recusados, e troque `og:url` e `og:image` no `index.html`.
- **Falta fazer:** ligar um serviço de e-mail próprio (SMTP), porque o padrão do Neon é só para testes. Depois dá para exigir a confirmação de e-mail.
- **"Allow Localhost"** está ligado para o login funcionar no computador. Desligue se não for desenvolver localmente.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `js/times.js` | Clubes, cores e padrão da camisa |
| `js/conta.js` | Conta, no lado do navegador |
| `api/conta.js` | Login, cadastro, nova senha e time salvo, no Neon |
| `banco/tabelas.sql` | Tabela do time de cada torcedor |
| `js/app.js` | Telas |
| `css/style.css` | Visual, com os padrões de camisa em `.p-*` |
| `api/central.js` | Jogos e tabelas de um clube, da ESPN |
| `api/jogo.js` | Gols, escalações e local de um jogo, da ESPN |
| `scripts/dev.js` | Servidor local |

## Marca

| Item | Valor |
|---|---|
| Símbolo | Estádio, em `js/marca.js`. Até 60px, use a versão simplificada |
| Letra | Saira. Logo e títulos em itálico, peso 900 |
| Cores | Preto `#101112`, branco, cinza `#8b9196` e verde do campo `#1fa34a` |

A marca é igual para todos os times e fica sempre sobre preto. As cores do clube aparecem só no conteúdo.

Os arquivos de `img/` saem de `js/marca.js`. Para refazer: `node scripts/imagens.js` (precisa do Playwright).

## Limites dos dados

- A ESPN só tem os estaduais de MG, SP, RJ e RS. Para os outros clubes, o estadual não aparece.
- Quando só o dia do jogo está definido, o site mostra "Horário a definir".

Projeto de torcedor, sem vínculo com os clubes.
