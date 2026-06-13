# Checklist de teste

## Setup

- [ ] Rodar `npm run install:all` na raiz.
- [ ] Rodar `npm run seed` na raiz.
- [ ] Rodar `npm run dev:backend` na raiz.
- [ ] Abrir `http://localhost:3333/health`.
- [ ] Abrir `http://localhost:3333/api/health`.
- [ ] Rodar `npm run dev:frontend` na raiz.
- [ ] Abrir `http://127.0.0.1:5173`.

## Painel

- [ ] Dashboard mostra totais de leads, pagos, remarketing, planos ativos e proximos disparos.
- [ ] Configuracao do bot salva nome, mensagem inicial, midia, canal e suporte.
- [ ] Planos permitem criar, editar, ativar/inativar e configurar order bump.
- [ ] Pagamento salva `payment_pointer` fake e template com variaveis.
- [ ] Pos-compra salva mensagem, botao/link e suporte.
- [ ] Remarketing permite criar, editar, ativar/inativar e rodar worker manualmente.
- [ ] Leads permitem alterar status, temperatura e plano escolhido.
- [ ] Lead pode ser marcado como pago.
- [ ] Lead pago fica com remarketing pausado e sem proxima mensagem.
- [ ] Lead pode ter remarketing pausado e retomado.
- [ ] Mensagem manual gera envio real ou evento simulado.
- [ ] Exportacao CSV baixa a lista de leads.
- [ ] Eventos mostram a trilha basica de alteracoes.

## Bot Telegram

- [ ] Configurar `TELEGRAM_BOT_TOKEN` no `backend/.env`.
- [ ] Rodar `npm run dev:bot` na raiz ou `npm run bot` em `backend/`.
- [ ] Enviar `/start` no Telegram.
- [ ] Conferir se o lead aparece no painel.
- [ ] Escolher um plano no bot.
- [ ] Conferir status `pagamento pendente` e plano escolhido no painel.
- [ ] Marcar o lead como pago no painel.
- [ ] Conferir que o remarketing para.
- [ ] Conferir envio ou simulacao da mensagem pos-compra.

## Remarketing

- [ ] Usar um lead nao pago e nao pausado.
- [ ] Criar mensagem com tempo curto.
- [ ] Rodar `Rodar agora` no painel ou aguardar o worker.
- [ ] Conferir evento de `remarketing_message_sent`.
- [ ] Conferir que a mesma mensagem nao e reenviada ao mesmo lead.

## Teste automatizado

- [ ] Rodar `npm run test:e2e` na raiz.
- [ ] Conferir `E2E SellerOps OK`.
