# CLAUDE.md — Ecossistema Davi Leles (CDV · Tica Promos/TSP · TeamRausch · pessoais)

> Contexto único, igual em todos os repositórios de `davileles`. Leia a seção **0** sempre; depois vá direto à seção do repositório em que está trabalhando (seção 4).
> Este arquivo fica em repositórios **públicos**: nunca coloque aqui token, senha, CPF, telefone ou e-mail de terceiros.

---

## 0. Regras de trabalho (valem para todo repo)

### Comunicação
- Responder **sempre em português (PT-BR)**. O Davi usa muito ditado por voz: interprete texto truncado em vez de pedir esclarecimento.
- Preferir **entregar a mudança pronta** a explicar. Aprovações vêm curtas ("sim", "pode fazer", "faça").
- Mudança significativa: apresentar o escopo antes; correções pequenas: aplicar direto.
- Sempre dizer **arquivo + repositório** de cada mudança.
- O Davi não tem terminal local: trabalha por interfaces web (GitHub web, Railway, Claude). Nunca pedir que ele rode comando local.

### Git / deploy
- Commit e push **direto na `main`**, sem branch e sem PR — inclusive em sessão na nuvem que sugira branch `claude/...`.
- O push **publica em produção na hora** (GitHub Pages em 1–10 min; Railway faz deploy automático a cada commit). **Nunca** pedir redeploy manual no Railway.
- Se o push for recusado: `git pull --rebase origin main` e enviar de novo. **Nunca `push --force`.**
- Existe concorrência real (outras sessões, GitHub Actions e o proxy escrevem nos mesmos repos): **sempre partir do estado atual** do arquivo antes de editar (lost update é o risco nº 1).
- Sem git (só API do GitHub):
  - Arquivo único: `GET contents` → SHA **fresco** → `PUT /repos/davileles/{repo}/contents/{arquivo}`. Nunca reutilizar SHA.
  - Vários arquivos atômicos: blobs → tree (`base_tree`) → commit → `PATCH ref`.
  - Arquivo > 1 MB: ler por `git/blobs/{sha}` (a Contents API devolve `encoding:none`). **Não** validar pelo `raw.githubusercontent.com` (cache CDN desatualizado).
  - Depois do push, reler o arquivo e conferir.
  - `painel-cdv/scripts/cdv_commit.py` já implementa isso (SHA fresco, blob > 1 MB, retry em 409, guardas, `--dry-run`).
- Token: sempre via variável de ambiente / credencial da sessão. **Nunca** hardcode de token em código ou em arquivo versionado.

### Validação obrigatória antes de commitar
- `node --check arquivo.js` (ESM: `node --input-type=module --check < arquivo.js`).
- HTML: extrair todos os `<script>` inline (só os que o navegador executa como JS), concatenar e rodar `node --check`.
- `node --check` **não pega** TDZ nem referência inexistente: conferir ordem de declarações e nomes usados.
- Patches por string (python): `assert c.count(OLD) == 1` antes de cada `replace`.
- Arquivos grandes (index.html/server.js de 300 KB a 1,1 MB): usar grep/python, nunca reescrever o arquivo inteiro a partir de saída de ferramenta (pode vir truncada).

### Guardas de CI (`.github/workflows/guardas.yml`)
Presentes em painel-cdv, baileys-server, gestor-cdv, concierge, tudo-sobre-promos e financas. Todos reutilizam `davileles/painel-cdv/.github/workflows/guardas-lib.yml@main` → `painel-cdv/scripts/guardas.mjs`:
1. **Sintaxe** — `node --check` em `.js/.mjs/.cjs` e nos `<script>` inline.
2. **Superfície** — `.github/superficie.json` = `{limiarRemocao:150, arquivos:{<arq>:{minLinhas, obrigatorio:[...]}}}`. Marcadores são strings literais (ex.: `app.get('/status'`, `function enviarWA(`). Se sumirem, o CI falha.
3. **Regressão** — remoção líquida > 150 linhas é barrada, salvo se a mensagem do commit contiver `refactor|refatora|remove|remocao|limpeza|cleanup|deprecat|delet|migra|rewrite|reescrit|split|extrai|extract|revert|[grande]`.
- Renomeou/removeu rota ou função listada? **Atualize `superficie.json` no mesmo commit.** Criou função exportada importante? Acrescente o marcador.

### Convenções de UI (todos os projetos)
- Todo seletor/dropdown com opções em **ordem alfabética**.
- 🛫 para data de ida, 🛬 para data de volta.
- Dois campos de data em sequência (de/até, ida/volta, check-in/check-out): o 2º abre no mês da 1ª data escolhida, não no mês corrente. Marcar o 2º com `data-data-de="id-do-1º"` (vários: `"a,b"`; classe: `".x"`) e incluir o bloco "Par de datas" (`window.__parDatas`) no fim do `<body>` — mesmo código em todos os projetos.
- Cards de revisão no Telegram: **sem blocos expansíveis/colapsáveis**.
- Painel do membro CDV, gestor-cdv e concierge: ícones **Phosphor** (sprite SVG `#i-*`) em vez de emoji de interface; menu lateral à esquerda com grupos (gaveta "☰ Menu" abaixo de 900 px).
- Preferir soluções **sem novo serviço externo**.
- Horário: sempre `America/Sao_Paulo` (`-03:00` fixo, sem horário de verão).

---

## 1. Mapa dos repositórios

| Repo | O que é | Hospedagem | Domínio / URL | Módulo |
|---|---|---|---|---|
| `painel-cdv` | Proxy central (`index.js`) + painel do membro CDV (`index.html`) + coletores (Actions) + JSONs públicos | Railway (proxy) + GitHub Pages | `cdv-proxy-production.up.railway.app` · `painel.clubedoviajante.com.br` · `ir.clubedoviajante.com.br` | **CommonJS** |
| `baileys-server` | WhatsApp (Baileys) + Telegram (GramJS) + radares de afiliados + filas de envio; `wa-envio/` (Go) | Railway (2 serviços) | `baileys-server-production-ebfe.up.railway.app` | **ESM** |
| `gestor-cdv` (ex-`gerador-cdv`) | Painel de Gestão CDV (ofertas, emissões, alertas, campanhas, reentrada, grupos, config) | GitHub Pages | `davileles.github.io/gestor-cdv` (o antigo `/gerador-cdv/` dá 404) | HTML único |
| `concierge` | Painel do Concierge Estratégico + portal do cliente + cadastro + DS-160 + `lembrete-voo.js` (**sem dados de cliente** desde 25/09/2026) | GitHub Pages (`pages.yml`) | `concierge.clubedoviajante.com.br` | HTML único |
| `roteiros` | Páginas de roteiro publicadas (clientes do concierge e membros) | GitHub Pages | `roteiros.clubedoviajante.com.br` | estático |
| `dados` (**privado**) | Todos os dados sensíveis/persistentes (CDV, TSP, concierge) | — | — | JSON |
| `tudo-sobre-promos` | Painel de gestão Tica Promos/TSP + coletor de comissões | GitHub Pages | `gestao.ticapromos.com.br` | HTML único |
| `tica-grupos` (ex-`davileles-grupos`) | Landings de entrada nos grupos TSP (geral + nichos) | GitHub Pages | `grupos.ticapromos.com.br` | estático |
| `tica-site` | Site público de ofertas | GitHub Pages | `ticapromos.com.br` | estático |
| `tsp-site` | Site público antigo (mesmo conteúdo) | GitHub Pages | `www.tudosobrepromos.com` (domínio não será renovado; vence out/2026) | estático |
| `davileles-site` | Espelho "Promos do Davi" | GitHub Pages | `davileles.com` (guarda-chuva em aposentadoria) | estático |
| `teamrausch` | Sistema do estúdio (Wellhub, agenda, totem, TV, mensagens) — `app/` + `whatsapp/` | Railway (2 serviços) | `app.teamrausch.com.br` (via Cloudflare) · `appteamrausch-production.up.railway.app` | CommonJS |
| `financas` | App de finanças da família + proxy de IA próprio | GitHub Pages + Railway (`proxy/`) | `davileles.github.io/financas` | ESM (proxy) |
| `castanheiras` | Gestão de contas do condomínio Edifício Castanheiras | GitHub Pages + Railway (`api/`) | `davileles.github.io/castanheiras` · `castanheiras-production.up.railway.app` | CommonJS |
| `castanheiras-dados` (**privado**) | `dados.json` + comprovantes do condomínio | — | — | JSON |

Nomes antigos que ainda funcionam só por redirect (não depender deles): `gerador-cdv`→`gestor-cdv`, `davileles-grupos`→`tica-grupos`, `cdv-tsp-dados`→`dados`.

---

## 2. Arquitetura

```
Membro ── painel.clubedoviajante.com.br (painel-cdv/index.html)
                                   │
gestor-cdv · concierge · tudo-sobre-promos · roteiros · baileys-server
                                   │
                    PROXY CDV (painel-cdv/index.js, Railway)
                    ├─ GitHub API → painel-cdv (JSON públicos)
                    │             → davileles/dados (sensíveis, tsp/, concierge/, castanheiras/)
                    │             → roteiros (páginas)
                    ├─ encurtador ir.clubedoviajante.com.br / distribuidor ir.ticapromos.com.br
                    └─ BAILEYS_URL → baileys-server
                                   │
                    BAILEYS-SERVER (Railway)
                    ├─ WhatsApp: conta principal (Baileys) → leitura + DM + reserva
                    ├─ wa-envio (Go/whatsmeow, serviço separado) → envio em grupo de tico-02/03
                    ├─ Telegram: GramJS (fonte de cupons) + 3 bots (TSP, Passagens CDV, Ofertas CDV)
                    ├─ radares Amazon/ML/Shopee/Magalu/Awin
                    ├─ sync-github → davileles/dados/tsp/ · feed-publico → tica-site, tsp-site
                    └─ agenda-actions → dispara workflows (cron do Actions é só fallback)

TeamRausch, financas e castanheiras são ISOLADOS (serviços, tokens e dados próprios).
```

**Regra de impacto:** antes de alterar/remover rota do proxy (`painel-cdv/index.js`), verificar consumidores em `gestor-cdv`, `concierge`, `tudo-sobre-promos`, `baileys-server`, `roteiros` (páginas publicadas), `concierge/lembrete-voo.js` e `painel-cdv/index.html`. Rotas do `baileys-server` são consumidas por `gestor-cdv`, `concierge` e `tudo-sobre-promos`.

---

## 3. Dados e segurança

- **`painel-cdv` e `concierge` são repos públicos** (servem o Pages). Dado pessoal **nunca** vive no `painel-cdv`.
- O proxy decide o repo de cada arquivo (`repoDoArquivo`):
  - `tsp/*`, `castanheiras/*` → `GITHUB_REPO_TSP` (padrão `davileles/dados`)
  - `ARQUIVOS_SENSIVEIS` (`membros`, `perfis`, `cartoes`, `assinaturas`, `desejos`, `campanhas`, `roteiros-membros`, `hubla-webhooks-log`) → `GITHUB_REPO_DADOS`
  - resto → `GITHUB_REPO` (painel-cdv)
  - concierge: **tudo** em `davileles/dados/concierge/` (`CONCIERGE_DADOS_REPO`) — clientes, ds160, reservas, viagens, demandas, modelos, agendamentos, cfg, alertas, msgs-enviadas, debug-log e `arquivos/`. `getConciergeFile/putConciergeFile` sem repo explícito prefixam `concierge/` sozinhos. **Nada de dado de cliente no repo `concierge`** (é público).
- **Dois "cartões":** `cartoes.json` = cartões **dos membros** (sensível, repo dados). `cartoes-catalogo.json` = catálogo público de cartões de crédito (rotas `/catalogo-cartoes`).
- **Modo dev:** `?env=dev` no front liga `IS_DEV` → header `x-cdv-env: dev` → o proxy lê/grava `X-dev.json` e prefixa commit com `[DEV]`.
- **Escrita concorrente:** `ofertas*.json` e `passagens.json` são escritos pelo proxy e pelo Actions ao mesmo tempo → usar `reconciliar-estado.js` ou Contents API com SHA fresco; nunca `pull --rebase` ingênuo em cima de dado.
- Trocar `CONCIERGE_SESSION_SECRET` ou `GITHUB_TOKEN` do proxy derruba todas as sessões do concierge.

---

## 4. Repositórios em detalhe

### 4.1 `painel-cdv`

**Arquivos**
- `index.js` — proxy Express (CommonJS; `express ^4.18`, `node-fetch ^2`), ~9,4k linhas.
- `index.html` — painel do membro (~10,8k linhas). `CNAME` = `painel.clubedoviajante.com.br`.
- `cdv-redesign.css/.js` — camada visual (tema claro padrão, barra inferior no celular, ⌘K, `window.CDV_DENSIDADE=false` desliga densidade).
- `iata.js` — base gerada de ~4.9k aeroportos (fora do guarda de regressão).
- `transferencia-deducao.js`, `passagens-datas.js`, `passagens-escopo.js` — módulos do proxy. **`transferencia-deducao.js` tem cópia espelhada em `gestor-cdv/index.html`: mudar um exige mudar o outro.**
- Coletores/scripts do Actions: `coletar.js`, `coletar-inter.js`, `coletar-meliuz.js`, `coletar-topcashback.js`, `coletar-radar.js`, `coletar-cartoes.js`, `catalogo-meliuz.js`, `resumo-diario.js`, `arquivar-passagens.js`, `reconciliar-estado.js`, `mensagem-radar.js` (kill switch `AUTO_PUBLICAR_VARIACOES=false`), `alerta-operador.js` (kill switch `ALERTAS_OPERADOR=false`).
- `scripts/guardas.mjs`, `scripts/cdv_commit.py`, `valida_catalogo.py`, `PIPELINE.md` (pesquisa de salas VIP), `diag.html`.
- JSONs públicos: `milhas.json`, `historico.json` (~6 MB), `ofertas*.json`, `alertas.json`, `variacoes-notificadas.json`, `historico-transferencias.json`, `validades-livelo.json`, `saude-coleta.json`, `passagens.json` (janela quente) + `passagens-historico-{ANO}-S{1|2}.json` + index, `links.json` (encurtador), `cliques.json`, `cartoes-catalogo.json` + `cartoes-alvos/fontes/fontes-manuais/captura-pendente.json`, `bandeiras.json`, `lounges-db.json` (274 salas / 113 aeroportos), `meliuz-lojas.json`, `topcashback-lojas.json`.

