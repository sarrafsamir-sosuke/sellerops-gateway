# SellerOps Bot Manager

V1 funcional de um painel interno para operacoes legais de venda com bot Telegram, cadastro de leads, planos, pagamento manual/fake, pos-compra e remarketing automatico basico.

## Visao geral

```txt
sellerops-bot-manager/
  frontend/   Painel admin React + Vite + TailwindCSS
  backend/    API Express + Telegraf + SQLite local
  README.md
  TESTING_CHECKLIST.md
```

O banco local usa SQLite nativo do Node em `backend/data/sellerops.sqlite`. Nao ha Pix real, webhook real, multi-seller nem autenticacao completa nesta V1.

## O que funciona na V1

- Dashboard com total de leads, leads quentes, remarketing, pagos, planos ativos, mensagens enviadas e proximos disparos.
- Configuracao de bot, mensagem inicial, midia inicial opcional, canal de vendas e suporte.
- Planos com valor, duracao, descricao, link de entrega, ativo/inativo e order bump.
- Editor de mensagem de pagamento com variaveis `{plan_name}`, `{plan_value}`, `{plan_duration}`, `{payment_pointer}` e `{support}`.
- Configuracao de pos-compra com mensagem, botao/link de acesso e suporte.
- Sequencia de remarketing/downsell com tempo em minutos, desconto, status ativo/inativo e midia opcional.
- Leads/mailing com status, temperatura, plano escolhido, pausa/retomada de remarketing, mensagem manual e CSV.
- Bot Telegram com `/start`, salvamento/atualizacao de lead, botoes de planos ativos e selecao de plano.
- Worker de remarketing automatico por `setInterval`.
- Registro basico de eventos.
- Teste E2E local do backend com banco isolado.

## O que ainda e simulado

- Pix real.
- QR Code real.
- Webhook de pagamento.
- Verificacao automatica de pagamento.
- Liberacao automatica completa baseada em pagamento real.
- Pagamento no painel e manual/fake.
- `payment_pointer` e um campo manual/fake configuravel.
- Envio Telegram e real quando `TELEGRAM_BOT_TOKEN` existe; sem token, envio manual, pos-compra e remarketing ficam claramente simulados nos eventos.

## Requisitos

- Node.js 22.5 ou superior. A validacao local foi feita com Node 24.
- npm.
- Um bot criado no BotFather se quiser testar Telegram real.

## Como criar o bot no BotFather

1. Abra o Telegram.
2. Converse com `@BotFather`.
3. Use `/newbot`.
4. Escolha nome e username do bot.
5. Copie o token gerado.
6. Cole o token apenas no arquivo local `backend/.env`.

Nunca salve token real no codigo ou no README.

## Configurar `.env`

Backend:

```powershell
cd sellerops-bot-manager\backend
Copy-Item .env.example .env
```

Edite `backend\.env`:

```env
PORT=3333
DATABASE_FILE=./data/sellerops.sqlite
TELEGRAM_BOT_TOKEN=
ENABLE_REMARKETING_WORKER=true
REMARKETING_INTERVAL_SECONDS=60
```

Frontend:

```powershell
cd sellerops-bot-manager\frontend
Copy-Item .env.example .env
```

Edite `frontend\.env`:

```env
VITE_API_URL=http://localhost:3333/api
```

Se a porta `3333` estiver ocupada:

```powershell
$env:PORT="3334"
npm run dev
```

E rode o frontend apontando para essa porta:

```powershell
$env:VITE_API_URL="http://localhost:3334/api"
npm run dev
```

## Instalar

Na raiz:

```powershell
cd sellerops-bot-manager
npm run install:all
```

Ou separado:

```powershell
cd sellerops-bot-manager\backend
npm install
```

```powershell
cd sellerops-bot-manager\frontend
npm install
```

Se o PowerShell bloquear `npm.ps1`, use `npm.cmd`.

## Banco, migrations e seed

Criar/atualizar tabelas:

```powershell
cd sellerops-bot-manager\backend
npm run migrate
```

Recriar dados fake:

```powershell
cd sellerops-bot-manager\backend
npm run seed
```

Tabelas da V1:

- `settings`
- `plans`
- `leads`
- `remarketing_messages`
- `sent_remarketing_messages`
- `events`

## Rodar backend

```powershell
cd sellerops-bot-manager\backend
npm run dev
```

Health checks:

```txt
http://localhost:3333/health
http://localhost:3333/api/health
```

## Rodar frontend

```powershell
cd sellerops-bot-manager\frontend
npm run dev
```

Painel:

```txt
http://127.0.0.1:5173
```

