const { spawn, execFileSync } = require("child_process");
const fs = require("fs");
const net = require("net");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const backendRoot = path.resolve(__dirname, "..");
const databaseFile = path.join(backendRoot, "data", "e2e.sqlite");

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function removeIfExists(file) {
  try {
    fs.unlinkSync(file);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
    server.on("error", reject);
  });
}

function seedTestDatabase(env) {
  removeIfExists(databaseFile);
  removeIfExists(`${databaseFile}-shm`);
  removeIfExists(`${databaseFile}-wal`);
  execFileSync(process.execPath, [path.join(__dirname, "seed.js")], {
    cwd: backendRoot,
    env,
    stdio: "pipe"
  });
}

function tableNames() {
  const db = new DatabaseSync(databaseFile);
  try {
    return new Set(
      db.prepare(`
        SELECT name
        FROM sqlite_schema
        WHERE type = 'table'
      `).all().map((row) => row.name)
    );
  } finally {
    db.close();
  }
}

function countRows(tableName) {
  const db = new DatabaseSync(databaseFile);
  try {
    return db.prepare(`SELECT COUNT(*) AS total FROM ${tableName}`).get().total;
  } finally {
    db.close();
  }
}

function ageLeadForRemarketing(leadId, minutes = 20) {
  const db = new DatabaseSync(databaseFile);
  try {
    const iso = new Date(Date.now() - minutes * 60 * 1000).toISOString();
    db.prepare(`
      UPDATE leads
      SET created_at = @iso,
          last_interaction_at = @iso,
          updated_at = @iso
      WHERE id = @leadId
    `).run({ leadId, iso });
  } finally {
    db.close();
  }
}

async function startApi(env) {
  const port = await getFreePort();
  const child = spawn(process.execPath, [path.join(__dirname, "server.js")], {
    cwd: backendRoot,
    env: {
      ...env,
      PORT: String(port),
      ENABLE_REMARKETING_WORKER: "false"
    },
    stdio: ["ignore", "pipe", "pipe"]
  });

  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    output += chunk.toString();
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`API saiu antes de responder.\n${output}`);
    }
    try {
      const response = await fetch(`${baseUrl}/health`);
      if (response.ok) {
        return { baseUrl, child, output: () => output };
      }
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }

  child.kill("SIGTERM");
  throw new Error(`API nao respondeu dentro do prazo.\n${output}`);
}

async function stopApi(api) {
  if (!api?.child || api.child.exitCode !== null) return;
  api.child.kill("SIGTERM");
  await new Promise((resolve) => {
    const timeout = setTimeout(resolve, 1000);
    api.child.once("exit", () => {
      clearTimeout(timeout);
      resolve();
    });
  });
}