**Variáveis de ambiente (Railway, serviço proxy)**
`PORT`, `GITHUB_TOKEN` (inclui Actions:write para disparar `lembrete-voo.yml` no concierge), `GITHUB_REPO`, `GITHUB_REPO_DADOS`, `GITHUB_REPO_TSP`, `CONCIERGE_SESSION_SECRET`, `HUBLA_TOKEN`, `RESEND_API_KEY` (sem ela, OTP só no log `[OTP-DEV]`), `ANTHROPIC_API_KEY`, `BAILEYS_URL`, `TSP_TENANT_SECRET` (**igual** ao do baileys-server), `TSP_APPS_SCRIPT` (planilha TSP), `CAMPANHAS_KEY` (header `X-CDV-Op`; sem ela campanhas → 503), `GG_HOSTS`, `GG_HOME`, `GG_EMERGENCIA`, `RASTREIO_FALLBACK`, `MELIUZ_MZSYNC`, `MELIUZ_MZSYNC_R`.

**Autenticação**
- CORS `*`; headers aceitos: `Content-Type, X-TSP-Token, X-CDV-Env, X-CDV-Op, X-CDV-Auth, X-CDV-Servico`; body até 20 MB.
- Membros: OTP por e-mail (`/membros/enviar-codigo` → `/membros/verificar-codigo`, TTL 10 min, em memória); `/membros/verificar?email=` checa `status==='ativo'` em `membros.json`. Onboarding/saída via webhook Hubla (`/webhook/hubla-membros`).
- Admin: `/admin/enviar-codigo` + `/admin/verificar-codigo` com `app: tsp|concierge`; allowlists `ADMIN_EMAILS` / `ADMIN_EMAILS_APP`; operadores TSP em `tsp/tenants.json` (token 7 dias); concierge recebe token de 12 h.
- `/concierge/*`: exige `X-CDV-Auth` (sessão HMAC, revalida allowlist) ou `X-CDV-Servico` (chave de serviço usada pelo `lembrete-voo.js`); `/concierge/checkin/*` aceita também `X-CDV-Robo` (robô de check-in da extensão, ver 4.4). Rotas públicas: `POST cadastro`, `POST ds160`, `GET portal`, `GET portal/tema`, `GET alertas`, `POST alerta/disparar`.
- Castanheiras via proxy: allowlist dentro de `castanheiras/dados.json` (hoje o app usa a própria API — ver 4.12).

**Hosts tratados por `req.hostname`**
- `ir.clubedoviajante.com.br/<slug>` → redirect com UTM de `links.json` (13 slugs de programas); `?o=` origem; `?u=` deep link só em domínio do slug; bots de preview recebem página de prévia; slug desconhecido → fallback. Slugs reservados: `ir, ir-stats, g, gg, ping, health, fetch, parceiros, bandeiras, links`.
- `GG_HOSTS` (padrão `ir.ticapromos.com.br, grupo.ticapromos.com.br, grupo.tudosobrepromos.com, ir.tudosobrepromos.com`):
  - `/<slug>` → distribuidor de grupos (= `/g/<slug>`, rodízio de vagas, teto `GG_LIMITE_PADRAO=1010`, `GG_TETO_WA=1024`).
  - `/<loja>/<cod5>-<grupo>` → link rastreado TSP (cache → baileys `/links-rastreio/:codigo` → shard `tsp/links_rastreio_<dia>.json`; prefixo `z` = link fixo).
  - **A ordem de `GG_HOSTS` importa** (o 1º é o exibido) e **não se remove host antigo** (derruba anúncio no ar).
- Classificação de clique (`classificarTrafego`): `preview`, `meta` (faixas IP AS32934), `robo`, `humano` — nada é bloqueado, só não conta. `GET /links/vigia`.
- Clique **nunca** toca GitHub/Baileys na hora: vai para buffer e flush periódico.

**Rotas por domínio (resumo)**
- Infra: `/ping`, `/health`, `/fetch`, `/fetch-oferta` (whitelist de domínios).
- Encurtador/links: `/ir/:slug`, `/ir-stats`, `/links/vigia`, `/links-stats`, `/l/:loja/:cod-:g`, flushes.
- Distribuidor: `/g/:slug`, `/gg/{cliques,links,saude,vagas,grupos-ativos}`, `POST /gg/{links,links/excluir,convite,sync,validar,flush}` (`tsp/grupos-links.json`; guarda anti-destruição impede memória vazia sobrescrever remoto).
- Cashback: `/inter/gift-cards`, `/meliuz/*`, `/topcashback/cashback`.
- Alertas/ofertas: `/alerta`, `/alertas/operador`, `/ofertas/{pendentes,aprovar,aprovar-e-enviar,rejeitar,rejeitar-todas,enviar,publicar,mensagem/:id}`.
- Passagens: `/passagens/{registrar,excluir,listar,comportamento,panorama}`.
- Membros e dados do membro: `/membros/*`, `/perfis/*`, `/milhas/*`, `/cartoes/*`, `/assinaturas/*`, `/compras/desejos{,/aviso}`.
- IA: `/ia/{extrair-reserva,reclamacao,roteiro-chat,roteiro-extrair}` (modelo `claude-sonnet-4-6`).
- Concierge: `/concierge/{reservas,viagens,demandas,clientes,clientes-perfil,ds160,cfg,modelos,msgs-enviadas,seats-alertas,seats-modelos}` (GET/POST), `cadastro`, `ds160/status`, `pendentes{,/aprovar}`, `portal{,/tema}`, `alerta` (POST/DELETE), `alertas`, `alerta/disparar`, `lembretes/checar`, `agendamento` (POST/DELETE), `agendamentos{,/checar}`, `arquivo{,/:reservaId,/:reservaId/:idx}`, `ia/{roteiro-dias,traduzir-ds160}`.
- Roteiros: `/roteiros/{publicar,meus,dados,doc-upload,doc-meta}`.
- Parceiros/lounges/cartões: `/parceiros*`, `/lounges/{buscar,sala,aeroportos}`, `/catalogo-cartoes*`, `/bandeiras`.
- TSP/afiliados: `/tsp/planilha?sheet=` (Apps Script lido **pelo proxy** — direto dá 404 com Chrome multi-conta), `/afiliados/{comissoes,descobertas,rastreio}`.
- Campanhas: `/campanhas{,/ativa,/status,/excluir,/contato,/midia,/midia/:arquivo}`.
- Castanheiras: `/castanheiras/{login,dados,acessos}`.

**Workers internos do proxy (`setInterval`)**
flush de cliques (10 min), `ggSincronizar` + validação de convites (4 min / 6 h), flush gg (2 min), cliques de convite e de links (5 min, `tsp/cliques_*_<dia>.json`), `checarLembretes` (10 min), `checarAgendamentos` do concierge (5 min, retenção 7 d, até 5 tentativas), `dispararLembreteVoo` (30 min → `workflow_dispatch` do `concierge/lembrete-voo.yml`).

**Painel do membro (`index.html`)**
- Abas: `inicio, comparador, radar, passagens, buscavoos, mapa, milhas, lounges, calculadoras, reclamacoes, roteiros, cartoes`. **Buscar Voos** (`tab-buscavoos`, desde 20/10/2026): o mesmo gerador de links de pesquisa (Azul, LATAM Pass, Smiles; GOL em dinheiro; opção Ambos) do `gestor-cdv` — bloco `bv*` espelhado em `gestor-cdv/index.html` e `concierge/index.html`, com CSS próprio escopado em `#tab-buscavoos`; só gera links, não consulta os sites.
- **Gestão de Milhas liberada para todo membro logado** (FIFO de custo, assinaturas recorrentes, transferências).
- `DEV_EMAILS` + `devAcesso()` restringem **só** a sub-aba Admin do Comparador de Cartões (`ct-sub-admin`, `ctGerarAnalise`, `ctExtrairFila`) e abas de dev.
- Sessão em `localStorage['cdv_auth']` (7 dias). `_BASE` fixo no proxy de produção. Chart.js 4.4.1, Montserrat, Phosphor.
- `PROGRAMS[].cashback:true` exclui o programa da disputa de "melhor opção".

**Workflows**
| Workflow | Gatilho | Faz |
|---|---|---|
| `coletar-historico.yml` | cron 3/3h (fallback; disparo real de hora em hora pelo `agenda-actions.js` do baileys) | `coletar.js`, `coletar-inter.js`; Méliuz/TopCashback só nas janelas; commit com `reconciliar-estado.js` (até 5 tentativas) |
| `radar-ofertas.yml` | 3/3h | `coletar-radar.js` (RSS → IA → `ofertas-pendentes.json`) |
| `resumo-diario.yml` | seg–sex (fallback; real 18h05 SP pelo baileys) | agenda resumo 20h SP em `cdv_ofertas`/`cdv_emissao` |
| `arquivar-passagens.yml` | diário 04:00 UTC | arquiva em shards semestrais (grava o shard **antes** de reduzir `passagens.json`) |
| `catalogo-meliuz.yml` | seg | `meliuz-lojas.json` |
| `coletar-cartoes.yml` | seg + dispatch com parâmetros | catálogo de cartões + `valida_catalogo.py --corrigir` |
| `guardas.yml` / `guardas-lib.yml` | push/PR | guardas (seção 0) |
Cron do GitHub está degradado (atrasa 2–4 h): disparo real vem do Railway; crons são fallback e os jobs são idempotentes.

**Catálogo de cartões (`cartoes-catalogo.json`)**
- Campo factual sem URL oficial é zerado (`valida_catalogo.py`, espelhado no `coletar-cartoes.js`). Procedência por campo.
- Normalização de `emissor`: Banco Bradesco S.A.→Bradesco; BTG Pactual S.A.→BTG Pactual; BRB/BRBCARD→BRB; Caixa Econômica Federal→CAIXA; variantes Itaú→Itaú; Sicoob→Sicoob; variantes Unicred/null→Unicred; Banco Inter S.A.→Banco Inter; Santander→Santander; XP→XP; Banestes→Banestes.

**Salas VIP (`PIPELINE.md`)**: fontes autoritativas DragonPass, Priority Pass, LoungeKey (Visa Airport Companion = DragonPass); LoungePair/LoungeReview só enriquecem; nome limpo sem data/status; nunca listar DragonPass via Google.

---

### 4.2 `baileys-server`

**Base**
- `package.json`: `"type":"module"` (**ESM — `require()` é inválido**), node ≥20, `start: node --require ./suppress-noise.cjs server.js`. `@whiskeysockets/baileys` **7.0.0-rc14 fixo**, `telegram` (GramJS), express, cors, multer, pino 8, qrcode, sharp (import dinâmico).
- `railway.json`: `numReplicas: 1`, `overlapSeconds: 0` (duas instâncias = loop 440), `drainingSeconds: 25`, volume `/app/sessao`, **sem healthcheck de propósito**.
- `server.js` (~21,9k linhas, 1,1 MB): monólito. Tem `RUNBOOK.md` (operação/incidente).

**Módulos**: `radar-amazon.js` (Creators API + estado compartilhado do radar: trilhas, destinos, cupons, templates, vitrine, listas, escala de números `turnosTsp/contaDoTurno/numerosGrupo/contaDoGrupo`), `radar-ml.js` (OAuth, token em `sessao/ml_token.json`), `radar-shopee.js` (GraphQL SHA256), `radar-magalu.js` (só converte link; preço do texto → `precoDeReferencia:true`), `radar-awin.js` + `awin-feed.js` + `awin-ofertas.js`, `monitor-precos.js`, `preco-de.js`, `categorizador.js`, `config-tsp.js`, `config-cdv.js` (`PAPEIS_CDV=['config','aprovar','disparar','avisos']`), `sync-github.js`, `feed-publico.js`, `links-rastreio.js`, `bot-tsp.js`, `bot-cdv-passagens.js`, `bot-cdv-ofertas.js`, `telegram-core.js`, `telegram-faxina.js`, `agenda-actions.js`, `insercao-ml-auto.js`, `matching-desejos.js`, `tenants.js`, `grupos-gestao-ui.js`, `suppress-noise.cjs` (**precisa ser .cjs**).

**`wa-envio/` (Go + whatsmeow)**
- Motor **só de transporte** para envio em grupo das contas secundárias (resolve "Aguardando mensagem" redistribuindo sender key). Serviço Railway separado: Root `wa-envio`, Watch Paths `/wa-envio/**`, volume `/data`.
- Env: `WA_ENVIO_TOKEN`, `PORT=8080`, `WA_LOG_NIVEL`, `QUARENTENA_H` (24 h após pareamento novo; 0 desliga), `LEITURA_URL`, `LEITURA_CONTAS`, `LOG_RETRY_GRUPOS`, `DATA_DIR`.
- No server.js: `WA_ENVIO_URL=http://wa-envio.railway.internal:8080`, `WA_ENVIO_TOKEN`, `WA_ENVIO_CONTAS` (CSV liga o motor por conta), `WA_ENVIO_GRUPOS`. O server.js só enfileira; timeout 115 s.
- Erro traz `fase`: `validacao|conexao|quarentena|preparo|upload|envio`. Antes do envio → cai no Baileys do mesmo número. **`fase: envio` (ambíguo) nunca é reenviado por outro número → outbox.**
- Leitura em sombra via `/interno/wa-leitura/{grupos,mensagens,participantes,comparacao}`.

