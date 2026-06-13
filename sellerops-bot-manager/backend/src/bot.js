require("dotenv").config();

const { Telegraf, Markup } = require("telegraf");
const { getTelegramBotToken } = require("./config");
const {
  answerOrderBumpForLead,
  createEvent,
  getSettings,
  listPlans,
  selectPlanForLead,
  upsertLeadFromTelegram
} = require("./store");
const {
  buildOrderBumpOfferMessage,
  buildPaymentMessage,
  orderBumpKeyboard,
  planKeyboard
} = require("./services/telegram");
const { databaseFile } = require("./db");

const telegramBotToken = getTelegramBotToken();

if (!telegramBotToken) {
  console.log("TELEGRAM_BOT_TOKEN não configurado. Copie .env.example para .env e informe o token do BotFather.");
  process.exit(0);
}

const bot = new Telegraf(telegramBotToken);

async function sendPaymentMessage(ctx, result) {
  const settings = getSettings();
  const paymentText = buildPaymentMessage(settings, result.plan, result.lead);

  await ctx.reply(paymentText, Markup.inlineKeyboard([
    [Markup.button.callback("Já paguei", "payment_check_requested")]
  ]));

  createEvent({
    type: "payment_message_sent",
    leadId: result.lead.id,
    planId: result.plan.id,
    message: `Mensagem de pagamento enviada para ${result.lead.name}.`,
    metadata: {
      finalValueCents: result.lead.finalValueCents,
      orderBumpAccepted: result.lead.orderBumpAccepted
    }
  });
}

async function sendMediaBlock(ctx, url, caption) {
  if (!url) return;
  try {
    await ctx.replyWithPhoto(url, { caption: caption || "" });
  } catch {
    try {
      await ctx.reply(caption || "");
    } catch {}
  }
}

async function sendStartFlow(ctx) {
  const settings = getSettings();
  const activePlans = listPlans().filter((plan) => plan.isActive);

  const intro = [
    settings.welcomeTitle ? `*${settings.welcomeTitle}*` : "",
    settings.welcomePersona ? `Operação: ${settings.welcomePersona}` : "",
    settings.welcomeText || settings.startMessage || "",
    "",
    settings.beforePlansText || ""
  ].filter(Boolean).join("\n\n");

  await sendMediaBlock(ctx, settings.initialMediaUrl, settings.welcomeText || settings.startMessage || "");
  if (intro) await ctx.reply(intro, { parse_mode: "Markdown" });
  await sendMediaBlock(ctx, settings.initialMediaUrl2, settings.beforePlansText || "");
  await sendMediaBlock(ctx, settings.initialMediaUrl3, settings.ctaMain || "Escolha seu plano");

  if (activePlans.length > 0) {
    await ctx.reply(settings.beforePlansText || "Escolha abaixo o plano ideal para continuar:", planKeyboard(activePlans));
  } else {
    await ctx.reply("Nenhum plano ativo no momento. Fale com o suporte.");
  }
}

bot.start(async (ctx) => {
  const chatId = ctx.chat.id;
  const lead = upsertLeadFromTelegram(ctx.from, chatId);

  await sendStartFlow(ctx);

  createEvent({
    type: "bot_start_answered",
    leadId: lead.id,
    message: `Fluxo inicial enviado para ${lead.name}.`,
    metadata: { chatId: String(chatId) }
  });
});

bot.action(/^select_plan:(\d+)$/, async (ctx) => {
  const planId = Number(ctx.match[1]);
  const result = selectPlanForLead(ctx.chat.id, planId);

  await ctx.answerCbQuery();

  if (!result) {
    await ctx.reply("Não foi possível selecionar este plano. Tente novamente ou fale com o suporte.");
    return;
  }

  if (result.requiresOrderBump) {
    if (result.plan.orderBumpMediaUrl) {
      try {
        await ctx.replyWithPhoto(result.plan.orderBumpMediaUrl, { caption: result.plan.orderBumpMediaCaption || result.plan.orderBumpName });
      } catch {
        await ctx.reply(result.plan.orderBumpMediaCaption || result.plan.orderBumpName);
      }
    }
    await ctx.reply(buildOrderBumpOfferMessage(result.plan), orderBumpKeyboard(result.plan));
    return;
  }

  await sendPaymentMessage(ctx, result);
});

bot.action(/^accept_order_bump:(\d+)$/, async (ctx) => {
  const planId = Number(ctx.match[1]);
  const result = answerOrderBumpForLead(ctx.chat.id, planId, true);

  await ctx.answerCbQuery();

  if (!result) {
    await ctx.reply("Não foi possível adicionar o Order Bump. Tente escolher o plano novamente.");
    return;
  }

  await sendPaymentMessage(ctx, result);
});

bot.action(/^decline_order_bump:(\d+)$/, async (ctx) => {
  const planId = Number(ctx.match[1]);
  const result = answerOrderBumpForLead(ctx.chat.id, planId, false);

  await ctx.answerCbQuery();

  if (!result) {
    await ctx.reply("Não foi possível continuar sem adicional. Tente escolher o plano novamente.");
    return;
  }

  await sendPaymentMessage(ctx, result);
});

bot.action("payment_check_requested", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.reply("Recebido. Nesta V1 a confirmação é manual: o admin vai marcar o pagamento no painel.");

  createEvent({
    type: "payment_check_requested",
    message: "Lead clicou em Já paguei no bot.",
    metadata: {
      chatId: String(ctx.chat.id),
      username: ctx.from.username || ""
    }
  });
});

bot.catch((error) => {
  console.error("[telegram-bot]", error);
});

bot.launch().then(() => {
  console.log("Bot Telegram iniciado.");
  console.log(`Banco SQLite: ${databaseFile}`);
});

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
