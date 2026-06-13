require("dotenv").config();

const {
  createEvent,
  getDueRemarketingCandidates,
  getSettings,
  markRemarketingSent
} = require("./store");
const { sendTelegramMessage } = require("./services/telegram");
const {
  calculateRemarketingOffer,
  renderRemarketingText
} = require("./services/remarketingMessage");

let isRunning = false;

async function runRemarketingOnce(options = {}) {
  if (isRunning) {
    return { skipped: true, processed: 0, reason: "Worker ja esta em execucao." };
  }

  isRunning = true;
  const limit = Number(options.limit || 50);
  const processed = [];

  try {
    const candidates = getDueRemarketingCandidates(limit);
    const settings = getSettings();

    for (const candidate of candidates) {
      const offer = calculateRemarketingOffer(candidate.message, candidate.lead);
      const messageText = renderRemarketingText(candidate.message, candidate.lead, settings);
      const result = candidate.lead.source === "demo"
        ? {
            sent: false,
            simulated: true,
            reason: "Lead de demonstração. Envio simulado para não chamar chat_id fake."
          }
        : await sendTelegramMessage(candidate.lead.chatId, messageText, {
            mediaUrl: candidate.message.mediaUrl
          });

      const deliveryStatus = result.sent ? "sent" : result.simulated ? "simulated" : "failed";
      markRemarketingSent(candidate.lead.id, candidate.message.id, deliveryStatus);

      createEvent({
        type: "remarketing_message_sent",
        leadId: candidate.lead.id,
        planId: candidate.lead.selectedPlanId,
        message: `Mensagem "${candidate.message.title}" enviada para ${candidate.lead.name}.`,
        metadata: {
          deliveryStatus,
          dueAt: candidate.dueAt,
          messageType: candidate.message.messageType || "recuperar_plano",
          discountPercent: offer.discountPercent,
          promoValueCents: offer.promoValueCents,
          promoValue: offer.promoValueCents ? offer.promoValueCents : null,
          suggestedPlanId: candidate.message.suggestedPlanId || null,
          suggestedPlanName: candidate.message.suggestedPlanName || "",
          telegramMessageId: result.telegramMessageId || null,
          reason: result.reason || null
        }
      });

      processed.push({
        leadId: candidate.lead.id,
        leadName: candidate.lead.name,
        messageId: candidate.message.id,
        messageTitle: candidate.message.title,
        deliveryStatus
      });
    }

    return { skipped: false, processed: processed.length, items: processed };
  } finally {
    isRunning = false;
  }
}

function startRemarketingWorker() {
  if (process.env.ENABLE_REMARKETING_WORKER === "false") {
    return { enabled: false, stop: () => undefined };
  }

  const intervalSeconds = Math.max(15, Number(process.env.REMARKETING_INTERVAL_SECONDS || 60));
  const interval = setInterval(() => {
    runRemarketingOnce().catch((error) => {
      console.error("[remarketing-worker]", error);
    });
  }, intervalSeconds * 1000);

  setTimeout(() => {
    runRemarketingOnce().catch((error) => {
      console.error("[remarketing-worker]", error);
    });
  }, 3000);

  return {
    enabled: true,
    intervalSeconds,
    stop: () => clearInterval(interval)
  };
}

module.exports = {
  runRemarketingOnce,
  startRemarketingWorker
};