**Contas WhatsApp (decisão de 17/09/2026)**
- `principal`: lê as passagens do CDV e as fontes do TSP (WhatsApp/Telegram), faz as funções base (DM, Hubla, campanhas, resolver JID) e é **reserva** quando outro número falha.
- `tico-02` e `tico-03`: **exclusivos para disparo em grupos** (via wa-envio). tico-02 não está nos grupos monitorados do CDV.
- Shield (remoção de golpistas) em modo PROTECT sai de tico-02/03, **nunca da principal** (`permitirPrincipal` desligado).
- `paulo`: conta do heartbeat. Contas de tenant: `t-<tenant>-<apelido>`. Credenciais em `sessao/contas/<id>/`.
- Quem dispara: `contaDoGrupo` → `contaDoTurno` → `principal`; se cair, `enviarPorContaSubstituta`. CDV: `contaEnvioCdv()`.
- 16/09/2026 a principal foi bloqueada após usar a aba Reentrada (adicionar ex-aluno em grupos) — tratar ações em massa de grupo com cautela.

**Grupos**
- `GRUPOS` (getters): `tsp_cupons`, `cdv_ofertas`, `cdv_emissao`, `cdv_executiva`, `operador`.
- `ehGrupoTsp(jid)` é **allowlist** (operador, cupons, `radarDestinos()`, destinos das trilhas) — na dúvida não marca. Controla marca d'água e links rastreados. `ehGrupoCdv()` bloqueia marca por redundância.
- Grupo do operador (`GRUPOS.operador`): **só alertas graves** (avisos de entrega suspeita e de lista concluída foram retirados).
- Toda emissão em **executiva** publicada no grupo Emissões CDV deve ser **replicada** no grupo "Emissões em executiva - CDV".

**Saída (camadas, não quebrar)**
1. `saidaSerializada()` — nunca dois `sendMessage` simultâneos; `_saidasEmVoo` adia reconexão (teto 2 min).
2. Portão de publicação global (`comPortaoDePublicacao`) — uma publicação por vez, intervalo aleatório 45–75 s; só `opcoes.semPortao` escapa.
3. `msEntreGrupos` entre destinos.
4. Outbox `sessao/outbox_falhas.json` (backoff 1–30 min, TTL 6 h, 12 tentativas).
5. Janela 8h–21h SP no worker da fila; listas passam pelo portão.

**Variáveis de ambiente principais**
- Núcleo: `PORT`, `ANTHROPIC_API_KEY`, `GITHUB_TOKEN`, `GITHUB_REPO_DADOS` (padrão no código ainda `davileles/cdv-tsp-dados` → funciona por redirect; ideal `davileles/dados`), `GITHUB_PASTA_DADOS` (`tsp`), `GITHUB_REPO_PUBLICO` (`davileles/tsp-site,davileles/tica-site`), `HUBLA_TOKEN`, `RESEND_API_KEY`, `ALERTA_EMAIL`, `CAMPANHAS_KEY`, `TSP_TENANT_SECRET`.
- Telegram: `TG_API_ID`, `TG_API_HASH`, `TG_GRUPO` (canais-fonte de cupom, ex. `@juaocupons`, `@fadadoscupons`), `TG_CANAIS_IGNORADOS`, `TG_FAXINA_DIARIA`, `TELEGRAM_BOT_{TOKEN,SECRET,ADMINS}`, `TELEGRAM_BOT_PASSAGENS_*`, `TELEGRAM_BOT_OFERTAS_*`, `OFERTAS_POLL_MIN`, `BOT_TSP_URL`.
- Flags (padrão): `AUTO_ENVIO_CUPOM` (sombra: off|sombra|on), `AUTO_ENVIO_OFERTA` (off), `AUTO_ENVIO_ALERTA` (on), `GATE_ASSIMETRICO`, `PISO_AUTO_ALERTA`; config do painel `autoEnvio.*` tem precedência.
- ML: `ML_SO_API=1` (nenhuma leitura de página pública do ML; só API oficial; sonda diária `ML_SONDA_PAGINA_H=24`), `ML_SOCIAL`, `CUPONS_ML_PAUSADO`, `CUPONS_ML_INSERCAO_AUTO` + `CUPONS_ML_AUTO_{INTERVALO_MIN,JANELA,TETO_DIA}`.
- Amazon `AMZ_*`, Awin `AWIN_*` (`AWIN_OFERTAS` off|fila|on), `MAGALU_PRECO_TTL_H`.
- `MARCA_DAGUA` (1; `@TICAPROMOS` em imagens só de grupos TSP — é path vetorial, trocar texto = gerar novo path), `RASTREIO_LINKS`, `RASTREIO_BASE` (`https://ir.ticapromos.com.br`), `MATCH_DESEJOS`, `AGENDA_ACTIONS`, `SURDEZ_EXIT`, `PUBLICACAO_SILENCIO_MIN`, `HEARTBEAT_*`, `RESUMO_MANHA_HM` (07:55), `RESUMO_DIARIO_HORA`, `OUTBOX_TTL_H`, `LISTA_JANELAS`, `MEMBROS_TETO`, `RODIZIO_VAGAS_MIN`, `TRAFEGO_*`, `FAXINA_*`, `ENVIADAS_MAX_MB`.
- Credenciais editáveis no painel (`config_tsp.json` → `aplicarCredenciais()` injeta em `process.env`, **prioridade sobre a env do Railway**): `AWIN_*`, `SHOPEE_*`, `ML_*`, `AMZ_*`, `MAGALU_LOJA`, `ANTHROPIC_API_KEY`, `TG_API_*`, `GITHUB_TOKEN`, `GITHUB_REPO_DADOS`. `estadoCredenciais` nunca devolve o valor.

**Rotas (252; 193 obrigatórias em `superficie.json`)** — tenant por token (`X-TSP-Token`/`?tsp_token=`); sem token = `tsp`; **token inválido = 401, nunca cai na raiz**.
- Saúde/sessão: `/`, `/status`, `/health`, `/painel`, `/painel-json`, `/qr`, `/pair`, `/sessao/diagnostico`, `POST /reconectar|reset-sessao|reset-sessao-completo|reset-sender-keys|renovar-identidade|curar-conflito`, `/manutencao/*`.
- Envio: `POST /enviar|enviar-imagem|enviar-arquivo|enviar-audio`.
- Contas: `/contas*`. Grupos: `/grupos*`, `/grupos/censo*`, `/grupos/membros/{eventos,hoje,ltv,permanencia,resumo,retencao,trafego}`, `/grupos-gestao/*`, `/gg/*`, `/monitor*`.
- Fila/aprovação: `/fila-envio*`, `/painel/*`, `/operacao/*`.
- Cupons: `/cupons/*`. Marketplace: `/mkt/*`, `/vitrine*`, `/listas*`, `/templates*`, `/tsp/*`, `/ml/*`, `/shopee/*`, `/magalu/*`, `/awin/*`.
- Monitor de preços: `/monitor-precos{,/config,/produtos,/curadoria,/dinheiro-na-mesa,/vereditos,/fila/:asin{,/publicar,/recusar},…}`.
- Reenvio/links: `/reenvio/candidatos`, `/links/repasse`, `/links-rastreio/*`, `/rastreio/*`.
- Shield: `/shield`, `/shield/config`, `/shield/grupo/:jid`, `/shield/falso-positivo/:id`.
- Alertas: `/alertas*`, `/alertas/travas` (trava só some quando a correção está no ar). Financeiro: `/financeiro/mensal`.
- CDV: `/cdv/*`, `/config-cdv*`, `/radar/*`, `/historico-seats*`, `/backfill-passagens`.
- Config/tenants/sync: `/config-tsp*`, `/tenants*`, `/sync*`, `/publico/{estado,publicar}`.
- Telegram: `/tg-auth*`, `/tg/*`, `/bots/diag`, webhooks `/bot-tsp/webhook/<SECRET>` etc.
- Hubla `POST /webhook/hubla`; campanhas `/campanha/*`; `/agendamentos*`; `/agenda-actions*`; `POST /api/claude` (proxy IA usado pelo gestor-cdv).

**Integrações**
- Proxy CDV fixo em `CDV_PROXY_URL` (server.js e `matching-desejos.js`): `/passagens/registrar`, `/ofertas/pendentes`, `/fetch-oferta`, `/gg/*`, `/links-stats`, `/afiliados/comissoes`, `/tsp/planilha?sheet=trafego`, `/campanhas/*`, `/compras/desejos*`.
- **Espelhos:** `PROGRAMAS_SLUG` e `IR_BASE` (`https://ir.clubedoviajante.com.br/`) devem ser iguais aos de `gestor-cdv/index.html`.
- `sync-github.js`: baixa no boot e faz push com debounce de 10 s para `dados/tsp/` (`cupons_base.json`, `vitrine.json`, `templates.json`, `listas.json`, `radar_config.json`, `config_tsp.json`, `config_cdv.json`, `awin_config.json`, `tenants.json`, `grupos_*`, `rastreio.json`, `categorias.json`…).
- `feed-publico.js`: publica `dados/feed.json` e `dados/cupons.json` em tica-site e tsp-site (debounce 10 min, varredura 30 min). Operação: `GET /publico/estado`, `POST /publico/publicar`.
- Disco `./sessao` (volume), sempre `escreverAtomico` (tmp + rename).

**Nunca faça (sessão WhatsApp)**
- **Nunca apagar `pre-key-*`, `creds.json`, `app-state-sync-*`** (Bad MAC permanente até novo QR). Só `session-*` e `sender-key-*` podem ser apagados — e `sender-key-<grupo>` anda junto com `sender-key-memory-<grupo>`.
- Erro 500 de stream nunca apaga sessão: só reconecta com backoff.
- Flush da sessão antes de qualquer `process.exit`.
- Nunca montar JID concatenando `@s.whatsapp.net` → usar `resolverJidWhatsApp`.
- `/reset-sessao-completo` só como último recurso. Nunca mudar `numReplicas`/`overlapSeconds`/healthcheck.
- Preservar os blocos de integração Telegram do server.js em qualquer edição.

---

### 4.3 `gestor-cdv` (Painel de Gestão CDV; ex-`gerador-cdv`)
- `index.html` (~6,1k linhas) é o painel inteiro. `index.js` é **servidor Express legado** não usado em produção, mas protegido pelo `superficie.json` (≥360 linhas, 11 rotas): se for remover, remover junto do marcador e com `limpeza` na mensagem.
- Abas: ✈️ **Oferta** (Link/Texto/Arquivo → IA monta mensagem), 🎟️ **Emissão** (`tab-milhas`; IA extrai JSON de emissões), 🔔 **Alertas** (fila do painel Baileys: aprovar/rejeitar/reformatar/reprocessar/mesclar/limpar), ✅ **Enviadas hoje**, 📡 **Aprovar Ofertas**, 📣 **Campanha** (blocos texto/imagem, público, ritmo, CSV, variáveis), 👥 **Reentrada**, 🔎 **Buscar voos** (desde 20/10/2026: origem/destino/datas/passageiros/cabine/pagamento → links de pesquisa de Azul Fidelidade, LATAM Pass e Smiles (em dinheiro, a Smiles dá lugar à GOL; pagamento **Ambos** mostra as duas listas, pontos e dinheiro); origem/destino com **autocomplete** por código ou cidade sobre o `iata.js` (cópia do `concierge/iata.js` no gestor; aeroportos de `BV_AERO_PRINCIPAIS` sobem na lista e `BV_APELIDOS` acrescenta nomes em português, ex. Confins, Lisboa, Londres; `BV_AERO_CIDADES` inclui os códigos de cidade SAO, RIO, BHZ, NYC, LON, PAR etc.; `BV_CIDADE_PT`/`BV_TRADUZ` põem a cidade em português (o resto do nome fica como na base) e `BV_AERO_EXTRAS` acrescenta aeroportos que faltam no `iata.js` (PRG, WAW, BUD, KEF, AUA, CUR, SJO, SXM, MLE…); o nome do aeroporto aparece dentro da caixa, ao lado do código; três letras que formam um código mostram só ele na lista); só no navegador, sem proxy; bloco `bv*` **espelhado em `concierge/index.html` e `painel-cdv/index.html`** — mudou um, muda os outros. Todos conferidos com links reais: Azul (`c[i].std=MM/DD/AAAA`, `cc=PTS|BRL`, passageiros `p[i].t=ADT|CHD|INF`), Smiles (datas em ms à meia-noite de Brasília, `cabin=ECONOMIC|BUSINESS`, `tripType` 1 ida e volta / 2 só ida) e GOL (`b2c.voegol.com.br/compra/busca-parceiros`, datas `DD-MM-AAAA`, `volta=` só em ida e volta). LATAM (`oferta-voos/`, datas `AAAA-MM-DD`, `inbound=null` em só ida, `trip=RT|OW`, `redemption=true|false`)), 🛡️ **Grupos** (carrega `SERVER/grupos-gestao/ui.js`), ⚙️ **Config** (contas, QR, admins, entrada em grupos, fila).
- Constantes: `CDV_PROXY` (proxy) e `SERVER` (baileys). IA via baileys `/api/claude`. Links via `IR_BASE` + `afiliarLink()/afiliarTexto()`.
- **Sem login** (organiza, não tranca). Só a aba Campanha exige chave de operador (`X-CDV-Op`, guardada em `sessionStorage['cdv_camp_key']`). `localStorage` só para `cdv_gerador_tema`.
- Regras dos prompts de IA: **nunca** citar a fonte/blog nem usar link do blog; "programa" = programa de fidelidade, não a companhia aérea.