Se a porta estiver ocupada, o Vite pode escolher a proxima porta livre.

## Rodar bot Telegram

Com `TELEGRAM_BOT_TOKEN` configurado:

```powershell
cd sellerops-bot-manager\backend
npm run bot
```

Teste:

1. Abra o bot no Telegram.
2. Envie `/start`.
3. O lead deve aparecer no painel.
4. O bot deve enviar a mensagem inicial.
5. O bot deve mostrar os planos ativos.
6. Escolha um plano.
7. O lead deve virar `pagamento pendente`.
8. A mensagem de pagamento deve preencher as variaveis.

## Rodar scheduler/worker

O backend inicia o worker junto com `npm run dev` quando:

```env
ENABLE_REMARKETING_WORKER=true
```

Para rodar separado:

```powershell
cd sellerops-bot-manager\backend
npm run worker
```

Para rodar manualmente no painel, abra `Remarketing` e clique em `Rodar agora`.

## Testar remarketing rapidamente

1. Rode `npm run seed`.
2. Abra o painel.
3. Va em `Remarketing`.
4. Crie uma mensagem ativa com `Tempo apos /start = 1`.
5. Use um lead nao pago e nao pausado.
6. Clique em `Rodar agora` ou aguarde o worker.
7. Confira em `Eventos` o envio real ou simulado.
8. Rode novamente e confirme que a mesma mensagem nao duplica para o mesmo lead.
9. Marque o lead como pago e confirme que `proxima mensagem` fica vazia.

## Marcar lead como pago

No painel:

1. Abra `Leads`.
2. Clique no icone de check no lead.
3. O status vira `pagou`.
4. O remarketing fica pausado.
5. Se houver `chat_id`, a pos-compra e enviada pelo Telegram ou simulada quando nao houver token.
6. O evento de aprovacao manual/pos-compra aparece em `Eventos`.

## Rotas principais

- `GET /health`
- `GET /api/health`
- `GET /api/dashboard`
- `GET /api/settings`
- `PUT /api/settings`
- `GET /api/plans`
- `POST /api/plans`
- `PUT /api/plans/:id`
- `GET /api/remarketing`
- `POST /api/remarketing`
- `PUT /api/remarketing/:id`
- `GET /api/remarketing-messages`
- `POST /api/remarketing-messages`
- `PUT /api/remarketing-messages/:id`
- `POST /api/remarketing/run-once`
- `GET /api/leads`
- `POST /api/leads`
- `GET /api/leads/export.csv`
- `GET /api/leads/:id`
- `PUT /api/leads/:id`
- `POST /api/leads/:id/mark-paid`
- `POST /api/leads/:id/pause-remarketing`
- `POST /api/leads/:id/resume-remarketing`
- `POST /api/leads/:id/send-message`
- `GET /api/events`

## Scripts

Raiz:

```powershell
npm run install:all
npm run dev:backend
npm run dev:frontend
npm run dev:bot
npm run dev:worker
npm run build:frontend
npm run migrate
npm run seed
npm run check
npm run test:e2e
```

Backend:

```powershell
npm run dev
npm run start
npm run bot
npm run worker
npm run migrate
npm run seed
npm run check
npm run test:e2e
```

Frontend:

```powershell
npm run dev
npm run build
npm run preview
```

## Checklist manual

- [ ] `npm run install:all` instala backend e frontend.
- [ ] `npm run seed` cria dados fake.
- [ ] `npm run dev:backend` sobe a API.
- [ ] `/health` responde `{ ok: true }`.
- [ ] `npm run dev:frontend` abre o painel.
- [ ] Dashboard carrega metricas.
- [ ] Bot salva configuracoes.
- [ ] Planos criam/editam plano e order bump.
- [ ] Pagamento salva template e `payment_pointer`.
- [ ] Pos-compra salva mensagem e link.
- [ ] Remarketing cria/edita mensagem e roda manualmente.
- [ ] Leads alteram status e temperatura.
- [ ] Marcar como pago pausa remarketing.
- [ ] Pausar/retomar remarketing funciona.
- [ ] CSV exporta leads.
- [ ] Bot `/start` salva lead no painel.
- [ ] Selecao de plano muda lead para `pagamento pendente`.
- [ ] Eventos registram as acoes principais.
- [ ] `npm run test:e2e` passa.

## V2 futura

- Pix real.
- Webhook de pagamento.
- Liberacao automatica completa.
- Multi-operacao.
- Multi-seller.
- Painel financeiro.
- Taxas por transacao.
- Deploy em producao.
- Autenticacao completa.