async function json(baseUrl, pathName, options = {}) {
  const response = await fetch(`${baseUrl}${pathName}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    ...options
  });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { response, body, text };
}

async function run() {
  const env = {
    ...process.env,
    DATABASE_FILE: databaseFile,
    TELEGRAM_BOT_TOKEN: ""
  };

  seedTestDatabase(env);

  const requiredTables = [
    "settings",
    "plans",
    "leads",
    "remarketing_messages",
    "sent_remarketing_messages",
    "events"
  ];
  const existingTables = tableNames();
  requiredTables.forEach((table) => assert(existingTables.has(table), `Tabela ausente: ${table}`));
  assert(countRows("plans") >= 3, "Seed nao criou planos.");
  assert(countRows("leads") >= 5, "Seed nao criou leads.");

  let api = await startApi(env);
  let createdPlanId = null;

  try {
    const health = await json(api.baseUrl, "/health");
    assert(health.response.ok && health.body.ok, "/health nao respondeu ok.");

    const apiHealth = await json(api.baseUrl, "/api/health");
    assert(apiHealth.response.ok && apiHealth.body.service, "/api/health nao respondeu payload valido.");

    const settingsUpdate = await json(api.baseUrl, "/api/settings", {
      method: "PUT",
      body: JSON.stringify({ operationName: "SellerOps E2E", paymentPointer: "pix-fake-e2e" })
    });
    assert(settingsUpdate.body.operationName === "SellerOps E2E", "Settings nao salvaram operationName.");

    const planCreate = await json(api.baseUrl, "/api/plans", {
      method: "POST",
      body: JSON.stringify({
        name: "Plano E2E",
        valueCents: 7700,
        duration: "7 dias",
        description: "Criado pelo teste e2e.",
        deliveryLink: "https://t.me/e2e",
        isActive: true,
        orderBumpEnabled: true,
        orderBumpName: "Conteudo Extra E2E",
        orderBumpText: "Bump E2E",
        orderBumpValueCents: 1200,
        orderBumpDescription: "Extra E2E",
        orderBumpOfferText: "Adicionar extra E2E?",
        orderBumpAcceptButtonText: "Sim E2E",
        orderBumpDeclineButtonText: "Nao E2E"
      })
    });
    assert(planCreate.response.status === 201, "Criacao de plano nao retornou 201.");
    createdPlanId = planCreate.body.id;
    assert(planCreate.body.orderBumpName === "Conteudo Extra E2E", "Nome do order bump nao persistiu.");
    assert(planCreate.body.orderBumpAcceptButtonText === "Sim E2E", "Texto do botao aceitar nao persistiu.");

    const planUpdate = await json(api.baseUrl, `/api/plans/${createdPlanId}`, {
      method: "PUT",
      body: JSON.stringify({ name: "Plano E2E Editado", orderBumpEnabled: false, orderBumpDeclineButtonText: "Agora nao" })
    });
    assert(planUpdate.body.name === "Plano E2E Editado", "Edicao de plano nao persistiu.");
    assert(planUpdate.body.orderBumpEnabled === false, "Edicao de order bump nao persistiu.");
    assert(planUpdate.body.orderBumpDeclineButtonText === "Agora nao", "Texto do botao recusar nao persistiu.");

    const remarketingCreate = await json(api.baseUrl, "/api/remarketing", {
      method: "POST",
      body: JSON.stringify({
        title: "Remarketing E2E",
        messageType: "downsell",
        text: "Mensagem E2E",
        delayMinutes: 1,
        discountPercent: 5,
        offerText: "Oferta alternativa E2E",
        suggestedPlanId: createdPlanId,
        isActive: true
      })
    });
    assert(remarketingCreate.response.status === 201, "Criacao de remarketing nao retornou 201.");
    assert(remarketingCreate.body.messageType === "downsell", "Tipo do remarketing nao persistiu.");
    assert(remarketingCreate.body.offerText === "Oferta alternativa E2E", "Oferta alternativa do remarketing nao persistiu.");
    assert(remarketingCreate.body.suggestedPlanId === createdPlanId, "Plano sugerido do remarketing nao persistiu.");

    const remarketingUpdate = await json(api.baseUrl, `/api/remarketing/${remarketingCreate.body.id}`, {
      method: "PUT",
      body: JSON.stringify({
        messageType: "recuperar_plano",
        text: "Mensagem E2E editada",
        discountPercent: 8,
        offerText: "Oferta editada E2E"
      })
    });
    assert(remarketingUpdate.body.messageType === "recuperar_plano", "Edicao de tipo do remarketing nao persistiu.");
    assert(remarketingUpdate.body.discountPercent === 8, "Edicao de remarketing nao persistiu.");
    assert(remarketingUpdate.body.offerText === "Oferta editada E2E", "Edicao de oferta alternativa nao persistiu.");

    const leads = await json(api.baseUrl, "/api/leads");
    assert(Array.isArray(leads.body) && leads.body.length >= 5, "Listagem de leads invalida.");
    const leadId = leads.body.find((lead) => lead.status !== "pagou")?.id;
    assert(leadId, "Nenhum lead elegivel para teste.");

    const leadUpdate = await json(api.baseUrl, `/api/leads/${leadId}`, {
      method: "PUT",
      body: JSON.stringify({ status: "escolheu plano", temperature: "frio" })
    });
    assert(leadUpdate.body.status === "escolheu plano", "Mudanca de status do lead nao persistiu.");
    assert(leadUpdate.body.temperature === "frio", "Mudanca de temperatura do lead nao persistiu.");

    const pause = await json(api.baseUrl, `/api/leads/${leadId}/pause-remarketing`, { method: "POST" });
    assert(pause.body.remarketingPaused === true, "Pausa de remarketing nao persistiu.");

    const resume = await json(api.baseUrl, `/api/leads/${leadId}/resume-remarketing`, { method: "POST" });
    assert(resume.body.remarketingPaused === false, "Retomada de remarketing nao persistiu.");

    ageLeadForRemarketing(leadId);
    const sentBefore = countRows("sent_remarketing_messages");
    const runOnce = await json(api.baseUrl, "/api/remarketing/run-once", {
      method: "POST",
      body: JSON.stringify({})
    });
    assert(runOnce.response.ok, "Execucao manual do remarketing falhou.");
    const sentAfter = countRows("sent_remarketing_messages");
    assert(sentAfter > sentBefore, "Remarketing nao registrou novas mensagens enviadas.");

    await json(api.baseUrl, "/api/remarketing/run-once", {
      method: "POST",
      body: JSON.stringify({})
    });
    const sentAfterDuplicateRun = countRows("sent_remarketing_messages");
    assert(sentAfterDuplicateRun === sentAfter, "Remarketing enviou mensagem duplicada.");

    const paid = await json(api.baseUrl, `/api/leads/${leadId}/mark-paid`, {
      method: "POST",
      body: JSON.stringify({})
    });
    assert(paid.body.lead.status === "pagou", "Marcar como pago nao mudou status.");
    assert(paid.body.lead.remarketingPaused === true, "Marcar como pago nao pausou remarketing.");
    assert(paid.body.lead.nextMessageAt === null, "Lead pago ainda possui proxima mensagem.");
    assert(paid.body.delivery.simulated === true, "Pos-compra sem token deveria ser simulada.");

    const csv = await fetch(`${api.baseUrl}/api/leads/export.csv`);
    const csvText = await csv.text();
    assert(csv.ok && csvText.includes('"nome"'), "Export CSV invalido.");

    const events = await json(api.baseUrl, "/api/events");
    assert(Array.isArray(events.body) && events.body.length > 0, "Eventos nao foram listados.");

    const notFound = await json(api.baseUrl, "/api/leads/999999");
    assert(notFound.response.status === 404, "Tratamento de 404 basico falhou.");
  } finally {
    await stopApi(api);
  }

  api = await startApi(env);
  try {
    const plans = await json(api.baseUrl, "/api/plans");
    assert(
      plans.body.some((plan) => plan.id === createdPlanId && plan.name === "Plano E2E Editado"),
      "Dados nao persistiram apos reiniciar a API."
    );
  } finally {
    await stopApi(api);
  }

  process.env.DATABASE_FILE = databaseFile;
  const {
    answerOrderBumpForLead,
    createRemarketingMessage,
    getLeadByChatId,
    getPlan,
    getSettings,
    messageAppliesToLead,
    selectPlanForLead,
    upsertLeadFromTelegram
  } = require("./store");
  const { buildPaymentMessage } = require("./services/telegram");
  const {
    calculateRemarketingOffer,
    renderRemarketingText
  } = require("./services/remarketingMessage");

  const botLead = upsertLeadFromTelegram(
    { first_name: "Lead", last_name: "Bot", username: "lead_bot_e2e" },
    "99990001"
  );
  assert(botLead.status === "iniciou", "/start simulado nao criou lead iniciado.");
  assert(botLead.selectedPlanId === null, "/start simulado deveria entrar no mailing mesmo sem plano escolhido.");
  assert(botLead.nextMessageAt, "/start simulado sem plano nao gerou proxima mensagem de remarketing.");

  const selected = selectPlanForLead("99990001", 1);
  assert(selected.requiresOrderBump === true, "Plano com order bump nao marcou fluxo de bump.");
  assert(selected.lead.status === "escolheu plano", "Selecao de plano com bump deveria aguardar resposta do order bump.");
  assert(selected.lead.selectedPlanId === 1, "Selecao de plano nao salvou plano.");
  assert(selected.lead.nextMessageAt, "Lead com plano escolhido nao manteve proxima mensagem de remarketing.");

  const accepted = answerOrderBumpForLead("99990001", 1, true);
  assert(accepted.lead.status === "pagamento pendente", "Aceite do order bump nao colocou lead em pagamento pendente.");
  assert(accepted.lead.orderBumpAccepted === true, "Aceite do order bump nao persistiu.");
  assert(
    accepted.lead.finalValueCents === getPlan(1).valueCents + getPlan(1).orderBumpValueCents,
    "Valor final com order bump aceito ficou incorreto."
  );

  const commercialMessage = createRemarketingMessage({
    title: "E2E desconto progressivo",
    messageType: "recuperar_plano",
    text: "Liberei {discount}% de desconto no {plan_name}. O valor promocional fica {promo_value}.",
    delayMinutes: 1,
    discountPercent: 10,
    offerText: "Painel: 240 minutos = 4 horas. Nao deve ir para o lead.",
    isActive: true
  });
  const offer = calculateRemarketingOffer(commercialMessage, accepted.lead);
  const rendered = renderRemarketingText(commercialMessage, accepted.lead, getSettings());
  assert(offer.promoValueCents === 4482, "Promo_value com order bump aceito deveria aplicar 10% sobre valor final.");
  assert(rendered.includes("10%"), "Mensagem comercial nao preencheu discount.");
  assert(rendered.includes("R$"), "Mensagem comercial nao preencheu promo_value.");
  assert(!/undefined|null|\{promo_value\}|240 minutos|produ[cç][aã]o|teste/i.test(rendered), "Mensagem comercial vazou variavel ou texto tecnico.");

  const declineLead = upsertLeadFromTelegram(
    { first_name: "Lead", last_name: "Decline", username: "lead_decline_e2e" },
    "99990002"
  );
  assert(declineLead.status === "iniciou", "Lead para recusa nao iniciou.");
  const selectedForDecline = selectPlanForLead("99990002", 1);
  assert(selectedForDecline.requiresOrderBump === true, "Plano com bump nao ofereceu bump para recusa.");
  const declined = answerOrderBumpForLead("99990002", 1, false);
  assert(declined.lead.orderBumpAccepted === false, "Recusa do order bump nao persistiu.");
  assert(declined.lead.finalValueCents === getPlan(1).valueCents, "Valor final com order bump recusado deveria ser apenas o plano.");

  const noPlanLead = upsertLeadFromTelegram(
    { first_name: "Lead", last_name: "NoPlan", username: "lead_no_plan_e2e" },
    "99990004"
  );
  const noPlanMessage = createRemarketingMessage({
    title: "E2E sem plano",
    messageType: "sem_plano",
    text: "Vi que você iniciou o atendimento, mas ainda não escolheu um plano. O {offer_name} pode ser uma boa opção por {promo_value}.",
    delayMinutes: 1,
    discountPercent: 5,
    suggestedPlanId: 1,
    isActive: true
  });
  const renderedNoPlan = renderRemarketingText({
    ...noPlanMessage,
    suggestedPlan: getPlan(1)
  }, noPlanLead, getSettings());
  assert(messageAppliesToLead(noPlanMessage, noPlanLead), "Mensagem sem_plano deveria aplicar para lead sem plano.");
  assert(!messageAppliesToLead(noPlanMessage, accepted.lead), "Mensagem sem_plano nao deveria aplicar para lead com plano.");
  assert(!/undefined|null|\{offer_name\}/i.test(renderedNoPlan), "Mensagem sem plano vazou variavel.");

  const noBumpLead = upsertLeadFromTelegram(
    { first_name: "Lead", last_name: "NoBump", username: "lead_no_bump_e2e" },
    "99990003"
  );
  assert(noBumpLead.status === "iniciou", "Lead sem bump nao iniciou.");
  const noBumpSelected = selectPlanForLead("99990003", 3);
  assert(noBumpSelected.requiresOrderBump === false, "Plano sem order bump nao deveria pedir decisao.");
  assert(noBumpSelected.lead.status === "pagamento pendente", "Plano sem order bump deveria ir direto para pagamento pendente.");
  assert(noBumpSelected.lead.finalValueCents === getPlan(3).valueCents, "Valor final sem order bump ficou incorreto.");

  const paymentMessage = buildPaymentMessage(getSettings(), getPlan(1), accepted.lead);
  assert(paymentMessage.includes(getPlan(1).name), "Mensagem de pagamento nao preencheu plan_name.");
  assert(paymentMessage.includes("Total:"), "Mensagem de pagamento nao inclui total final.");
  assert(!paymentMessage.includes("{plan_name}"), "Mensagem de pagamento manteve variavel sem preencher.");
  assert(getLeadByChatId("99990001").selectedPlanId === 1, "Lead do bot nao persistiu plano escolhido.");

  console.log("E2E SellerOps OK");
  console.log(`Banco de teste: ${databaseFile}`);
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