**Regras de negócio CDV (alertas/emissões)**
- Alertas de passagem vêm de grupos WhatsApp monitorados → extração IA → fila pendente → aprovação.
- Auto-envio de emissão aprovada quando pontos ≤ média histórica ± tolerância.
- **Alaska Atmos é proibido de envio automático** — sempre aprovação manual.
- Comparador: abas de compras bonificadas e transferências bonificadas; parceiros Tier 1 recebem mensagens individuais; projeções de frequência/próximo aumento.
- **Lembrete "ACABA HOJE"** (baileys-server, `checarLembretesAcabaHoje`): toda oferta do radar de categoria `transferencia`, `clube` ou `compra` enviada a um grupo é reenviada automaticamente no último dia do prazo (09:00 SP; 2 h antes se a promo acaba cedo), com o **mesmo texto** e `⏰ ACABA HOJE!` no título. Vai direto pela `filaRadar` (não passa pelo proxy): **não registra no `historico-transferencias.json`**. Texto em `sessao/lembretes_radar.json`; prazo/categoria de `ofertas.json`. Inspeção: `GET /radar/lembretes` (`?checar=1`). Kill switch `LEMBRETE_ACABA_HOJE=off`; categorias em `LEMBRETE_ACABA_HOJE_CATS`.
- Coleta de passagens do seats.aero é feita por automação de navegador (API bloqueada para o Brasil) e entra por `/passagens/registrar`.

---

### 4.4 `concierge` (Concierge Estratégico)
- **Layout (desde 29/10/2026):** mesmo padrão do painel do membro e do gestor-cdv — cabeçalho fixo (`header.topo`: logo, botão de tema `#theme-toggle` com "Claro/Escuro") + menu lateral `#main-tabs` (`<nav>`, 228 px) com grupos Atendimento (Reservas, Nova reserva, Demandas) / Viagens (Viagens, Gerar roteiro) / Voos (Buscar voos, Alertas seats.aero) / Relacionamento (Clientes, DS-160, Mensagens) / Administração (Configurações); abaixo de 900 px vira gaveta (`toggleSidebar`, botão `#side-toggle` mostra a seção atual). `switchTab` e os ids `panel-*` não mudaram. Ícones Phosphor no sprite `#i-*` (de `@phosphor-icons/core`, regular) trocados pelo script do `<head>` **só** em menu, cabeçalho, botões e `.mode-tab`; textos de mensagem e modelos mantêm o emoji. Emoji novo de interface: acrescentar ao mapa `M` e o `<symbol>`; `[data-emoji]` força manter emoji.
- **Ícones** (desde 03/11/2026): o script do `<head>` troca emoji de interface pelo sprite Phosphor `#i-*` (mapa `M`) em **todo o painel**; ficam com emoji só os textos que vão para o WhatsApp (`<textarea>`, `<pre>`, prévia de modelo, mensagem pendente, prévia do roteiro, render do PDF — lista `FORA`; `[data-emoji]` acrescenta área). Em `<option>`, `placeholder` e `title` o emoji só é retirado (SVG não entra ali). Emoji novo de interface: acrescentar ao `M` e o `<symbol>`. Os POPs (`pop-*.html`) usam ícones estáticos com sprite próprio; exemplos de mensagem do WhatsApp neles ficam com emoji.
- Arquivos: `index.html` (~10,5k linhas, painel), `pdf-reserva.js` (PDF da reserva), `portal.html` (portal do cliente), `cadastro.html` (formulário público com ViaCEP), `ds160.html` (formulário público do visto americano), `iata.js`, `lembrete-voo.js`, `bom-dia.js` (lógica do bom dia, compartilhada entre o job e o painel), `tc.html` (página empacotada avulsa, sem ligação), `apresentacao/` (apresentação comercial do Travel Concierge para enviar a clientes: página única com imagens e fontes embutidas, gerada pelo gerador de apresentações cinéticas; nomes de clientes borrados nos prints; `capa.jpg` é a prévia do link). Deploy por `.github/workflows/pages.yml`.
- Dados em **`davileles/dados/concierge/`** (escritos pelo proxy e pelo `lembrete-voo.js`, migrados em 25/09/2026): `reservas.json`, `viagens.json`, `demandas.json`, `modelos.json`, `agendamentos.json`, `cfg.json`, `msgs-enviadas.json`, `debug-log.json`, `alertas-concierge.json`, `seats-alertas.json`, `seats-modelos.json`, `arquivos/RES-<ts>_<n>.json` (anexos base64), `clientes*.json`, `ds160.json`. O repo `concierge` só tem código.
- Aba **🔎 Buscar voos** (desde 20/10/2026): gerador de links de pesquisa Azul/LATAM Pass/Smiles (GOL em dinheiro; opção Ambos), com autocomplete de aeroporto, bloco `bv*` espelhado do `gestor-cdv/index.html` (detalhe na seção 4.3); mostra o nome do aeroporto pelo `iata.js`.
- **Demandas em kanban** (desde 09/11/2026): visão padrão da aba, 4 colunas sem rolagem lateral (2 abaixo de 1100 px, 1 abaixo de 560 px). Coluna derivada por `colunaKanbanDemanda`: 📥 Backlog = pendente sem prazo; 🔴 Pendente = pendente com prazo (prazo mais próximo primeiro); 🟡 Em andamento = em_andamento ou aguardando (etiqueta "Aguardando"); ✅ Concluída (15 mais recentes + "Ver mais"). Mover (`demKMover`, por arrastar ou pelo seletor do cartão no celular): Em andamento/Concluída mudam o status; Backlog pede confirmação e remove o prazo; Pendente sem prazo abre a demanda com o campo de prazo em foco. Agendada fica no Backlog (mesmo com prazo) com a pílula ⏳ até o disparo, que a torna Pendente; arrastá-la para Pendente, Em andamento ou Concluída pede confirmação e cancela o agendamento (`cancelarAgendaDemanda`). Filtro de status ganhou "Backlog". Botão ▦ Kanban / ☰ Lista (`setVisaoDemandas`, só em memória); ações vêm de `acoesDemandaHTML`.
- **Demanda de check-in automática** (desde 18/11/2026): cada alerta de check-in de voo que o `lembrete-voo.js` manda ao grupo de gestão também cria uma demanda avulsa em `demandas.json` (`gravarDemandasCheckin`): id `DEM-CHK-<IDA|VOLTA>-<RES-id>` (nunca duplica), tipo "🛫 Check-in de Voo", prioridade alta, prazo = dia da partida, `reservaId` da reserva, `auto: true`, `origem: 'checkin_voo'`, sem `viagemId` (senão o painel a descartaria de `demandas.json`). O `POST /concierge/demandas` do proxy (painel-cdv) preserva demandas `auto` que o painel aberto não conhece (`preservarDemandasAuto`), exceto as que o painel manda em `removidos` (excluídas na sessão, `_demandasAvulsasRemovidas`). Abrir a aba Demandas chama `syncDemandasAvulsas` para trazer as novas.
- **Check-in automático da Azul** (desde 21/11/2026): quem faz é a **extensão do Concierge** no Chrome do Davi, porque a Azul barra acesso vindo de servidor (403 "Access Denied" do Akamai já na primeira página; teste em `checkin/sonda-azul.js` + `.github/workflows/sonda-checkin-azul.yml`, que não imprime dado de cliente). (1) No alerta de check-in de voo da Azul (`ehAzul`: cia "Azul" ou voo `AD…`), o `lembrete-voo.js` põe o link `voeazul.com.br/br/pt/home/minhas-viagens?pnr=<PNR>&origin=<IATA>` (abre a reserva sem login), troca "Fazer o check-in" por "🤖 O robô vai tentar…" e grava um item em `dados/concierge/checkin-fila.json` (`gravarFilaCheckin`, id `CHK-<IDA|VOLTA>-<RES-id>`, com grupos do cliente e de gestão, conta de envio, mensagem do modelo "Voo · Check-in realizado (ida|volta)" já resolvida e dados do PDF; poda itens com partida há mais de 7 dias). (2) Proxy (`painel-cdv/index.js`): `GET /concierge/checkin/fila` (pendentes com partida a mais de 1 h) e `POST /concierge/checkin/resultado {id, ok, erro, cartoes, definitivo}` (feito → conclui a demanda `DEM-CHK-…` com `concluidaPeloRobo`, que `preservarDemandasAuto` não deixa o painel aberto reabrir; falha → `tentativas`+1, `status:'falhou'` na 3ª ou se `definitivo`). As duas aceitam a chave **`X-CDV-Robo`** (só o SHA-256 em `CONC_ROBO_HASH`; vale só em `/concierge/checkin/*`) ou a sessão do painel. (3) Extensão (`concierge/extensao/`, v1.4.0): `checkin-robo.js` (background, `chrome.alarms` de 10 em 10 min; de madrugada 23h–6h só voo com partida em até 8 h; 25 min entre tentativas) abre o link numa aba em segundo plano; `checkin-azul.js` (content script em voeazul.com.br, só age em aba aberta pelo robô) faz minhas-viagens → Fazer check-in do trecho → selecao-trechos → passageiros (Selecionar todos) → review (aborta se o total não for R$ 0,00) → contato (marca **sempre** a declaração dos termos — autorizado pelo Davi em 21/11/2026) → Finalizar → cartao-embarque, e lê o QR de cada cartão com `BarcodeDetector` (BCBP; nome, assento e sequência saem dele, seção e horários do embarque da tela; carrossel avançado até ler `pax` cartões). `cartao.html`/`cartao.js` monta o PDF com `PdfReserva.montarCartaoEmbarque` (uma página por passageiro, mesmo layout do comprovante; QR gerado por `vendor/qrcode.js`, html2pdf local em `vendor/`; cópia espelhada do `pdf-reserva.js` na pasta da extensão — **mudou um, copie no outro**). O robô manda pelo baileys (`/enviar` + `/enviar-arquivo`) o modelo e o PDF no grupo do cliente (sem grupo → gestão), avisa "✅ Check-in feito (automático)" no grupo de gestão e grava o resultado; quando desiste, avisa "⚠️ Check-in automático não deu certo — fazer manualmente" com o motivo e o link. Chave e liga/desliga em **`opcoes.html`** (Opções da extensão, com "Conferir agora" e o registro das rodadas). Depende do Mac ligado com o Chrome aberto; sem isso o alerta continua e o check-in vira manual pelo POP. **Iberia** (desde 30/11/2026, extensão v1.5.0): `ehIberia` (cia "Iberia" ou voo `IB…`) e `ciaRobo(t)` ('azul' | 'iberia' | '') decidem quem entra na fila; o item da Iberia vai com `cia:'iberia'`, `link` = `LINK_IBERIA` (`iberia.com/br/autocheckin-online.pt/`, a Iberia não abre reserva por link) e `sobrenomes` (`sobrenomesCheckin`: tudo depois do 1º nome de cada passageiro, depois os dois últimos, depois o último, sem acento — conferido no site real em 30/11/2026: "SANZ" recusado, "JUNIOR SANZ" aceito); o alerta mostra "Link Iberia" + "Sobrenome para o check-in". `extensao/checkin-iberia.js` (content script em www.iberia.com, só age em aba do robô com `cia:'iberia'`): login `#ANONYMOUS_LOGIN_INPUT_SURNAME`/`#ANONYMOUS_LOGIN_INPUT_PNR`/`#ANONYMOUS_LOGIN_BOTON` (modal de sobrenome errado → próximo da lista) → `#!/ibcoac` marca voo (`#check-ticket_N`) e passageiros (`#check_pas_N`) → `#IBCOAC_CHECKIN_BUTTON` → modal de mercadorias perigosas (`#danger-objs-conditions-objects` + `#cki-modal-dangerous-objects-continue-flow-btn`, declaração sempre aceita). Daí em diante (API/documento, assento, extras, cartão) as telas **ainda não foram vistas** e seguem regra genérica: campo obrigatório vazio, cobrança ou pagamento = para (definitivo); "Não, obrigado/Pular" recusa oferta; "Continuar/Confirmar/Finalizar" avança; cartão = lê QR/Aztec (`BarcodeDetector`, também em SVG) e monta o mesmo PDF. `checkin-robo.js` aceita `ROBO_CIAS = {azul, gol, iberia}` e põe o nome da cia nas mensagens. **GOL** (desde 30/11/2026, extensão v1.6.0): `ehGol` (cia "Gol" ou voo `G3…`) entra em `ciaRobo`; o item vai com `cia:'gol'` e `link` = `LINK_GOL` (`b2c.voegol.com.br/check-in/`, a GOL não abre reserva por link); o alerta mostra "Link GOL" + "Origem para o check-in". `extensao/checkin-gol.js` (content script em b2c.voegol.com.br, só age em aba do robô com `cia:'gol'`): `input#input-locator` + `input#input-departure` (digitar **letra por letra**, senão a lista não abre; item `li.m-list-cta__item` terminando em "- <IATA>") → `button#input-submit` (o id se repete no `<gol-button>` que embrulha o botão) → espera a busca (10–20 s) → `/check-in/proximas-viagens`: trecho em `.bar-info-flight` com origem e destino, botão "Fazer check-in" ou "Acessar cartão de embarque" (botões têm `aria-disabled="false"`: só `"true"` conta como desabilitado — mesmo ajuste no `checkin-iberia.js`) → `/check-in/cartao-de-embarque`: uma aba por passageiro (`li.m-carousel-content__item[role=tab]`), QR BCBP em `.qrcode img`; assento, Grupo e Início/Fim do embarque da tela. Conferido no site real em 30/11/2026 com a reserva FBUZUD (check-in já feito: busca → cartões, 4 QR lidos). Telas entre "Fazer check-in" e o cartão **ainda não vistas**: regra genérica (termos marcados, oferta recusada, campo obrigatório vazio/cobrança/pagamento = para). LATAM ainda não.
- **Reserva vinculada conclui a demanda** (desde 18/11/2026): `concluirDemandaPorReserva` (status concluída, `reservaId`, cancela agendamento, espelha na atividade) roda ao salvar Nova Reserva com demanda escolhida — e agora grava de fato (`salvarDemandasAvulsas` na avulsa; antes só mudava em memória e voltava aberta ao recarregar) — e `concluirDemandaDaAtividade` conclui a demanda espelhada quando a atividade da viagem recebe reserva (Nova Reserva com atividade existente ou "Vincular reserva").
- Abas: Reservas, Nova Reserva (anexos → `/ia/extrair-reserva` por tipo: voo/hotel/carro/passeio/seguro; HTML vai como texto, PDF/imagem como documento; `normalizarAnoDatas()` completa ano), Demandas, Viagens, Clientes (inclui pendentes de aprovação), Mensagens (modelos + envio em massa `_massa*`), Gerar Roteiro, ✈️ Seats.aero, Config.
- **Sonda de busca pelo servidor** (desde 20/10/2026): cartão "🧪 Sonda" na aba Buscar voos (bloco `bvs*`, fora do espelho `bv*`) chama `GET /voos/sonda` do proxy (`painel-cdv/busca-voos.js`) e mostra como Azul, LATAM, Smiles e GOL respondem a uma busca fixa CNF→GRU feita a partir do Railway: código HTTP, tempo, sinais de proteção do site e início da resposta. Logo abaixo, cartão "💲 Preços ao vivo" (bloco `bvp*`, igual no gestor e no concierge, desde 20/10/2026): chama `GET /voos/precos` do proxy (ZenRows) com o formulário e mostra a tabela programa/voo/horários/escalas/pontos/taxas/dinheiro; o gestor manda `X-CDV-Op` (wrapper de `fetch`), o concierge `X-CDV-Auth`. Visão geral e próximos passos da busca de voos em `painel-cdv/BUSCA-VOOS.md`.
- **Autenticação:** OTP por e-mail (`/admin/*-codigo` com `app:'concierge'`) → token no cookie `cdv_conc_sess` (12 h). Wrapper global de `fetch` injeta `X-CDV-Auth` em `/concierge/*`; 401 → apaga cookie e recarrega.
- **Zero localStorage/sessionStorage** para estado. Único resto: `localStorage['concierge_cfg']` como migração/fallback legado — não expandir.
- Aba Clientes → Gestão do cliente: o grupo WhatsApp é escolhido num seletor alimentado por `GET <baileys>/grupos`, filtrado a nomes que começam com "Consultoria" ou "Travel Concierge" (sem acento/caixa), ordem alfabética; opção "Informar ID manualmente" como fallback. Salva o ID `@g.us` em `clientes[].grupo`.
- Config (`/concierge/cfg` → `cfg.json`): dois grupos escolhidos em seletor (lista de `GET <baileys>/grupos`, valor em input hidden) — `grupoAlertas` = **grupo de gestão** (check-in de voo do `lembrete-voo.js`, lembretes com data, avisos de demanda) e `grupoOportunidades` = **Alertas Concierge** (alertas de oportunidade; vazio = cai no de gestão) —, URL do Baileys, conta de envio, tema, `valoresPontos`. `saveCfg` com debounce de 700 ms (POSTs concorrentes brigavam pelo SHA).
- **Pontos + Dinheiro** (voo, desde 11/11/2026): tipo de emissão `pontos_dinheiro` na Nova Reserva — usa os campos de milhas (programa, `milhasTotal`, `pax`, tarifa pagante, `tarifaBase`) mais `valorParteDinheiro` (R$ total de todos os passageiros, sem taxas cobradas à parte). Economia = tarifa pagante − (pontos × valor do milheiro) − parte em dinheiro (`calcularEconomia` no painel e no `lembrete-voo.js`); `{{valor_pago}}` sai "90.000 milhas Smiles + R$ 1.250,00"; variável `{{parte_dinheiro}}`; PDF mostra a parte em dinheiro. Modelos "Voo · Emissão (ida em PONTOS + DINHEIRO)" e "(ida e volta em PONTOS + DINHEIRO)" em `modelos.json`. A leitura automática (`/ia/extrair-reserva` do proxy) devolve `tipoEmissao` (`milhas` | `pontos_dinheiro` | vazio; taxas de embarque nunca contam como dinheiro) e `valorParteDinheiro`; sem milhas o tipo some, sem a parte em R$ vira `milhas`.
- **Pontos + Dinheiro em hotel, locação e seguro** (desde 15/11/2026): mesmo tipo `pontos_dinheiro` no seletor de emissão de cada um, com o campo "Parte em Dinheiro" (`f-<hotel|loc|seguro>-valor-parte-dinheiro` → `valorParteDinheiro`). Economia = tarifa pagante − (pontos × milheiro) − parte em dinheiro (`calcularEconomia` no painel e no `lembrete-voo.js`). Nos modelos, `{{hotel_milhas}} pontos` (e `loc_`/`seguro_`) sai "48.000 pontos + R$ 142,72"; `{{parte_dinheiro}}` vale para todos os tipos; o PDF mostra a parte em dinheiro. Valor padrão da **ALL Accor: R$ 80/mil** (era 90).
- **Pacote (aéreo + hospedagem)** (desde 29/11/2026): tipo `pacote` na Nova Reserva — mostra os campos do voo e do hotel (sem o tipo de emissão próprio de cada um) e o bloco "📦 Dados do Pacote": operadora (`pacoteOperadora`), localizador do pacote (`pacoteLocalizador`), viajantes (`pax`), pagamento (`tipoEmissao` dinheiro | milhas | pontos_dinheiro → `valorPacote` / `programa` + `milhasTotal` / `valorParteDinheiro`) e o comparativo com os valores comuns, fora do pacote, de `valorAereoAvulso` e `valorHotelAvulso`. Mesmos campos do voo (lembretes, check-in, robô da Azul) e do hotel, mas o destino do hotel fica em **`hotelDestino`** (`destino` é o do voo). Economia = (aéreo avulso + hotel avulso) − custo pago (`calcularEconomiaPacote` no painel e no `lembrete-voo.js`, modo `pacote`). Variáveis `{{pacote_operadora}}`, `{{pacote_localizador}}`, `{{pacote_valor_pago}}`, `{{pacote_valor_aereo}}`, `{{pacote_valor_hotel}}`, `{{pacote_valor_avulso}}`, `{{hotel_destino}}`, `{{noites}}` (calculada se vazia); `{{valor_pago}}` também vale. No `lembrete-voo.js` o pacote entra nos gatilhos `voo_*`, `checkin` (hotel), primeiro voo da viagem e alerta de check-in. Roteiro trata o pacote como voo + hotel (`expandirPacotes`). Modelo "Pacote · Confirmação (aéreo + hospedagem)" (`MOD-PACOTE-CONFIRMACAO`) é semeado pelo painel em `modelos.json` quando não existe nenhum modelo começando com "Pacote" (`semearModelos`, só com a lista carregada e não vazia). PDF do pacote (`montarPacote` no `pdf-reserva.js`): capa com o localizador do pacote, voos, hotel (quarto, regime, horários, endereço), viajantes, pagamento com o comparativo (passagem e hospedagem avulsas, "Comprando separado", "Pago no pacote") e economia; o painel de ajustes junta os campos do voo e do hotel. Anexos do pacote no roteiro vão para o cartão próprio "📦 Pacote (aéreo + hospedagem)" (`painel-cdv/roteiro-anexos.js`).
- Variáveis de modelo (`rv()`): `{{nome}}`, `{{primeiro_nome}}`, `{{pnr}}`, `{{link_roteiro}}` (`https://roteiros.clubedoviajante.com.br/<slugRoteiro>/`), `{{nome_viagem}}`, `{{economia}}`, `{{valor_pago}}` (voo: milhas + programa, ou R$ em balcão/dinheiro; em balcão o trecho `{{milhas_total}} milhas {{programa}}` dos modelos também vira o R$ desembolsado), voo (`{{cia}}`, `{{origem}}`, `{{destino}}`, `{{data_ida}}`, `{{hora_partida}}`, `{{nvoo_ida}}`…), prefixos `seguro_*`, `trem_*`, `ferry_*`, `passeio_*`, `loc_*`, `hotel_*`, `status_*`, `disp_*`, `acumulo_*`.
- Modelo: `{id, nome, texto, modo: manual|programado, gatilho, antecedencia:{valor,unidade}, horaRef}`. Agendamentos → `agendamentos.json`, worker do proxy a cada 5 min.
- **`lembrete-voo.yml`**: de hora em hora + dispatch pelo proxy; Node 20, 3 tentativas. Secrets `CDV_CONCIERGE_TOKEN` (→ `CDV_GITHUB_TOKEN`) e `CDV_SERVICO_CONCIERGE` (→ `X-CDV-Servico`). Gatilhos: `voo_ida_dt`, `voo_ida_d`, `voo_volta_dt`, `voo_volta_d`, `checkin`, `seguro_inicio`, `seguro_fim`, `viagem`, `primeiro_voo_viagem`. Alerta interno de check-in 26 h antes de cada trecho. Fuso pelo aeroporto de partida (`IATA_TZ`).
- **Bom dia do roteiro** (desde 15/10/2026): viagem com `bomDia: true` (liga/desliga no Gerar Roteiro) recebe, em cada dia de `roteiroDias`, às **08:00 no fuso da cidade onde o cliente acorda** (janela 08:00–11:59; na prática 8h00–8h30, pelo dispatch de 30 min do proxy), a previsão do tempo (máx/mín, chuva, condição) e a programação do dia, com o link do roteiro. Lógica toda em **`bom-dia.js`** (UMD: `require` no job, `<script src>` no painel → `window.BomDia`) — a prévia do painel é o texto exato do envio; mudou a mensagem, muda só ali.
  - Cidade do dia: `roteiroDias[i].cidade` (manual, `cidadeManual: true`, aceita "Lisboa → Milão") → `roteiroDias[i].cidadeAuto` (deduzida do hotel/voo no roteiro do gerador) → título do dia ("A → B": acorda em A, previsão de A e B; prefixos "Chegada a" etc. ignorados) → última cidade do dia anterior. Cidade → lat/lng/fuso pelo **Open-Meteo Geocoding** (maior população entre homônimos; "Lago de Como" → "Como", "Tirano e St. Moritz" → "Tirano"); previsão pelo **Open-Meteo Forecast** (sem chave, ~16 dias à frente; sem previsão a mensagem sai sem a linha). Cidade não encontrada → fuso do dia vizinho.
  - Grupo: `viagens[].grupo` (seletor "Grupo do WhatsApp da viagem" no form da viagem) vale para a viagem toda; vazio → grupo de cada cliente de `viagem.clientes`, sem repetir grupo.
  - Ledger `BOMDIA|<viagemId>|<data>` em `msgs-enviadas.json`. Erro no bloco nunca derruba os outros lembretes (`debug-log.json`, `bloco: 'bom_dia'`).
  - `viagem.clientes` é string `"A, B"`: os gatilhos `primeiro_voo_viagem` e `viagem` agora separam os nomes (antes viravam um nome só e ninguém recebia), usam `viagem.grupo` quando houver e não repetem grupo. O gatilho `viagem` lia `dataInicio`; o campo real é `inicio` (aceita os dois).
