require("dotenv").config();

const { Telegraf, Markup } = require("telegraf");
const { getTelegramBotToken, hasTelegramBotToken } = require("../config");
const { applyTemplate, moneyFromCents } = require("../utils");

let telegramClient = null;

function hasBotToken() {
  return hasTelegramBotToken();
}

function getTelegramClient() {
  if (!hasBotToken()) return null;
  if (!telegramClient) {
    telegramClient = new Telegraf(getTelegramBotToken()).telegram;
  }
  return telegramClient;
}

function planButtonLabel(plan) {
  return `${plan.name} - ${moneyFromCents(plan.valueCents)}`;
}

function planKeyboard(plans) {
  return Markup.inlineKeyboard(
    plans.map((plan) => [Markup.button.callback(planButtonLabel(plan), `select_plan:${plan.id}`)])
  );
}

function orderBumpStatusLabel(lead) {
  if (!lead?.orderBumpOffered) return "Não oferecido";
  if (lead.orderBumpAccepted === true) return "Aceito";
  if (lead.orderBumpAccepted === false) return "Recusado";
  return "Aguardando resposta";
}

function buildPaymentMessage(settings, plan, lead = {}) {
  const planValueCents = lead.selectedPlanValueCents || plan.valueCents;
  const orderBumpValueCents = lead.orderBumpAccepted ? lead.orderBumpValueCents : 0;
  const finalValueCents = lead.finalValueCents || (planValueCents + orderBumpValueCents);

  return applyTemplate(settings.paymentMessage, {
    plan_name: plan.name,
    plan_value: moneyFromCents(planValueCents),
    plan_duration: plan.duration,
    order_bump_name: lead.orderBumpName || plan.orderBumpName || "",
    order_bump_value: moneyFromCents(orderBumpValueCents),
    order_bump_status: orderBumpStatusLabel(lead),
    final_value: moneyFromCents(finalValueCents),
    payment_pointer: settings.paymentPointer,
    support: settings.supportMessage
  });
}

function buildOrderBumpOfferMessage(plan) {
  const name = plan.orderBumpName || "Conteúdo Extra";
  return [
    plan.orderBumpOfferText || `Antes de finalizar, você quer adicionar ${name} por apenas ${moneyFromCents(plan.orderBumpValueCents)}?`,
    plan.orderBumpDescription || "",
    `Valor adicional: ${moneyFromCents(plan.orderBumpValueCents)}`
  ].filter(Boolean).join("\n\n");
}

function orderBumpKeyboard(plan) {
  const acceptText = plan.orderBumpAcceptButtonText || `Sim, adicionar por ${moneyFromCents(plan.orderBumpValueCents)}`;
  const declineText = plan.orderBumpDeclineButtonText || "Não, continuar sem adicional";

  return Markup.inlineKeyboard([
    [Markup.button.callback(acceptText, `accept_order_bump:${plan.id}`)],
    [Markup.button.callback(declineText, `decline_order_bump:${plan.id}`)]
  ]);
}

function buildPostPurchaseMessage(settings, lead) {
  const parts = [
    settings.postPurchaseMessage,
    "",
    settings.postPurchaseButtonUrl ? `Acesso: ${settings.postPurchaseButtonUrl}` : "",
    settings.postPurchaseSupportNote
  ].filter(Boolean);

  return parts.join("\n");
}

function postPurchaseKeyboard(settings) {
  if (!settings.postPurchaseButtonUrl) return undefined;
  return Markup.inlineKeyboard([
    [Markup.button.url(settings.postPurchaseButtonText || "Acessar VIP", settings.postPurchaseButtonUrl)]
  ]);
}

async function sendTelegramMessage(chatId, text, options = {}) {
  if (!chatId) {
    return { sent: false, simulated: false, reason: "Lead sem chat_id." };
  }

  const telegram = getTelegramClient();
  if (!telegram) {
    return {
      sent: false,
      simulated: true,
      reason: "TELEGRAM_BOT_TOKEN ausente. Envio simulado localmente."
    };
  }

  try {
    const extra = options.extra || {};
    if (options.mediaUrl) {
      const response = await telegram.sendPhoto(chatId, options.mediaUrl, {
        caption: text,
        ...extra
      });
      return { sent: true, simulated: false, telegramMessageId: response.message_id };
    }

    const response = await telegram.sendMessage(chatId, text, extra);
    return { sent: true, simulated: false, telegramMessageId: response.message_id };
  } catch (error) {
    return {
      sent: false,
      simulated: false,
      reason: error.message
    };
  }
}

module.exports = {
  buildPaymentMessage,
  buildOrderBumpOfferMessage,
  buildPostPurchaseMessage,
  hasBotToken,
  orderBumpKeyboard,
  planKeyboard,
  postPurchaseKeyboard,
  sendTelegramMessage
};
