const { applyTemplate, moneyFromCents } = require("../utils");

const internalTextPatterns = [
  /240\s*minutos/i,
  /300\s*minutos/i,
  /720\s*minutos/i,
  /1440\s*minutos/i,
  /\buse\s+\d+\s*min/i,
  /ambiente\s+de\s+produ[cç][aã]o/i,
  /campanha\s+de\s+teste/i,
  /condi[cç][aã]o\s+equivalente/i,
  /texto\s+de\s+debug/i,
  /placeholder/i
];

function stripInternalLines(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => !internalTextPatterns.some((pattern) => pattern.test(line)))
    .join("\n")
    .trim();
}

function firstName(lead) {
  const name = String(lead?.name || "").trim();
  if (!name) return "tudo bem";
  return name.split(/\s+/)[0];
}

function selectedPlanName(lead) {
  return lead?.selectedPlan?.name || "plano escolhido";
}

function selectedPlanValueCents(lead) {
  return lead?.finalValueCents || lead?.selectedPlanValueCents || lead?.selectedPlan?.valueCents || 0;
}

function selectedPlanDuration(lead) {
  return lead?.selectedPlan?.duration || "";
}

function shouldUseSuggestedPlan(message, lead) {
  const type = message?.messageType || "recuperar_plano";
  return !lead?.selectedPlanId || ["plano_alternativo", "downsell"].includes(type);
}

function suggestedPlan(message) {
  if (message?.suggestedPlan) return message.suggestedPlan;
  if (!message?.suggestedPlanId && !message?.suggestedPlanName) return null;
  return {
    id: message.suggestedPlanId || null,
    name: message.suggestedPlanName || "",
    valueCents: message.suggestedPlanValueCents || 0,
    duration: message.suggestedPlanDuration || ""
  };
}

function calculateRemarketingOffer(message, lead) {
  const suggested = suggestedPlan(message);
  const useSuggested = shouldUseSuggestedPlan(message, lead) && suggested;
  const baseValueCents = useSuggested
    ? (suggested.valueCents || 0)
    : selectedPlanValueCents(lead);
  const discountPercent = Math.max(0, Number(message?.discountPercent || 0));
  const promoValueCents = Math.max(0, Math.round(baseValueCents * (100 - discountPercent) / 100));

  return {
    baseValueCents,
    discountPercent,
    promoValueCents,
    offerName: useSuggested ? (suggested.name || "uma opção de acesso") : selectedPlanName(lead),
    planName: selectedPlanName(lead),
    planValueCents: lead?.selectedPlanValueCents || lead?.selectedPlan?.valueCents || baseValueCents,
    planDuration: selectedPlanDuration(lead) || suggested?.duration || "",
    suggestedPlan: suggested
  };
}

function fallbackTemplate(message, lead) {
  if (!lead?.selectedPlanId || message?.messageType === "sem_plano") {
    return "Vi que você iniciou o atendimento, mas ainda não escolheu um plano. Posso te mostrar a melhor opção para começar hoje?";
  }

  if (message?.messageType === "downsell") {
    return "Se o {plan_name} não encaixou agora, tenho uma opção mais acessível para você começar: {offer_name} por {promo_value}.";
  }

  if (message?.discountPercent > 0) {
    return "Liberei uma condição melhor para você finalizar agora: {discount}% de desconto no {plan_name}. O valor promocional fica {promo_value}.";
  }

  return "Vi que você escolheu o plano {plan_name}, mas ainda não finalizou o pagamento. Seu acesso ainda está reservado por enquanto.";
}

function renderRemarketingText(message, lead, settings = {}) {
  const offer = calculateRemarketingOffer(message, lead);
  const template = stripInternalLines(message?.text) || fallbackTemplate(message, lead);
  const orderBumpValueCents = lead?.orderBumpAccepted ? lead.orderBumpValueCents : 0;
  const variables = {
    first_name: firstName(lead),
    username: lead?.username ? `@${lead.username}` : "",
    plan_name: offer.planName,
    plan_value: moneyFromCents(offer.planValueCents),
    plan_duration: offer.planDuration || "acesso imediato",
    discount: String(offer.discountPercent),
    promo_value: moneyFromCents(offer.promoValueCents),
    offer_name: offer.offerName,
    payment_pointer: settings.paymentPointer || "",
    support: settings.supportMessage || "",
    final_value: moneyFromCents(lead?.finalValueCents || offer.baseValueCents),
    order_bump_name: lead?.orderBumpName || "",
    order_bump_value: moneyFromCents(orderBumpValueCents)
  };

  return applyTemplate(template, variables).trim();
}

module.exports = {
  calculateRemarketingOffer,
  renderRemarketingText,
  stripInternalLines
};