- **Seletores de viagem** (desde 19/10/2026): Nova Reserva (`f-viagem-assoc`), Demanda (`df-viagem-assoc`) e Gerar Roteiro (`rg-cliente` → `rg-viagem`) pedem o **cliente primeiro** e listam só as viagens dele (`mesmoCliente`); sem cliente o select fica travado. Viagem concluída (`viagemPassada`: última data < hoje) não aparece; a já vinculada aparece marcada "concluída". Lógica única em `viagensParaSelect` / `preencherSelectViagem`; a demanda refiltra ao mudar os clientes (`popularViagemDemanda` em `demandaClienteChange`). No Gerar Roteiro, cliente com uma só viagem em aberto já vem selecionada; viagens sem cliente ficam em "(viagens sem cliente)".
- **Roteiro feito no gerador de roteiros** (desde 19/10/2026): bloco "🔗 Roteiro feito no gerador de roteiros" na aba Gerar Roteiro. Cola-se o link (`roteiros.clubedoviajante.com.br/<pasta>/`, aceita subpasta tipo `roteiros/madrid-paris-2026`) → o painel lê `<pasta>/index.html` (raw do GitHub, depois o Pages), recorta o literal de `ROTEIRO_DATA` e faz `JSON.parse` (nunca executa a página) → grava na viagem `slugRoteiro`, `urlRoteiro`, `roteiroDias` e `roteiroExterno: {url, titulo, importadoEm}`. Datas viram AAAA-MM-DD (aceita ISO, "14/07" e "14 de julho"; sem data = início da viagem + índice). Cidade do dia inferida por `rgCidadePorRoteiro` (hotel da noite anterior + check-in do dia, senão origem do 1º voo) porque os títulos do gerador são criativos; vai para `cidadeAuto` e é recalculada a cada reimportação e a cada releitura do job (desde 29/11/2026 — antes ia para `cidade` e ficava presa: roteiro Madrid-Paris-Londres mandou previsão de Paris em Londres). Reimportar mantém só as cidades digitadas no painel (`cidadeManual: true`); cidade gravada antes dessa data sem a marca é descartada e recalculada. Com `roteiroExterno`, o "Publicar" do concierge pede confirmação antes de substituir a página (publicar na mesma pasta apaga a marca). Botões Reimportar e Desvincular.
- **PDF da reserva** (desde 29/10/2026): comprovante em PDF de qualquer reserva (voo, hotel, transfer/trem/ônibus/ferry, locação, passeio, seguro) com a identidade do Travel Concierge (capa escura, dourado, Instrument Serif + Manrope, A4). Layout em **`pdf-reserva.js`** (`window.PdfReserva`: `opcoesPadrao`, `montarHTML`, `gerarPDF`) — toda seção é opcional e só aparece com dado; nunca leva CPF, documento nem cartão de pagamento. Botão 🧾 na linha da reserva abre o painel de ajustes (`abrirPdfReserva`) com prévia ao vivo: nomes dos passageiros/hóspedes, bilhetes, tarifa, taxas, assentos, bagagem (liga/desliga; "Não incluída" sai apagada), quarto/regime/horários/endereço do hotel, regras ou política de cancelamento (uma por linha, "Título: texto"), recado ao cliente e chaves para esconder Pagamento, Economia e Dicas. Baixar PDF ou Enviar ao grupo (`/enviar-arquivo` do baileys, legenda editável). Os ajustes ficam em **`reserva.pdf`** (relê `reservas.json` antes de gravar; `enviadoEm` marca o envio) e voltam preenchidos; edição da reserva preserva `pdf`. Na Nova Reserva, chave "🧾 Enviar também o PDF da reserva" manda o PDF logo depois da mensagem (`enviarPdfReservaAuto`). O `/ia/extrair-reserva` também lê assento por trecho, bilhetes, tarifa, taxas, bagagem, regras da tarifa, endereço/horários do hotel e política de cancelamento (`pdfrDoExtraido` → `window._pdfExtraido` → `reserva.pdf` ao salvar; só o que está escrito no documento). PDF gerado no navegador pelo html2pdf.js (cdnjs, carregado na primeira vez) — é imagem em JPEG, não texto selecionável. Dica de cada tipo e nome curto de aeroporto (`AERO_CURTO`) ficam no módulo; o `valor` do voo é a tarifa pagante do cálculo de economia, **não** taxa — taxa só aparece se informada.
- **Botões de salvar da Nova Reserva** (desde 16/11/2026): o botão de baixo (`btn-salvar-reserva`) chama-se "💾 Salvar sem enviar" e só grava; com texto na seção de mensagem (`nf-msg-section`), `salvarReserva()` sem callback pede confirmação antes de salvar sem enviar. Quem envia é o verde "💾 Salvar Reserva e Enviar" (`enviarMsgCtx('nf')`). Diagnóstico de "cliquei e não enviou": envio real sempre deixa `OPTIONS` + `POST /enviar` nos logs HTTP do baileys-server; sem isso, o envio nem foi acionado.
- **Validade do contrato** (desde 17/11/2026): o Travel Concierge é pago fora da Hubla (link, Pix, transferência), então cada cliente tem `clientes[].contratos = [{id:'CT-<ts>', inicio, fim, pagoEm, forma, obs, registradoEm}]` (AAAA-MM-DD; fim vale até o fim do dia SP; vigente = período de maior `fim`). Aba Clientes → seção "📄 Validade do contrato" (`_blocoContrato`): mostra vigente/vencido e o histórico, e "Registrar contrato/renovação" (início sugerido = fim do período atual, fim = +12 meses, forma de pagamento, observação; contrato vigente marca o cliente como ativo); a coluna Status mostra "até dd/mm/aa". Sem novo formulário: o cadastro não muda. Cliente sem contrato e com grupo vinculado: o início sugerido é a **data de criação do grupo** (`criadoEm` de `GET <baileys>/grupos`, linha "Grupo do WhatsApp criado em…"; `_criacaoGrupoCliente`, `_atualizarCriacaoGrupoContratos`), fim +12 meses — confere-se antes de registrar. O proxy guarda o campo (`contratosNormalizados` em `clienteNormalizado`) e usa os períodos no **Google Contatos** (`google-contatos.js`: registro `fonte:'concierge'`, sigla TRC, fim do período mais recente — vence a assinatura TRC antiga da Hubla) e em `painelSemAssinatura` (contrato vigente conta como assinatura do painel: não entra na retirada). Remoção dos grupos não muda: cliente do concierge ativo segue como `concierge` (nunca sai). **Contratos não se perdem por aba antiga** (desde 17/11/2026): `POST /concierge/clientes` do proxy junta os períodos que já estão no arquivo com os recebidos (`mesclarContratosConcierge`); só some o período listado em `removerContratos` (o ✕ do painel manda). Depois de salvar, `salvarClientesRemoto` relê os contratos do servidor (`_recarregarContratos`). Os outros campos do cliente seguem "a última gravação vence". Formulário: "Pagamento em" acompanha o início e a forma vem "Link de cartão".
- **O painel NUNCA escreve `msgs-enviadas.json`** (só o job; chaves `"MOD-x|RES-y"`).
- DS-160: `ds160.html` → `POST /concierge/ds160`; painel acompanha `/concierge/ds160/status`. **Preenchimento único** (desde 16/11/2026): tudo que o DS-160 pede quando a resposta é "Sim" já é perguntado no formulário (voos e cidades de chegada/saída com passagem comprada, ano e explicação de visto perdido/cancelado, telefone e endereço do contato nos EUA, hospedagem com nome e telefone obrigatórios); listas com `req:1` exigem pelo menos um item (visitas, acompanhantes, parentes, empregos, escolas, redes — com a opção "Não uso redes sociais" → NONE no `mapa.js`); itens de emprego/escola/militar com todos os campos que o site exige. **Aba própria 🇺🇸 DS-160** (`panel-ds160`, grupo Relacionamento, desde 16/11/2026; antes ficava dentro de Clientes): busca por nome/e-mail/telefone/consulado (`ds160-search`), filtros Em aberto (padrão: novos + aguardando) / Novos / Aguardando a pessoa / Preenchidos / Todos com contagem (`ds160Filtro`, `setFiltroDs160`), botões Atualizar e Copiar link; contador de novos no menu (`ds160-tab-badge`). Lista e ações continuam em `renderDs160`.
- **DS-160 de familiar** (desde 16/11/2026): botão "👥 Familiar" em cada formulário da aba Clientes → escolhe o acompanhante (ou o parentesco + nome) → `montarDadosFamiliar` (no `index.html`) monta as respostas comuns (viagem, hotel, contato nos EUA, consulado; endereço só para cônjuge/filho; quem paga ajustado; acompanhantes sem a própria pessoa e com a pessoa-base, parentescos convertidos; cônjuge ↔ base, pais do filho = base + cônjuge, mãe/pai da base com o outro como cônjuge; nome/nascimento quando conhecidos) → `POST /concierge/ds160/familiar` (proxy) grava um registro `status:'rascunho'` com `token` (hex 32) em `ds160.json` e devolve `ds160.html?r=<token>`. O formulário lê `GET /concierge/ds160/rascunho?t=` (pública; 60 dias), preenche tudo editável e mostra a faixa "Formulário de X"; ao enviar, `POST /concierge/ds160` com `rascunho` troca o rascunho pelo registro definitivo (mesmo `id`, campo `familiar`). Rascunhos aparecem na lista como "aguardando" com "Copiar link". **Salvar e continuar depois** (desde 17/11/2026): botão no `ds160.html` (a partir da etapa 1) → `POST /concierge/ds160/rascunho {token?, etapa, dados, consentimento}` (pública, 60 gravações/h por IP) cria ou atualiza um registro `status:'rascunho'`, `origem:'pessoa'` com token em `ds160.json` e devolve `ds160.html?r=<token>` (mostrado na tela, com Copiar link, e mandado por e-mail pelo Resend quando há e-mail preenchido). Depois da 1ª gravação, cada etapa concluída grava sozinha e a URL ganha o `?r=`. `GET /concierge/ds160/rascunho` devolve também `proprio`, `etapa` e `salvoEm` (o formulário volta à etapa salva); o link vale 60 dias desde a última gravação. No envio final o rascunho vira o registro definitivo (`rascunhoDesde`; `familiar` só nos rascunhos criados pela equipe). Nada fica no navegador. No painel aparece como "preenchimento em andamento".
- IA do "Gerar Roteiro": `rgChamarIA` → `POST /concierge/ia/roteiro-dias` (proxy, chave no servidor). Nunca chamar `api.anthropic.com` do navegador.
- Portal do cliente (`portal.html`, refeito em 03/12/2026): identidade do Travel Concierge (capa escura `#12151f`, conteúdo em creme, dourado, Instrument Serif + Manrope; coluna única, tema claro/escuro pelo aparelho ou pelo botão, cookie `cdv_portal_tema`; ícones em traço, sem emoji). Mostra a **economia total** na capa, a seção "De onde veio a economia" (por estratégia, por tipo de reserva, pontos e milhas usados), as **viagens** (próximas primeiro; cada uma com a economia da viagem, o botão do roteiro e as reservas com detalhes, localizador copiável, forma de pagamento e economia; atividades sem reserva ficam em "Outras etapas") e "Outras reservas" (as que não estão ligadas a nenhuma viagem). Tudo vem pronto de `GET /concierge/portal`, montado por **`painel-cdv/portal-concierge.js`** (`montarPortal`): só os campos de exibição da reserva (`CAMPOS_CLIENTE`; nunca `obs`, `grupo`, `pdf`, anexos, cartão do seguro), `pagamento` (texto), `estrategia`, `economia` (a congelada em `economiaGerada`; reserva antiga sem ela é calculada com a mesma regra de `calcularEconomia` do painel e do `lembrete-voo.js` — **mudou um, mude os três**) e `resumo`. O cliente **não** recebe o valor do milheiro nem a tarifa de referência (decisão do Davi). Dono da viagem/reserva: o nome escrito nela precisa ser o começo do nome do cadastro (ou o contrário); se o mesmo nome servir para clientes de e-mails diferentes, só vale nome idêntico (antes bastava o primeiro nome igual). Reserva ligada a uma viagem do cliente aparece mesmo estando no nome de outra pessoa (cônjuge). **Visão da equipe** (desde 03/12/2026): botão "Ver portal do cliente" na aba Clientes do painel abre `portal.html#ver=<id do cliente>`, que lê `GET /concierge/portal/cliente?id=` com a sessão do painel (`X-CDV-Auth`, cookie `cdv_conc_sess`; rota fora de `CONC_ROTAS_PUBLICAS`) e mostra o mesmo conteúdo que o cliente vê, com a faixa "Visão da equipe"; só leitura, não usa nem altera a sessão de cliente do navegador. Login por **código no e-mail**: `POST /concierge/portal/enviar-codigo` → `POST /concierge/portal/verificar-codigo` (10 min, 5 tentativas) → token de portal (7 dias, cookie `cdv_portal_sess`, chave HMAC própria) → `GET /concierge/portal` com header `X-CDV-Portal` (o e-mail sai do token, nunca da query).
- Modelo do serviço (contexto): contrato de 12 meses (contratante, cônjuge e filhos), pagamento único por link, assinatura via ZapSign, atendimento dias úteis 8h–18h; após assinar, cliente preenche cadastro (dados, beneficiários, logins de fidelidade); aprovações de emissão acontecem na conversa.
- **Extensão Chrome DS-160** (`concierge/extensao/`, MV3, instalada por "Carregar sem compactação"): painel lateral com o mesmo login OTP (`app:'concierge'`, token em `chrome.storage.local`) → lista `GET /concierge/ds160` → `mapa.js` converte `registro.dados` em itens do DS-160 (ids `ctl00_SiteContentPlaceHolder_FormView1_<sufixo>`, datas em dia/mês/ano, selects casados por value ou texto, "~" = contém) → `content.js` (só em `ceac.state.gov`) preenche campo a campo ou a página inteira, destacando em amarelo; para no campo que dispara `__doPostBack`, espera a página recarregar e continua. Modo manual: clicar no campo do site e em ↘. Textos livres traduzidos por `POST /concierge/ia/traduzir-ds160`. "Marcar como preenchido" usa `/concierge/ds160/status`. Nada de dado de cliente persiste no navegador (só marcações de preenchido e traduções da sessão). **Mudou campo no `ds160.html`? Ajuste o `mapa.js`.** Ids de parentes nos EUA e de ex-cônjuge/viúvo são estimados — se o site não achar, o item cai no modo manual. **Modo automático** (desde 16/11/2026, `preencherTudo`/`passoAuto` no `painel.js`): preenche a página, clica sozinho em "Add Another" (`adicionarLinha` no `content.js`: link `InsertButton` da lista, até 2 tentativas por linha) e em "Next" (`ctl00_SiteContentPlaceHolder_UpdateButton3`), página por página, até a revisão/foto; pausa com o motivo quando o site mostra erro de validação, quando sobra item da seção sem preencher (alerta, sem campo, campo não achado) ou quando a página não tem resposta — "Continuar" dá como resolvido e segue. Guarda o Application ID lido da página em `chrome.storage.local` (`appid:<id>`). O `mapa.js` separa endereço americano (`enderecoEUA`: nome do hotel, rua em 2 linhas, cidade, estado, ZIP) para hospedagem e contato nos EUA, usa o hotel como contato quando não há (`hotelNome`, `hotelTel` do formulário), quebra endereços em linhas de 40 caracteres (`linhas40`) e preenche Primary Occupation pela pergunta "Área de atuação" (`area`, mapa `AREAS`). **Inventário de campos** (desde 16/11/2026): o `content.js` anota sozinho, a cada carga/mudança da página, id/tipo/rótulo/opções de cada campo (sem valores) em `chrome.storage.local['inventario']`; o botão "⬇ Baixar campos do site" gera `ds160-campos.json`. Conferido com o site real em 16/11/2026 nas 18 páginas (campos visíveis de quem responde "No"): hospedagem é `tbxStreetAddress1/2`, acompanhantes `dlTravelCompanions_ctlNN_{tbxSurname,tbxGivenName,ddlTCRelationship}`, cônjuge não tem estado de nascimento, Taliban e 5 perguntas antigas de segurança não existem mais (rádios de segurança têm `opc:true`: se faltar, não trava). Campos que só aparecem com "Yes" (outra nacionalidade, viagens/vistos anteriores, parentes nos EUA, ex-cônjuge, empregos anteriores, militar, organizações, telefones/e-mails extras, viagem com passagem comprada) seguem estimados. Cada seção do `mapa.js` só vale na sua página (`NO_DA_SECAO` × `node=` da URL, no `painel.js`): `ddlDOBDay/ddlDOBMonth/tbxDOBYear` existem na Personal 1 **e** na Spouse.
- **Alertas de oportunidade / lembretes** (seção 🔔 nos modais de demanda e de atividade → `POST /concierge/alerta`, `dados/concierge/alertas-concierge.json`, enviados ao grupo `cfg.grupoAlertas` — "Alertas Concierge"): tipos `compra_bonificada` (Comparemania, avaliado pelo `coletar.js`), `transferencia` (avaliado em `/ofertas/aprovar`), `palavra_chave` (desde 05/10/2026: vírgula separa alternativas e, dentro de cada uma, todas as palavras precisam aparecer em qualquer ordem — no título/resumo/loja/cupom/regras de oferta aprovada **ou** publicada pela aba Oferta do gestor — ex. cupom Azul Viagens, Localiza, Rent Cars) e `lembrete` (data/hora). Opcional nos de oportunidade: `prazoLimite` — se nada bater até 09:00 desse dia, `checarLembretes` (10 min) manda "⏳ Prazo da demanda chegou". Todo alerta é consumido no disparo; ao criar, já confere ofertas vigentes e dispara na hora se houver. **Uma demanda/atividade pode ter vários alertas** (desde 06/10/2026 — ex.: carro por compra bonificada Localiza **e** por cupom Azul Viagens): a seção lista os ativos com ✕ e um form para adicionar outro; cada disparo consome só o seu e a mensagem lista os outros que continuam ativos (`irmaosDoAlerta`, por `demandaId` ou `atividadeId`+`viagemId`). Vários parceiros na compra bonificada: separados por vírgula.
- **Alertas do seats.aero** (aba ✈️ Seats.aero, desde 16/10/2026): o painel só cadastra a fila; quem cria no site é uma sessão do Claude pelo navegador (o seats.aero tem verificação anti-robô e não tem API de alertas; a conta do Davi é **PRO**). Fila em `dados/concierge/seats-alertas.json` via `GET/POST /concierge/seats-alertas` (o painel relê a fila antes de cada gravação). Item: `{id:'SA-<ts>', status: pendente|criado|cancelado, nome, cliente, demandaId, demandaNumero, origens[], destinos[] (IATA), dataTipo: fixa|intervalo|qualquer, data, dataFim, programas[] (nome exato do seletor "Programas de Milhagem" do site), cabines[] (economica|premium|executiva|primeira), tipo: unico|continuo, assentosMin, maxParadas ('' = qualquer, '0' = direto, '1', '2'), maxPontos, maxTaxas (USD), operadoras[] (nome exato do filtro "Operadora Aeronáutica" do site, ex. `"American Airlines (AA)"`; vazio = qualquer), operadorasModo: incluir|excluir (desde 22/10/2026), obs, criadoEm, criadoNoSiteEm, erro}`. O nome sai sozinho como "PrimeiroNome · ORIG→DEST · Cabine" ou, com modelo aplicado, "<NOME DO MODELO> <PRIMEIRO NOME>" (ex. "EUA SMILES AA EXECUTIVA IDA 1 MARIA") para o Davi reconhecer o e-mail do seats.aero. Botão "✈️ Alerta seats.aero" no modal de demanda abre a aba já vinculada. **"📄 Duplicar"** em qualquer alerta da lista (desde 16/10/2026) abre o formulário como alerta novo com os mesmos campos e o nome com o número final + 1 ("... IDA 1" → "... IDA 2"; sem número, "(cópia)") — só grava ao salvar na fila. **Modelos** (desde 16/10/2026, `dados/concierge/seats-modelos.json` via `GET/POST /concierge/seats-modelos`): combinações que se repetem (ex. "EUA executiva Smiles": destinos, programas, cabines, tipo, filtros, `obs`, opcionalmente origens e `dataTipo: qualquer`), item `{id:'SM-<ts>', nome, ...mesmos campos do alerta}`; clicar no modelo preenche só o que ele define (cliente, demanda e data ficam), "⭐ Salvar como modelo" grava os campos atuais (mesmo nome = substitui).
  - **Procedimento quando o Davi pedir "cria os alertas pendentes do seats.aero":** (1) anexar `davileles/dados` (`add_repo`, push) e ler `concierge/seats-alertas.json`; (2) listar os pendentes e pedir confirmação (criar alerta = enviar formulário); (3) abrir `https://seats.aero/alerts` no navegador integrado (ou Claude in Chrome), já logado na conta do Davi; (4) para cada um preencher Nome do alerta, Aeroporto(s) de Origem/Destino (digitar o IATA e escolher a sugestão), Data(s) de Partida (data fixa, intervalo ou qualquer data), Programas de Milhagem, Classe(s) (Econômica, Premium Economy, Executiva, Primeira), Tipo de alerta (único/contínuo), notificação por e-mail e, em Filtros Avançados, Assentos Mínimos, Máx Pontos, Taxas Máximas, Máximo de Paradas e, se `operadoras` tiver itens, **Operadora Aeronáutica** (marcar cada companhia; o seletor "Modo de Inclusão" ligado = `incluir`, só essas; desligado = `excluir`, todas menos essas); seguir `obs`; usar "Salvar e Criar Outro" entre um e outro e conferir a mensagem de sucesso; (5) se aparecer verificação anti-robô (Cloudflare Turnstile), **parar e pedir que o Davi clique** — nunca tentar resolver; (6) gravar `status:"criado"` + `criadoNoSiteEm` (ou `erro` com o motivo, mantendo `pendente`) num commit no `dados` (fetch + rebase antes do push; só o painel e essas sessões escrevem o arquivo).
