require("dotenv").config();

const cors = require("cors");
const express = require("express");
const { hasTelegramBotToken } = require("./config");
const { databaseFile } = require("./db");
const {
  buildLeadsCsv,
  createEvent,
  createLead,
  createPlan,
  createRemarketingMessage,
  getDashboard,
  getLead,
  getSettings,
  listEvents,
  listLeads,
  listPlans,
  listRemarketingMessages,
  markLeadPaid,
  pauseRemarketing,
  resumeRemarketing,
  updateLead,
  updatePlan,
  updateRemarketingMessage,
  updateSettings
} = require("./store");
const { runRemarketingOnce, startRemarketingWorker } = require("./remarketingWorker");
const {
  buildPostPurchaseMessage,
  postPurchaseKeyboard,
  sendTelegramMessage
} = require("./services/telegram");

const app = express();
const port = Number(process.env.PORT || 3333);

app.use(cors());
app.use(express.json({ limit: "1mb" }));

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function notFound(res, label = "Registro não encontrado.") {
  return res.status(404).json({ error: label });
}

function demoDelivery(lead) {
  if (lead?.source !== "demo") return null;
  return {
    sent: false,
    simulated: true,
    reason: "Lead de demonstração. Envio simulado para não chamar chat_id fake."
  };
}

function healthPayload() {
  return {
    ok: true,
    service: "sellerops-bot-manager-backend",
    databaseFile,
    botTokenConfigured: hasTelegramBotToken()
  };
}

app.get("/health", (req, res) => {
  res.json(healthPayload());
});

app.get("/api/health", (req, res) => {
  res.json({
    ...healthPayload()
  });
});

app.get("/api/dashboard", (req, res) => {
  res.json(getDashboard());
});

app.get("/api/settings", (req, res) => {
  res.json(getSettings());
});

app.put("/api/settings", (req, res) => {
  res.json(updateSettings(req.body || {}));
});

app.get("/api/plans", (req, res) => {
  res.json(listPlans());
});

app.post("/api/plans", (req, res) => {
  res.status(201).json(createPlan(req.body || {}));
});

app.put("/api/plans/:id", (req, res) => {
  const plan = updatePlan(Number(req.params.id), req.body || {});
  if (!plan) return notFound(res, "Plano não encontrado.");
  return res.json(plan);
});

app.get("/api/remarketing-messages", (req, res) => {
  res.json(listRemarketingMessages());
});

app.get("/api/remarketing", (req, res) => {
  res.json(listRemarketingMessages());
});

app.post("/api/remarketing-messages", (req, res) => {
  res.status(201).json(createRemarketingMessage(req.body || {}));
});

app.post("/api/remarketing", (req, res) => {
  res.status(201).json(createRemarketingMessage(req.body || {}));
});

app.put("/api/remarketing-messages/:id", (req, res) => {
  const message = updateRemarketingMessage(Number(req.params.id), req.body || {});
  if (!message) return notFound(res, "Mensagem de remarketing não encontrada.");
  return res.json(message);
});

app.put("/api/remarketing/:id", (req, res) => {
  const message = updateRemarketingMessage(Number(req.params.id), req.body || {});
  if (!message) return notFound(res, "Mensagem de remarketing não encontrada.");
  return res.json(message);
});

app.post("/api/remarketing/run-once", asyncRoute(async (req, res) => {
  const result = await runRemarketingOnce({ limit: req.body?.limit || 50 });
  res.json(result);
}));

app.get("/api/leads", (req, res) => {
  res.json(listLeads());
});

app.post("/api/leads", (req, res) => {
  res.status(201).json(createLead(req.body || {}));
});

app.get("/api/leads/export.csv", (req, res) => {
  const csv = buildLeadsCsv();
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=sellerops-leads.csv");
  res.send(csv);
});

app.get("/api/leads/:id", (req, res) => {
  const lead = getLead(Number(req.params.id));
  if (!lead) return notFound(res, "Lead não encontrado.");
  return res.json(lead);
});

app.put("/api/leads/:id", (req, res) => {
  const lead = updateLead(Number(req.params.id), req.body || {});
  if (!lead) return notFound(res, "Lead não encontrado.");
  return res.json(lead);
});

app.post("/api/leads/:id/mark-paid", asyncRoute(async (req, res) => {
  const lead = markLeadPaid(Number(req.params.id));
  if (!lead) return notFound(res, "Lead não encontrado.");

  let delivery = { sent: false, simulated: false, skipped: true, reason: "Lead sem chat_id." };

  if (lead.chatId && req.body?.sendPostPurchase !== false) {
    const settings = getSettings();
    const text = buildPostPurchaseMessage(settings, lead);
    delivery = demoDelivery(lead) || await sendTelegramMessage(lead.chatId, text, {
      extra: postPurchaseKeyboard(settings)
    });

    createEvent({
      type: delivery.sent ? "post_purchase_sent" : "post_purchase_simulated",
      leadId: lead.id,
      planId: lead.selectedPlanId,
      message: `Mensagem pós-compra ${delivery.sent ? "enviada" : "simulada"} para ${lead.name}.`,
      metadata: delivery
    });
  }

  res.json({ lead, delivery });
}));

app.post("/api/leads/:id/pause-remarketing", (req, res) => {
  const lead = pauseRemarketing(Number(req.params.id));
  if (!lead) return notFound(res, "Lead não encontrado.");
  return res.json(lead);
});

app.post("/api/leads/:id/resume-remarketing", (req, res) => {
  const lead = resumeRemarketing(Number(req.params.id));
  if (!lead) return notFound(res, "Lead não encontrado ou já pago.");
  return res.json(lead);
});

app.post("/api/leads/:id/send-message", asyncRoute(async (req, res) => {
  const lead = getLead(Number(req.params.id));
  if (!lead) return notFound(res, "Lead não encontrado.");
  if (!req.body?.text) return res.status(400).json({ error: "Informe o texto da mensagem." });

  const delivery = demoDelivery(lead) || await sendTelegramMessage(lead.chatId, req.body.text);
  createEvent({
    type: delivery.sent ? "manual_message_sent" : "manual_message_simulated",
    leadId: lead.id,
    planId: lead.selectedPlanId,
    message: `Mensagem manual ${delivery.sent ? "enviada" : "simulada"} para ${lead.name}.`,
    metadata: delivery
  });

  res.json({ lead, delivery });
}));

app.get("/api/events", (req, res) => {
  res.json(listEvents(req.query.limit || 100));
});

app.use((req, res) => {
  res.status(404).json({ error: "Rota não encontrada." });
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({
    error: "Erro interno no servidor.",
    detail: process.env.NODE_ENV === "production" ? undefined : error.message
  });
});

const server = app.listen(port, () => {
  console.log(`API SellerOps rodando em http://localhost:${port}`);
  console.log(`Banco SQLite: ${databaseFile}`);
});

const worker = startRemarketingWorker();
if (worker.enabled) {
  console.log(`Worker de remarketing ativo a cada ${worker.intervalSeconds}s.`);
}

process.once("SIGINT", () => {
  worker.stop();
  server.close(() => process.exit(0));
});

process.once("SIGTERM", () => {
  worker.stop();
  server.close(() => process.exit(0));
});
