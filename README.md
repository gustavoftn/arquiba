# Arquiba

Entre, escolha seu clube e veja próximos jogos, resultados, tabela e desempenho.

São 24 clubes: todos os da Série A de 2026 e de 2027.

## Rodar no computador

Precisa do Node 20 ou mais novo. Não há dependências para instalar.

```bash
npm run dev
```

Depois abra http://localhost:3000.

## Ligar o login

O login usa o Supabase Auth. Enquanto `js/config.js` estiver vazio, só funciona o "Continuar sem conta", que guarda o time no aparelho.

1. Crie um projeto no Supabase.
2. Em `js/config.js`, preencha o endereço do projeto e a chave **publicável** (nunca a secreta).
3. Em Authentication > URL Configuration, coloque o endereço do site em Site URL e em Redirect URLs. Inclua `http://localhost:3000` para testar localmente.

O time fica nos metadados do usuário, então não é preciso criar tabela.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `js/times.js` | Clubes, cores e padrão da camisa |
| `js/conta.js` | Login, cadastro, nova senha e time salvo |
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