- Planejado: estender a extensão para cadastros em sites (cias, hotéis) com dados do cliente.

### 4.5 `roteiros`
- Raiz: `CNAME`, `README.md`, `CLAUDE.md`, `system-prompt-final.md` (assistente de roteiros: 11 perguntas uma a uma, entrega em blocos de 2 dias), `template/index.html`, `assets/images/`. **Sem `index.html` na raiz.**
- Cada roteiro = pasta `<slug>/` com `index.html` autocontido, `capa.jpg` (Open Graph), `docs/*.pdf`, `docs-meta.json`.
- Publicação só pelo proxy (`POST /roteiros/publicar {slug, html}`), que injeta OG, sobe a capa e comita com o token do servidor.
  - Concierge: com `viagemId`, grava `slugRoteiro`, `urlRoteiro`, `roteiroPubEm` em `viagens.json` (origem do `{{link_roteiro}}`).
  - Membros: pastas `membro-<cidade>-<id5>`, registro em `roteiros-membros.json` (repo dados).
- **Anexos das reservas na pasta de documentos** (desde 23/11/2026, `painel-cdv/roteiro-anexos.js`): os anexos das reservas ligadas à viagem (`atividades[].reservaId`; ficam em `dados/concierge/arquivos/`) são copiados para `<_slug>/docs/` + `docs-meta.json` do roteiro da viagem (`viagens[].slugRoteiro`; o `_slug` vem do `ROTEIRO_DATA` da página, ex. `roteiros/madrid-paris-2026` → `madrid-paris-2026`), cada um no cartão do tipo (hotel → Hospedagem; voo → Cartão de embarque/Passagens; trem/transfer/ônibus/ferry → Transporte; locação → Locação ou Transporte; passeio → Ingressos; seguro → Seguro; pacote → Pacote (aéreo + hospedagem)); sem cartão do tipo, cria um em `_extraCards`. **Ficam públicos** (decisão do Davi). Nunca copia duas vezes (`_importados` = `<RES-id>_<n>:<sha>`): arquivo removido na página não volta e cartão removido (`_deletedCards`) não recebe mais nada; anexo trocado na reserva (sha novo) é copiado de novo. Roda a cada 30 min para todas as viagens com roteiro, 5 s depois de `/roteiros/publicar` com `viagemId` e por `POST /concierge/roteiro/anexos {viagemId?}` (sessão do concierge; botão "📎 Levar anexos agora" no Gerar Roteiro, chamado também depois de publicar e de vincular roteiro do gerador). Reserva sem vínculo com atividade da viagem não entra.
- Pages leva até ~10 min para atualizar.
- **Modelo único** (desde 21/10/2026): `roteiros/template/index.html` (o painel-cdv busca pelo raw e troca a âncora `// ROTEIRO_DATA será injetado aqui pelo gerador:` + `// const ROTEIRO_DATA = { ... };`) e a **cópia embutida** em `concierge/index.html` → `rgGetTemplate()` (template literal com `// __ROTEIRO_DATA_PLACEHOLDER__`; `\`, crase, `${` e `</` escapados). **Mudou um, muda o outro.** Visual da identidade do concierge: Instrument Serif + Manrope, capa escura com a foto escurecida, conteúdo em creme (#F4EFE7), dourado #C8A45C/#9A7B36, coluna única pensada para celular, tema escuro automático. Funções mantidas: dias recolhíveis (o de hoje abre sozinho, "Abrir todos", `#day-N` abre o dia), barra com seções + dias, rotas Maps/Waze por atividade (coordenadas `lat/lng` se houver, senão nome + cidade do dia; origem = atividade anterior), localizador/confirmação com botão copiar, pasta de documentos (mesmas rotas `/roteiros/doc-upload` e `/roteiros/doc-meta`, confirmações dentro do cartão em vez de alert/confirm/prompt), marca por `marcaTexto/marcaHTML` (padrão Travel Concierge), seções vazias escondidas. Páginas já publicadas não mudam.

### 4.6 `tudo-sobre-promos` (painel Tica Promos/TSP — `gestao.ticapromos.com.br`)
- `index.html` (~14,7k linhas) é o painel; `gestao.html` e `painel.html` só redirecionam para `./` (manter por links antigos).
- Navegação por `SECOES` (aba nova → incluir em `SECOES` **e** `ROTULO_ABA`): Hoje (`hoje`, `alertas`) · Publicar (`aprov`, `filaenvio`, `agend`, `divulg`, `cupom`, `oferta`, `disparos`, `livre`) · Catálogo (`vitrine`, `cupons`, `monprecos`, `descobertas`) · Resultados (`comissao`, `cliques`, `rastreio`, `trafego`+LTV) · Grupos (`grupos` Trilhas, `dist`, `admgrupos`, `saude`) · Ajustes (`config` Negócio/Técnica, `templates`, `conexao`).
- **Não remover os botões de `#tabs-legado`** (fora da tela): os badges (`#aprov-badge`…) são filhos deles.
- Login OTP (`app:'tsp'`) → `localStorage.tsp_auth` (24 h). `fetch` interceptado envia `X-TSP-Token` ao baileys e ao proxy; abas próprias usam `?tsp_token=` (`urlComToken()`). Operador (tenant ≠ `tsp`) não vê Comissão/Tráfego/LTV/Resultados (`html.visao-operador`, `localStorage['tsp-visao']`).
- Os endpoints novos do roadmap (fases 1–5 no baileys) **ainda não são consumidos** por este front.
- **Coletor de comissões** (`coletar-comissoes.yml`, 01:30 e 20:00 SP, D-1; `concurrency` sem cancelamento): secrets `AMAZON_COOKIE`, `AMAZON_COOKIE_TS`, `ML_COOKIE`, `SHOPEE_COOKIE`, `SHOPEE_APP_ID`, `SHOPEE_SECRET`, `GH_TOKEN_DADOS`, `AWIN_TOKEN`, `AWIN_PUBLISHER_ID`. `REPO_DADOS: davileles/dados` **fixado no YAML de propósito** (não remover). Grava em `dados/tsp/`: `comissoes-afiliados.json`, `desempenho-produtos.json`, `vendas-descobertas.json`, `categorias-amazon.json`, `epc-produtos.json`.
  - Amazon: JSON embutido em `/p/reporting/earnings` — **não migrar para XHR `/reporting/*`** (401).
  - `desempenho.js` em try/catch — **nunca pode derrubar a coleta principal**.
  - `cliques/vendas/comissao` = foto (gravada uma vez); `vendasRev/comissaoRev` = revisão dentro de `JANELA_REV`. O painel usa a foto.
- Planilha TSP (Apps Script, via proxy `/tsp/planilha`): hoje serve **só para custos de tráfego** (aba *tráfego*, cabeçalho linha 7); a aba *comissionamento* está aposentada/zerada — receita vem de `/afiliados/comissoes`.
- Design: Montserrat; paleta Tico — navy `#2E3348`, coral `#FA5150` (`#C22F2F` no tema claro), `#D93636`, slate `#767D93`, cinza `#D4D7E2`, fundo `#12141C`. **Sem quarta cor de marca**; laranja `#ffa500` antigo não é mais usado. Cores de loja só para dados.

### 4.7 `tica-grupos` (landings — `grupos.ticapromos.com.br`)
- `index.html` (geral) + nichos em subpastas (`bebidas/` com confirmação 18+ em `sessionStorage['tsp-18']`, `babykids/`, `ferramentas/`) + `links/index.html` (agregador de bio/stories; `?o=` origem, `?d=<slug>` destaque; slugs `geral, cupons, bebidas, babykids, ferramentas` precisam existir em `dados/tsp/grupos-links.json`).
- **CTAs sempre** `https://ir.ticapromos.com.br/<slug>?o=<origem>` — **nunca** convite fixo do WhatsApp (distribuidor faz rodízio, censo e atribuição). Origem: `?o=` → `utm_source` → padrão; máx 40 chars.
- GTM `GTM-WSXGHM5P` (o gestor de tráfego coloca rastreadores); evento `entrar_grupo {nicho, local, origem}`.
- `ferramentas/`: texto "Como o Tico escolhe" segue `curadoriaNicho` em `dados/tsp/categorias.json` — mudou lá, mude aqui.
- README ainda fala do roteamento por `?g=` (removido). Fontes Nunito + Bebas Neue; `--orange` é nome legado para coral.

### 4.8 `tica-site`, `tsp-site`, `davileles-site`
- `tica-site` (`ticapromos.com.br`, ativo) e `tsp-site` (`www.tudosobrepromos.com`) têm o mesmo `index.html`; `dados/feed.json` e `dados/cupons.json` são publicados pelo `feed-publico.js` — **ninguém edita `dados/` à mão**.
- `tsp-site` fica no ar enquanto houver anúncio apontando para ele; depois vira redirect.
- `davileles-site` (`davileles.com`) lê dados por HTTP do tsp-site (o fallback `gestao.tudosobrepromos.com/dados/` dá 404). **Quando o tsp-site sair, apontar `BASES_DADOS` para `ticapromos.com.br/dados/`.**

### 4.9 Regras de negócio TSP / Tica Promos
- Fontes: grupos WhatsApp + canais Telegram (GramJS). **O TSP não dispara no Telegram** (Telegram é só fonte).
- Radares: Amazon (Creators API, rodízio de tags), Mercado Livre (OAuth2, links de perfil social, cupons), Shopee, Magalu, Awin (feed + API, cotas, roteamento por nicho).
- **Cupom só entra numa oferta** quando citado explicitamente na oferta monitorada ou sugerido pelo usuário (bot/site) — o sistema **nunca** escolhe sozinho um cupom da base.
- Cupons vão também para os **grupos de nicho** (não só gerais/cupons).
- Gate de cupom (`AUTO_ENVIO_CUPOM`): valida loja, código, tipo, valor, mínimo, regra sem teto para %, cruzamento com o texto-fonte; worker de espaçamento.
- Gate de oferta (`AUTO_ENVIO_OFERTA`): desconto e preço verificado (`precoDeReferencia` bloqueia auto-envio); grava `gruposNicho`/`categoria`. Oferta com preço "por" trocado pelo do post **nunca** auto-envia. Backlog antigo do Telegram **nunca** sai sozinho. Envio interrompido volta para aprovação manual.
- Filtro de disparo pela série de preços (`filtroDisparo` em `/monitor-precos/config`): aprovado, **em modo sombra** medindo o corte — vetar falso desconto; produto com série madura só sai com queda real; produto novo segue critério atual. Captura da Amazon nos grupos alimenta a série.
- Awin: loja com preço de sócio/clube (ex. Clube Wine) → usar **sempre o preço de sócio** como "Por".
- Nicho **Bebidas**: aceita acessórios de quem bebe (ex. kit de copos); shampoo/brinquedo não. **ML não comissiona bebidas** → produto de bebida do ML não entra no nicho.
- Mercado Livre: `ML_SO_API=1` (só API oficial). Inserção de cupons na conta ML: **automática, espaçada** (intervalo aleatório de minutos, janela diurna) — decisão de 22/09/2026; prioridade é ter todos os cupons inseridos na própria conta.
- Links rastreados: todo envio TSP sai como `ir.ticapromos.com.br/<loja>/<codigo>-<grupo>` (grupo = número, ex. `-15`) para contar cliques e decidir reenvio.
- Marca d'água `@TICAPROMOS` só em grupos TSP (`ehGrupoTsp`), nunca em CDV.
- Mascote **Tico** (andorinha-do-ártico), verbo "ticar", Instagram `@ticapromos`; também cobre avatares de grupos do CDV (comunidade, balcão, Superpromos). Bíblia do Tico em `davileles/dados`.
- Extensão Chrome "Captura Tica" (em outro repo): lê a página do produto, cadastra na vitrine e oferece disparo automático.
- Domínio: migração tudosobrepromos → **ticapromos**; chaves `tsp-*` continuam por compatibilidade.
- Roadmap "aprendizados do Cupons do Oda": **fases 1–5 concluídas** (quarentena, travas, resumo da manhã, ledger de membros, defesa do encurtador, custo por entrada, LTV÷CAC, vereditos do monitor, candidatos a reenvio, dinheiro na mesa, Shield em OBSERVE, trava de porta fechada, financeiro mensal, repasse de links, curadoria que aprende). 5.5 (atendimento de pedidos) descartado.

---

### 4.10 `teamrausch` (estúdio — isolado de tudo)
- Dois serviços Railway no mesmo repo (Root Directory diferente):
  - `app/` (`wellhub-checkin`, CommonJS, só `express`) — `app.teamrausch.com.br`.
  - `whatsapp/` (`teamrausch-whatsapp`, CommonJS, `baileys` **6.7.24 fixo**) — serviço Railway "teamrausch", sessão em `/data`. Rotas `GET /status|/health`; com Bearer `WHATSAPP_TOKEN`: `/qr`, `/qr.json`, `/grupos`, `/grupos/participantes`, `/contatos`, `POST /enviar`.
- **Envio do estúdio fica no Baileys próprio** — não migrar para whatsmeow/wa-envio; isolamento do baileys-server/Tica é essencial.
- `WHATSAPP_URL` correto: `http://teamrausch.railway.internal:8080/enviar` (host = nome do serviço, não a pasta). ECONNREFUSED = porta errada; ENOTFOUND = nome errado. Diagnóstico: `/wellhub/whatsapp/sondar`. `config.envio.url` (Configurações → Técnica) sobrepõe a env.
- Railway: `RAILWAY_DEPLOYMENT_OVERLAP_SECONDS=0`, uma réplica (garantia de sem overbooking).
- Auth: `PANEL_TOKEN` (`?token=` ou `X-Panel-Token`), `DEVICE_TOKEN` (totem/catraca), login do aluno por telefone com código de 6 dígitos no WhatsApp.
- Persistência: **volume `/data` é a fonte da verdade** (`agenda.json`, `config.json`, `matriculas.json`, `checkins.json`, `mensagens.json`, `historico-aulas.json`, `wellhub.json`…); GitHub é só backup (repo **privado**, debounce, SHA fresco).
- Env principais: `WELLHUB_*` (API oficial ainda não liberada), poller do portal `POLLER_PORTAL_*` + `WELLHUB_PORTAL_*` + Keycloak `WELLHUB_KC_*`, `FREQ_*`, `MSG_*`, `RELATORIO_*`, `ANIV_AVISO_*`, `PLANILHA_ALUNOS_*`, `RESEND_*`, `GITHUB_*`. A partir da config v2, a aba Configurações vale mais que a env. `config.avisos = {checkinConfirmado, emails[], telefones[], grupos[]}`. `PRESENCA_CONFIRMACAO_ATIVA` foi **removida**.
- Rotas: `/wellhub/*` (webhook, poller, frequência, aniversariantes, relatório…), `/api/*`, `/acesso`, `/agenda-api/*` (+ `/matriculas`, `/mensagens` — envio **um por chamada**, massa conduzida pelo navegador), `/totem-api/*`, `/tv-api/*`.
- Páginas: `app/public/index.html` (aluno+admin), `recepcao.html`, `totem.html` (tablet Android; botão "Ligar TV"), `tv.html` (mural + **receptor Chromecast CAF v3** "Mural Team Rausch" registrado no Google Cast Console → `app.teamrausch.com.br/tv.html`; sem emoji, área segura de overscan).
- Regras de negócio:
  - **Cobrança Wellhub só pelo check-in**, separada da presença do totem. Máximo 12 check-ins/mês por aluno Wellhub; quem passa disso paga à parte.
  - Conquistas contam check-in + dias de totem sem check-in **só depois** de batida a meta de check-ins do mês. Meta: 8 (2x/sem) ou 12 (3x/sem).
  - Aluno que deixa de ser experimental no meio do mês: meta Wellhub e comunicação de cobrança **proporcionais** ao período restante.
  - Experimental recebe **só** a mensagem de boas-vindas (agradecer, convidar a voltar), sem a conquista "Primeira aula".
  - Ciclos: manhã 5h–14h; tarde até 21h. Avisos ao grupo do operador de conquista/meta saem em **dois resumos diários (14h e 21h)**; check-in individual no funcional e aniversariantes continuam na hora.
  - Horários: planilha 05:00, aniversariantes 05:30, relatório 06:00, modelos 09:00, frequência 10:00, redes de segurança 20:30/20:45.
  - Pendências de UI de créditos: badge de saldo, aviso "custa 1 crédito" por horário, botão de fechamento do estúdio em lote, extrato de créditos no perfil.
- Sem `.github/` nem guardas neste repo.

### 4.11 `financas`
- `index.html` (SPA, Pages) + `financas-dados.json` + `proxy/` (Express **ESM**, `financas-ai-proxy`, Railway Root `proxy`). Guardas presentes.
- Persistência: `localStorage` (`gff-data`, `gff-cfg`, `gff-prefs`) + sync **pelo navegador** na API do GitHub (token fine-grained configurado na aba Nuvem, só no navegador).
- Proxy de IA **próprio** (não é o do CDV): `POST /api/interpretar-fatura`; env `ANTHROPIC_API_KEY`, `PROXY_SHARED_SECRET` (`x-proxy-key`), `ALLOWED_ORIGINS`.
- Abas: Visão geral, Despesas, Receitas, Projeção (parcelas), Importar fatura (PDF via pdf.js + IA), Cadastros, Nuvem; modo "ocultar valores".

### 4.12 `castanheiras` (condomínio)
- `index.html` (Pages) + `api/index.js` + `api/inter.js` (Express CommonJS, Railway `castanheiras-production.up.railway.app`). Sem guardas.
- Dados no repo **privado `davileles/castanheiras-dados`** (`dados.json`, `comprovantes/<id>.*` até 6 MB). Só o servidor fala com o GitHub (token restrito a esse repo). Planilha Google Sheets foi **abandonada**.
- API em `/castanheiras/*` e na raiz (compatibilidade): `/login`, `/dados`, `/acessos`, `/inter/{status,saldo,extrato,transacoes}`, `/comprovantes`, `/health`.
- Acesso por e-mail (`acessos`/`admins` dentro do `dados.json`, nunca expostos). Não-admin recebe dados redigidos → **só admin grava** (senão o payload redigido apagaria dados). POST relê SHA e grava `atualizadoPor`.
- Banco Inter via mTLS (`INTER_CLIENT_ID`, `INTER_CLIENT_SECRET`, `INTER_CERT`, `INTER_KEY`, `INTER_CONTA`, `INTER_SCOPE=extrato.read`, `INTER_BASE`).
- Regras: 6 aptos (101, 102, 201, 202, 301, 302); cota R$ 610 (1º e 2º andar) e R$ 725 (3º). Importação de extrato (OFX/QFX/CSV/TXT ou API Inter): créditos → cotas, débitos → despesas. Pagador reconhecido por nome + **apelidos** (Pix do mesmo apto pode vir de nomes diferentes). CS Service (limpeza) tem categoria própria. Reembolsos fora dos lançamentos (regime de caixa). Previsão = média dos últimos 6 meses.

---

## 5. Identidade visual (referência rápida)
- **CDV painéis/gestor/concierge (escuro):** `--bg:#1e2535`, `--surface:#2a3246`, `--surface2:#323c54`, `--border:#3d4a66`, `--accent:#ff585e`, `--accent2:#e04449`, `--blue:#126eff`, `--text:#eeeeee`, `--muted:#8a9bbf`; Montserrat. Gestor tem tema claro (`--bg:#f2f5fa`, `--accent:#d9333a`).
- **CDV conteúdo/roteiros:** Barlow Condensed 900 + Plus Jakarta Sans; `#2a3246`, `#eeeeee`, `#ff585e`, `#126eff`.
- **Tico/Tica Promos:** navy `#2E3348`, coral `#FA5150`, slate `#767D93`, cinza `#D4D7E2`, branco; vermelho de avatar `#D93636`.
- **Green (outro negócio):** verde-lima `#9DC645`, esmeralda `#30B080`.

---

## 6. Riscos e pendências conhecidos (não resolvidos)
- Dados do concierge migrados para `davileles/dados` (25/09/2026), mas o **histórico** do repo público `concierge` ainda contém reservas, anexos e um agendamento com CPF + senha Esfera (senha deve ser trocada). Plano (opção A): tornar `concierge` **privado** e publicar o site num repo público novo `concierge-site` (só HTML/JS, histórico limpo). O `lembrete-voo.yml` continua no `concierge` privado.
- `painel-cdv/alertas.json` ainda contém e-mail de membro (migração pendente; `coletar.js` grava via checkout).
- CORS do proxy lista `GET, POST, OPTIONS`, mas há rotas `DELETE`.
- Concierge: popular retroativamente `roteiros-membros.json` para roteiros publicados antes da associação por e-mail; `cli-31`/`cli-34` com CPF duplicado.
- Mensagens recorrentes/agendadas do TSP ainda não suportam anexo.
- Consolidação de domínios: aposentar `davileles.com`; tudo para `ticapromos.com.br` / `clubedoviajante.com.br`.
- `baileys-server`: padrão de `GITHUB_REPO_DADOS` no código ainda é o nome antigo `cdv-tsp-dados`.
- READMEs desatualizados: `tica-grupos` (`?g=`), `tsp-site`, `tudo-sobre-promos` ("Gerador de mensagens"); `gestor-cdv` ainda cita "gerador-cdv" num comentário.
