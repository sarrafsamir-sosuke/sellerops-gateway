const { db } = require("./db");
const { hasTelegramBotToken } = require("./config");
const {
  addMinutes,
  boolToInt,
  csvEscape,
  intToBool,
  normalizeCents,
  normalizePercent,
  nowIso,
  safeJsonParse
} = require("./utils");

function mapSettings(row) {
  return {
    id: row.id,
    operationName: row.operation_name,
    startMessage: row.start_message,
    welcomeTitle: row.welcome_title || "Acesso premium",
    welcomePersona: row.welcome_persona || "Sua operação",
    welcomeText: row.welcome_text || "Oi, seja bem-vindo. Aqui você encontra os acessos disponíveis e consegue escolher o plano ideal para começar.",
    beforePlansText: row.before_plans_text || "Separei as opções abaixo para você escolher o plano ideal antes de seguir com o pagamento.",
    ctaMain: row.cta_main || "Escolher meu plano",
    initialMediaUrl: row.initial_media_url,
    initialMediaUrl2: row.initial_media_url_2 || "",
    initialMediaUrl3: row.initial_media_url_3 || "",
    salesLogChannel: row.sales_log_channel,
    supportMessage: row.support_message,
    paymentMessage: row.payment_message,
    paymentPointer: row.payment_pointer,
    postPurchaseMessage: row.post_purchase_message,
    postPurchaseButtonText: row.post_purchase_button_text,
    postPurchaseButtonUrl: row.post_purchase_button_url,
    postPurchaseSupportNote: row.post_purchase_support_note,
    botTokenConfigured: hasTelegramBotToken(),
    updatedAt: row.updated_at
  };
}

function mapPlan(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    valueCents: row.value_cents,
    duration: row.duration,
    description: row.description,
    deliveryLink: row.delivery_link,
    isActive: intToBool(row.is_active),
    orderBumpEnabled: intToBool(row.order_bump_enabled),
    orderBumpName: row.order_bump_name || "",
    orderBumpText: row.order_bump_text,
    orderBumpValueCents: row.order_bump_value_cents,
    orderBumpDescription: row.order_bump_description,
    orderBumpOfferText: row.order_bump_offer_text || "",
    orderBumpMediaUrl: row.order_bump_media_url || "",
    orderBumpMediaCaption: row.order_bump_media_caption || "",
    orderBumpAcceptButtonText: row.order_bump_accept_button_text || "Sim, adicionar",
    orderBumpDeclineButtonText: row.order_bump_decline_button_text || "Não, continuar sem adicional",
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapRemarketingMessage(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    messageType: row.message_type || "recuperar_plano",
    text: row.text,
    delayMinutes: row.delay_minutes,
    discountPercent: row.discount_percent,
    offerText: row.offer_text || "",
    suggestedPlanId: row.suggested_plan_id || null,
    suggestedPlan: row.suggested_plan_id
      ? {
          id: row.suggested_plan_id,
          name: row.suggested_plan_name || ""
        }
      : null,
    isActive: intToBool(row.is_active),
    mediaUrl: row.media_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapLead(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    chatId: row.chat_id,
    selectedPlanId: row.selected_plan_id,
    selectedPlanValueCents: row.selected_plan_value_cents || row.selected_plan_catalog_value_cents || 0,
    selectedPlan: row.selected_plan_id
      ? {
          id: row.selected_plan_id,
          name: row.selected_plan_name || "",
          valueCents: row.selected_plan_value_cents || row.selected_plan_catalog_value_cents || 0
        }
      : null,
    orderBumpOffered: intToBool(row.order_bump_offered),
    orderBumpAccepted: row.order_bump_accepted === null || row.order_bump_accepted === undefined
      ? null
      : intToBool(row.order_bump_accepted),
    orderBumpName: row.order_bump_name || "",
    orderBumpValueCents: row.order_bump_value_cents || 0,
    finalValueCents: row.final_value_cents || 0,
    paymentStatus: row.payment_status || "",
    status: row.status,
    temperature: row.temperature,
    source: row.source,
    lastInteractionAt: row.last_interaction_at,
    nextMessageAt: row.next_message_at,
    notes: row.notes,
    remarketingPaused: intToBool(row.remarketing_paused),
    paidAt: row.paid_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapEvent(row) {
  return {
    id: row.id,
    type: row.type,
    leadId: row.lead_id,
    leadName: row.lead_name || "",
    planId: row.plan_id,
    planName: row.plan_name || "",
    message: row.message,
    metadata: safeJsonParse(row.metadata_json, {}),
    createdAt: row.created_at
  };
}

function getSettings() {
  return mapSettings(db.prepare("SELECT * FROM settings WHERE id = 1").get());
}

function updateSettings(payload) {
  const current = getSettings();
  const next = {
    operationName: payload.operationName ?? current.operationName,
    startMessage: payload.startMessage ?? current.startMessage,
    welcomeTitle: payload.welcomeTitle ?? current.welcomeTitle,
    welcomePersona: payload.welcomePersona ?? current.welcomePersona,
    welcomeText: payload.welcomeText ?? current.welcomeText,
    beforePlansText: payload.beforePlansText ?? current.beforePlansText,
    ctaMain: payload.ctaMain ?? current.ctaMain,
    initialMediaUrl: payload.initialMediaUrl ?? current.initialMediaUrl,
    initialMediaUrl2: payload.initialMediaUrl2 ?? current.initialMediaUrl2,
    initialMediaUrl3: payload.initialMediaUrl3 ?? current.initialMediaUrl3,
    salesLogChannel: payload.salesLogChannel ?? current.salesLogChannel,
    supportMessage: payload.supportMessage ?? current.supportMessage,
    paymentMessage: payload.paymentMessage ?? current.paymentMessage,
    paymentPointer: payload.paymentPointer ?? current.paymentPointer,
    postPurchaseMessage: payload.postPurchaseMessage ?? current.postPurchaseMessage,
    postPurchaseButtonText: payload.postPurchaseButtonText ?? current.postPurchaseButtonText,
    postPurchaseButtonUrl: payload.postPurchaseButtonUrl ?? current.postPurchaseButtonUrl,
    postPurchaseSupportNote: payload.postPurchaseSupportNote ?? current.postPurchaseSupportNote,
    now: nowIso()
  };

  db.prepare(`
    UPDATE settings
    SET operation_name = @operationName,
        start_message = @startMessage,
        welcome_title = @welcomeTitle,
        welcome_persona = @welcomePersona,
        welcome_text = @welcomeText,
        before_plans_text = @beforePlansText,
        cta_main = @ctaMain,
        initial_media_url = @initialMediaUrl,
        initial_media_url_2 = @initialMediaUrl2,
        initial_media_url_3 = @initialMediaUrl3,
        sales_log_channel = @salesLogChannel,
        support_message = @supportMessage,
        payment_message = @paymentMessage,
        payment_pointer = @paymentPointer,
        post_purchase_message = @postPurchaseMessage,
        post_purchase_button_text = @postPurchaseButtonText,
        post_purchase_button_url = @postPurchaseButtonUrl,
        post_purchase_support_note = @postPurchaseSupportNote,
        updated_at = @now
    WHERE id = 1
  `).run(next);

  createEvent({
    type: "settings_updated",
    message: "Configurações da operação atualizadas."
  });

  return getSettings();
}

function listPlans() {
  return db.prepare(`
    SELECT *
    FROM plans
    ORDER BY is_active DESC, datetime(created_at) DESC
  `).all().map(mapPlan);
}

function getPlan(id) {
  return mapPlan(db.prepare("SELECT * FROM plans WHERE id = ?").get(id));
}

function createPlan(payload) {
  const now = nowIso();
  const result = db.prepare(`
    INSERT INTO plans (
      name, value_cents, duration, description, delivery_link, is_active,
      order_bump_enabled, order_bump_name, order_bump_text, order_bump_value_cents,
      order_bump_description, order_bump_offer_text, order_bump_media_url, order_bump_media_caption, order_bump_accept_button_text,
      order_bump_decline_button_text, created_at, updated_at
    )
    VALUES (
      @name, @valueCents, @duration, @description, @deliveryLink, @isActive,
      @orderBumpEnabled, @orderBumpName, @orderBumpText, @orderBumpValueCents,
      @orderBumpDescription, @orderBumpOfferText, @orderBumpMediaUrl, @orderBumpMediaCaption, @orderBumpAcceptButtonText,
      @orderBumpDeclineButtonText, @now, @now
    )
  `).run({
    name: payload.name || "Novo plano",
    valueCents: normalizeCents(payload.valueCents),
    duration: payload.duration || "",
    description: payload.description || "",
    deliveryLink: payload.deliveryLink || "",
    isActive: boolToInt(payload.isActive ?? true),
    orderBumpEnabled: boolToInt(payload.orderBumpEnabled),
    orderBumpName: payload.orderBumpName || "Conteúdo Extra",
    orderBumpText: payload.orderBumpText || "",
    orderBumpValueCents: normalizeCents(payload.orderBumpValueCents),
    orderBumpDescription: payload.orderBumpDescription || "",
    orderBumpOfferText: payload.orderBumpOfferText || "",
    orderBumpMediaUrl: payload.orderBumpMediaUrl || "",
    orderBumpMediaCaption: payload.orderBumpMediaCaption || "",
    orderBumpAcceptButtonText: payload.orderBumpAcceptButtonText || "Sim, adicionar",
    orderBumpDeclineButtonText: payload.orderBumpDeclineButtonText || "Não, continuar sem adicional",
    now
  });

  createEvent({
    type: "plan_created",
    planId: result.lastInsertRowid,
    message: `Plano criado: ${payload.name || "Novo plano"}`
  });

  return getPlan(result.lastInsertRowid);
}

function updatePlan(id, payload) {
  const current = getPlan(id);
  if (!current) return null;

  const next = {
    id,
    name: payload.name ?? current.name,
    valueCents: normalizeCents(payload.valueCents, current.valueCents),
    duration: payload.duration ?? current.duration,
    description: payload.description ?? current.description,
    deliveryLink: payload.deliveryLink ?? current.deliveryLink,
    isActive: boolToInt(payload.isActive ?? current.isActive),
    orderBumpEnabled: boolToInt(payload.orderBumpEnabled ?? current.orderBumpEnabled),
    orderBumpName: payload.orderBumpName ?? current.orderBumpName,
    orderBumpText: payload.orderBumpText ?? current.orderBumpText,
    orderBumpValueCents: normalizeCents(payload.orderBumpValueCents, current.orderBumpValueCents),
    orderBumpDescription: payload.orderBumpDescription ?? current.orderBumpDescription,
    orderBumpOfferText: payload.orderBumpOfferText ?? current.orderBumpOfferText,
    orderBumpMediaUrl: payload.orderBumpMediaUrl ?? current.orderBumpMediaUrl,
    orderBumpMediaCaption: payload.orderBumpMediaCaption ?? current.orderBumpMediaCaption,
    orderBumpAcceptButtonText: payload.orderBumpAcceptButtonText ?? current.orderBumpAcceptButtonText,
    orderBumpDeclineButtonText: payload.orderBumpDeclineButtonText ?? current.orderBumpDeclineButtonText,
    now: nowIso()
  };

  db.prepare(`
    UPDATE plans
    SET name = @name,
        value_cents = @valueCents,
        duration = @duration,
        description = @description,
        delivery_link = @deliveryLink,
        is_active = @isActive,
        order_bump_enabled = @orderBumpEnabled,
        order_bump_name = @orderBumpName,
        order_bump_text = @orderBumpText,
        order_bump_value_cents = @orderBumpValueCents,
        order_bump_description = @orderBumpDescription,
        order_bump_offer_text = @orderBumpOfferText,
        order_bump_media_url = @orderBumpMediaUrl,
        order_bump_media_caption = @orderBumpMediaCaption,
        order_bump_media_url = @orderBumpMediaUrl,
        order_bump_media_caption = @orderBumpMediaCaption,
        order_bump_accept_button_text = @orderBumpAcceptButtonText,
        order_bump_decline_button_text = @orderBumpDeclineButtonText,
        updated_at = @now
    WHERE id = @id
  `).run(next);

  createEvent({
    type: "plan_updated",
    planId: id,
    message: `Plano atualizado: ${next.name}`
  });

  return getPlan(id);
}

function listRemarketingMessages() {
  return db.prepare(`
    SELECT remarketing_messages.*,
           plans.name AS suggested_plan_name
    FROM remarketing_messages
    LEFT JOIN plans ON plans.id = remarketing_messages.suggested_plan_id
    ORDER BY delay_minutes ASC, id ASC
  `).all().map(mapRemarketingMessage);
}

function getRemarketingMessage(id) {
  return mapRemarketingMessage(db.prepare(`
    SELECT remarketing_messages.*,
           plans.name AS suggested_plan_name
    FROM remarketing_messages
    LEFT JOIN plans ON plans.id = remarketing_messages.suggested_plan_id
    WHERE remarketing_messages.id = ?
  `).get(id));
}

function createRemarketingMessage(payload) {
  const now = nowIso();
  const result = db.prepare(`
    INSERT INTO remarketing_messages (
      title, message_type, text, delay_minutes, discount_percent, offer_text, suggested_plan_id, is_active, media_url,
      created_at, updated_at
    )
    VALUES (
      @title, @messageType, @text, @delayMinutes, @discountPercent, @offerText, @suggestedPlanId, @isActive, @mediaUrl,
      @now, @now
    )
  `).run({
    title: payload.title || "Nova mensagem",
    messageType: payload.messageType || "recuperar_plano",
    text: payload.text || "",
    delayMinutes: Math.max(1, Number(payload.delayMinutes || 5)),
    discountPercent: normalizePercent(payload.discountPercent),
    offerText: payload.offerText || "",
    suggestedPlanId: payload.suggestedPlanId || null,
    isActive: boolToInt(payload.isActive ?? true),
    mediaUrl: payload.mediaUrl || "",
    now
  });

  refreshAllLeadNextMessages();
  createEvent({
    type: "remarketing_message_created",
    message: `Mensagem de remarketing criada: ${payload.title || "Nova mensagem"}`
  });

  return getRemarketingMessage(result.lastInsertRowid);
}

function updateRemarketingMessage(id, payload) {
  const current = getRemarketingMessage(id);
  if (!current) return null;

  const next = {
    id,
    title: payload.title ?? current.title,
    messageType: payload.messageType ?? current.messageType,
    text: payload.text ?? current.text,
    delayMinutes: Math.max(1, Number(payload.delayMinutes ?? current.delayMinutes)),
    discountPercent: normalizePercent(payload.discountPercent, current.discountPercent),
    offerText: payload.offerText ?? current.offerText,
    suggestedPlanId: payload.suggestedPlanId === undefined ? current.suggestedPlanId : (payload.suggestedPlanId || null),
    isActive: boolToInt(payload.isActive ?? current.isActive),
    mediaUrl: payload.mediaUrl ?? current.mediaUrl,
    now: nowIso()
  };

  db.prepare(`
    UPDATE remarketing_messages
    SET title = @title,
        message_type = @messageType,
        text = @text,
        delay_minutes = @delayMinutes,
        discount_percent = @discountPercent,
        offer_text = @offerText,
        suggested_plan_id = @suggestedPlanId,
        is_active = @isActive,
        media_url = @mediaUrl,
        updated_at = @now
    WHERE id = @id
  `).run(next);

  refreshAllLeadNextMessages();
  createEvent({
    type: "remarketing_message_updated",
    message: `Mensagem de remarketing atualizada: ${next.title}`
  });

  return getRemarketingMessage(id);
}

function leadSelectSql(whereClause = "") {
  return `
    SELECT leads.*,
           plans.name AS selected_plan_name,
           plans.value_cents AS selected_plan_catalog_value_cents
    FROM leads
    LEFT JOIN plans ON plans.id = leads.selected_plan_id
    ${whereClause}
  `;
}

function listLeads() {
  return db.prepare(`
    ${leadSelectSql()}
    ORDER BY datetime(leads.updated_at) DESC, leads.id DESC
  `).all().map(mapLead);
}

function getLead(id) {
  return mapLead(db.prepare(`${leadSelectSql("WHERE leads.id = ?")}`).get(id));
}

function getLeadByChatId(chatId) {
  return mapLead(db.prepare(`${leadSelectSql("WHERE leads.chat_id = ?")}`).get(String(chatId)));
}

function createLead(payload) {
  const now = nowIso();
  const result = db.prepare(`
    INSERT INTO leads (
      name, username, chat_id, selected_plan_id, selected_plan_value_cents,
      order_bump_offered, order_bump_accepted, order_bump_name, order_bump_value_cents,
      final_value_cents, payment_status, status, temperature, source,
      last_interaction_at, next_message_at, notes, remarketing_paused,
      paid_at, created_at, updated_at
    )
    VALUES (
      @name, @username, @chatId, @selectedPlanId, @selectedPlanValueCents,
      @orderBumpOffered, @orderBumpAccepted, @orderBumpName, @orderBumpValueCents,
      @finalValueCents, @paymentStatus, @status, @temperature, @source,
      @now, NULL, @notes, @remarketingPaused, @paidAt, @now, @now
    )
  `).run({
    name: payload.name || "Lead sem nome",
    username: payload.username || "",
    chatId: payload.chatId ? String(payload.chatId) : null,
    selectedPlanId: payload.selectedPlanId || null,
    selectedPlanValueCents: normalizeCents(payload.selectedPlanValueCents),
    orderBumpOffered: boolToInt(payload.orderBumpOffered),
    orderBumpAccepted: payload.orderBumpAccepted === undefined || payload.orderBumpAccepted === null
      ? null
      : boolToInt(payload.orderBumpAccepted),
    orderBumpName: payload.orderBumpName || "",
    orderBumpValueCents: normalizeCents(payload.orderBumpValueCents),
    finalValueCents: normalizeCents(payload.finalValueCents),
    paymentStatus: payload.paymentStatus || "",
    status: payload.status || "iniciou",
    temperature: payload.temperature || "morno",
    source: payload.source || "manual",
    notes: payload.notes || "",
    remarketingPaused: boolToInt(payload.remarketingPaused),
    paidAt: payload.paidAt || null,
    now
  });

  const lead = syncLeadNextMessage(result.lastInsertRowid);
  createEvent({
    type: "lead_created",
    leadId: lead.id,
    planId: lead.selectedPlanId,
    message: `Lead criado: ${lead.name}`
  });

  return lead;
}

function updateLead(id, payload) {
  const current = getLead(id);
  if (!current) return null;

  const nextStatus = payload.status ?? current.status;
  const remarketingPaused =
    payload.remarketingPaused !== undefined
      ? payload.remarketingPaused
      : nextStatus === "pausado"
        ? true
        : current.remarketingPaused;

  const next = {
    id,
    name: payload.name ?? current.name,
    username: payload.username ?? current.username,
    chatId: payload.chatId === undefined ? current.chatId : (payload.chatId ? String(payload.chatId) : null),
    selectedPlanId:
      payload.selectedPlanId === undefined ? current.selectedPlanId : (payload.selectedPlanId || null),
    selectedPlanValueCents: normalizeCents(payload.selectedPlanValueCents, current.selectedPlanValueCents),
    orderBumpOffered: boolToInt(payload.orderBumpOffered ?? current.orderBumpOffered),
    orderBumpAccepted: payload.orderBumpAccepted === undefined
      ? (current.orderBumpAccepted === null ? null : boolToInt(current.orderBumpAccepted))
      : (payload.orderBumpAccepted === null ? null : boolToInt(payload.orderBumpAccepted)),
    orderBumpName: payload.orderBumpName ?? current.orderBumpName,
    orderBumpValueCents: normalizeCents(payload.orderBumpValueCents, current.orderBumpValueCents),
    finalValueCents: normalizeCents(payload.finalValueCents, current.finalValueCents),
    paymentStatus: payload.paymentStatus ?? current.paymentStatus,
    status: nextStatus,
    temperature: payload.temperature ?? current.temperature,
    source: payload.source ?? current.source,
    lastInteractionAt: payload.lastInteractionAt ?? current.lastInteractionAt,
    notes: payload.notes ?? current.notes,
    remarketingPaused: boolToInt(remarketingPaused),
    paidAt: payload.paidAt === undefined ? current.paidAt : payload.paidAt,
    now: nowIso()
  };

  db.prepare(`
    UPDATE leads
    SET name = @name,
        username = @username,
        chat_id = @chatId,
        selected_plan_id = @selectedPlanId,
        selected_plan_value_cents = @selectedPlanValueCents,
        order_bump_offered = @orderBumpOffered,
        order_bump_accepted = @orderBumpAccepted,
        order_bump_name = @orderBumpName,
        order_bump_value_cents = @orderBumpValueCents,
        final_value_cents = @finalValueCents,
        payment_status = @paymentStatus,
        status = @status,
        temperature = @temperature,
        source = @source,
        last_interaction_at = @lastInteractionAt,
        notes = @notes,
        remarketing_paused = @remarketingPaused,
        paid_at = @paidAt,
        updated_at = @now
    WHERE id = @id
  `).run(next);

  const lead = syncLeadNextMessage(id);
  createEvent({
    type: "lead_updated",
    leadId: id,
    planId: lead.selectedPlanId,
    message: `Lead atualizado: ${lead.name}`
  });

  return lead;
}

function upsertLeadFromTelegram(from, chatId) {
  const existing = getLeadByChatId(chatId);
  const now = nowIso();
  const fullName = [from.first_name, from.last_name].filter(Boolean).join(" ");
  const name = fullName || from.username || "Lead Telegram";
  const username = from.username || "";

  if (existing) {
    const shouldKeepPaid = existing.status === "pagou";
    db.prepare(`
      UPDATE leads
      SET name = @name,
          username = @username,
          status = @status,
          remarketing_paused = @remarketingPaused,
          last_interaction_at = @now,
          updated_at = @now
      WHERE chat_id = @chatId
    `).run({
      name,
      username,
      status: shouldKeepPaid ? existing.status : "iniciou",
      remarketingPaused: shouldKeepPaid ? 1 : 0,
      chatId: String(chatId),
      now
    });
  } else {
    db.prepare(`
      INSERT INTO leads (
        name, username, chat_id, status, temperature, source,
        last_interaction_at, created_at, updated_at
      )
      VALUES (@name, @username, @chatId, 'iniciou', 'morno', 'telegram', @now, @now, @now)
    `).run({
      name,
      username,
      chatId: String(chatId),
      now
    });
  }

  const lead = syncLeadNextMessage(getLeadByChatId(chatId).id);
  createEvent({
    type: "telegram_start",
    leadId: lead.id,
    message: `Lead iniciou no Telegram: ${lead.name}`,
    metadata: { chatId: String(chatId), username }
  });

  return lead;
}

function selectPlanForLead(chatId, planId) {
  const lead = getLeadByChatId(chatId);
  const plan = getPlan(planId);
  if (!lead || !plan || !plan.isActive) return null;

  const now = nowIso();
  const hasOrderBump = plan.orderBumpEnabled && plan.orderBumpValueCents > 0;
  const orderBumpName = hasOrderBump ? (plan.orderBumpName || "Conteúdo Extra") : "";
  const orderBumpValueCents = hasOrderBump ? plan.orderBumpValueCents : 0;
  const finalValueCents = plan.valueCents;
  const paymentStatus = hasOrderBump ? "order_bump_oferecido" : "pagamento pendente";
  const status = hasOrderBump ? "escolheu plano" : "pagamento pendente";

  db.prepare(`
    UPDATE leads
    SET selected_plan_id = @planId,
        selected_plan_value_cents = @planValueCents,
        order_bump_offered = @orderBumpOffered,
        order_bump_accepted = @orderBumpAccepted,
        order_bump_name = @orderBumpName,
        order_bump_value_cents = @orderBumpValueCents,
        final_value_cents = @finalValueCents,
        payment_status = @paymentStatus,
        status = @status,
        temperature = 'quente',
        remarketing_paused = 0,
        last_interaction_at = @now,
        updated_at = @now
    WHERE id = @leadId
  `).run({
    leadId: lead.id,
    planId: plan.id,
    planValueCents: plan.valueCents,
    orderBumpOffered: boolToInt(hasOrderBump),
    orderBumpAccepted: hasOrderBump ? null : 0,
    orderBumpName,
    orderBumpValueCents,
    finalValueCents,
    paymentStatus,
    status,
    now
  });

  const updatedLead = syncLeadNextMessage(lead.id);
  createEvent({
    type: "plan_selected",
    leadId: lead.id,
    planId: plan.id,
    message: `${lead.name} escolheu o plano ${plan.name}.`
  });

  if (hasOrderBump) {
    createEvent({
      type: "order_bump_offered",
      leadId: lead.id,
      planId: plan.id,
      message: `Order bump oferecido para ${lead.name}: ${orderBumpName}.`,
      metadata: { orderBumpName, orderBumpValueCents }
    });
  } else {
    createEvent({
      type: "final_value_calculated",
      leadId: lead.id,
      planId: plan.id,
      message: `Valor final calculado para ${lead.name}: plano sem order bump.`,
      metadata: {
        planValueCents: plan.valueCents,
        orderBumpAccepted: false,
        finalValueCents
      }
    });

    createEvent({
      type: "lead_entered_payment_pending",
      leadId: lead.id,
      planId: plan.id,
      message: `${lead.name} entrou em pagamento pendente.`,
      metadata: { finalValueCents }
    });
  }

  return { lead: updatedLead, plan, requiresOrderBump: hasOrderBump };
}

function answerOrderBumpForLead(chatId, planId, accepted) {
  const lead = getLeadByChatId(chatId);
  const plan = getPlan(planId);
  if (!lead || !plan || !plan.isActive || lead.selectedPlanId !== plan.id || !plan.orderBumpEnabled) {
    return null;
  }

  const now = nowIso();
  const planValueCents = lead.selectedPlanValueCents || plan.valueCents;
  const orderBumpName = plan.orderBumpName || lead.orderBumpName || "Conteúdo Extra";
  const orderBumpValueCents = plan.orderBumpValueCents || lead.orderBumpValueCents || 0;
  const finalValueCents = planValueCents + (accepted ? orderBumpValueCents : 0);

  db.prepare(`
    UPDATE leads
    SET selected_plan_value_cents = @planValueCents,
        order_bump_offered = 1,
        order_bump_accepted = @orderBumpAccepted,
        order_bump_name = @orderBumpName,
        order_bump_value_cents = @orderBumpValueCents,
        final_value_cents = @finalValueCents,
        payment_status = 'pagamento pendente',
        status = 'pagamento pendente',
        temperature = 'quente',
        remarketing_paused = 0,
        last_interaction_at = @now,
        updated_at = @now
    WHERE id = @leadId
  `).run({
    leadId: lead.id,
    planValueCents,
    orderBumpAccepted: boolToInt(accepted),
    orderBumpName,
    orderBumpValueCents,
    finalValueCents,
    now
  });

  const updatedLead = syncLeadNextMessage(lead.id);
  createEvent({
    type: accepted ? "order_bump_accepted" : "order_bump_declined",
    leadId: lead.id,
    planId: plan.id,
    message: `${lead.name} ${accepted ? "aceitou" : "recusou"} o order bump ${orderBumpName}.`,
    metadata: { orderBumpName, orderBumpValueCents, finalValueCents }
  });

  createEvent({
    type: "final_value_calculated",
    leadId: lead.id,
    planId: plan.id,
    message: `Valor final calculado para ${lead.name}.`,
    metadata: {
      planValueCents,
      orderBumpAccepted: accepted,
      orderBumpValueCents: accepted ? orderBumpValueCents : 0,
      finalValueCents
    }
  });

  createEvent({
    type: "lead_entered_payment_pending",
    leadId: lead.id,
    planId: plan.id,
    message: `${lead.name} entrou em pagamento pendente.`,
    metadata: { finalValueCents }
  });

  return { lead: updatedLead, plan };
}

function markLeadPaid(id) {
  const lead = getLead(id);
  if (!lead) return null;

  const now = nowIso();
  db.prepare(`
    UPDATE leads
    SET status = 'pagou',
        payment_status = 'pago',
        remarketing_paused = 1,
        paid_at = COALESCE(paid_at, @now),
        next_message_at = NULL,
        updated_at = @now
    WHERE id = @id
  `).run({ id, now });

  const updatedLead = getLead(id);
  createEvent({
    type: "lead_marked_paid",
    leadId: id,
    planId: updatedLead.selectedPlanId,
    message: `Lead marcado como pago: ${updatedLead.name}`
  });

  return updatedLead;
}

function pauseRemarketing(id) {
  const lead = getLead(id);
  if (!lead) return null;

  db.prepare(`
    UPDATE leads
    SET status = 'pausado',
        remarketing_paused = 1,
        next_message_at = NULL,
        updated_at = @now
    WHERE id = @id
  `).run({ id, now: nowIso() });

  const updatedLead = getLead(id);
  createEvent({
    type: "remarketing_paused",
    leadId: id,
    planId: updatedLead.selectedPlanId,
    message: `Remarketing pausado para ${updatedLead.name}.`
  });

  return updatedLead;
}

function resumeRemarketing(id) {
  const lead = getLead(id);
  if (!lead || lead.status === "pagou") return null;

  db.prepare(`
    UPDATE leads
    SET status = CASE WHEN status = 'pausado' THEN 'remarketing' ELSE status END,
        remarketing_paused = 0,
        updated_at = @now
    WHERE id = @id
  `).run({ id, now: nowIso() });

  const updatedLead = syncLeadNextMessage(id);
  createEvent({
    type: "remarketing_resumed",
    leadId: id,
    planId: updatedLead.selectedPlanId,
    message: `Remarketing retomado para ${updatedLead.name}.`
  });

  return updatedLead;
}

function listEvents(limit = 100) {
  return db.prepare(`
    SELECT events.*,
           leads.name AS lead_name,
           plans.name AS plan_name
    FROM events
    LEFT JOIN leads ON leads.id = events.lead_id
    LEFT JOIN plans ON plans.id = events.plan_id
    ORDER BY datetime(events.created_at) DESC, events.id DESC
    LIMIT ?
  `).all(Number(limit)).map(mapEvent);
}

function createEvent({ type, leadId = null, planId = null, message = "", metadata = {} }) {
  db.prepare(`
    INSERT INTO events (type, lead_id, plan_id, message, metadata_json, created_at)
    VALUES (@type, @leadId, @planId, @message, @metadataJson, @now)
  `).run({
    type,
    leadId,
    planId,
    message,
    metadataJson: JSON.stringify(metadata || {}),
    now: nowIso()
  });
}

function canReceiveRemarketing(lead) {
  return lead && !lead.remarketingPaused && !["pagou", "perdido", "pausado"].includes(lead.status);
}

function messageAppliesToLead(message, lead) {
  const type = message?.messageType || "recuperar_plano";
  const hasSelectedPlan = Boolean(lead?.selectedPlanId);

  if (type === "sem_plano") return !hasSelectedPlan;
  if (["plano_alternativo", "downsell"].includes(type) && message?.suggestedPlanId) {
    return hasSelectedPlan && Number(message.suggestedPlanId) !== Number(lead.selectedPlanId);
  }
  if (["recuperar_plano", "plano_alternativo", "downsell", "ultima_chamada"].includes(type)) {
    return hasSelectedPlan;
  }

  return true;
}

function sentMessageIdsForLead(leadId) {
  return new Set(
    db.prepare(`
      SELECT message_id
      FROM sent_remarketing_messages
      WHERE lead_id = ?
    `).all(leadId).map((row) => row.message_id)
  );
}

function computeNextRemarketingAt(leadId) {
  const lead = getLead(leadId);
  if (!canReceiveRemarketing(lead)) return null;

  const sentIds = sentMessageIdsForLead(leadId);
  const activeMessages = listRemarketingMessages().filter((message) => (
    message.isActive &&
    !sentIds.has(message.id) &&
    messageAppliesToLead(message, lead)
  ));
  if (activeMessages.length === 0) return null;

  const baseDate = lead.lastInteractionAt || lead.createdAt;
  return activeMessages
    .map((message) => addMinutes(baseDate, message.delayMinutes))
    .sort((a, b) => new Date(a) - new Date(b))[0];
}

function syncLeadNextMessage(leadId) {
  const nextMessageAt = computeNextRemarketingAt(leadId);
  db.prepare(`
    UPDATE leads
    SET next_message_at = @nextMessageAt,
        updated_at = @now
    WHERE id = @leadId
  `).run({
    leadId,
    nextMessageAt,
    now: nowIso()
  });
  return getLead(leadId);
}

function refreshAllLeadNextMessages() {
  const ids = db.prepare("SELECT id FROM leads").all().map((row) => row.id);
  ids.forEach((id) => syncLeadNextMessage(id));
}

function getDueRemarketingCandidates(limit = 50, referenceDate = new Date()) {
  const nowTime = referenceDate.getTime();
  const rows = db.prepare(`
    SELECT leads.*,
           plans.name AS selected_plan_name,
           plans.value_cents AS selected_plan_catalog_value_cents,
           remarketing_messages.id AS message_id,
           remarketing_messages.title AS message_title,
           remarketing_messages.message_type AS message_type,
           remarketing_messages.text AS message_text,
           remarketing_messages.delay_minutes AS message_delay_minutes,
           remarketing_messages.discount_percent AS message_discount_percent,
           remarketing_messages.offer_text AS message_offer_text,
           remarketing_messages.suggested_plan_id AS message_suggested_plan_id,
           suggested_plans.name AS message_suggested_plan_name,
           suggested_plans.value_cents AS message_suggested_plan_value_cents,
           suggested_plans.duration AS message_suggested_plan_duration,
           remarketing_messages.media_url AS message_media_url
    FROM leads
    LEFT JOIN plans ON plans.id = leads.selected_plan_id
    JOIN remarketing_messages ON remarketing_messages.is_active = 1
    LEFT JOIN plans AS suggested_plans ON suggested_plans.id = remarketing_messages.suggested_plan_id
    LEFT JOIN sent_remarketing_messages
      ON sent_remarketing_messages.lead_id = leads.id
     AND sent_remarketing_messages.message_id = remarketing_messages.id
    WHERE sent_remarketing_messages.id IS NULL
      AND leads.remarketing_paused = 0
      AND leads.status NOT IN ('pagou', 'perdido', 'pausado')
  `).all();

  return rows
    .map((row) => {
      const lead = mapLead(row);
      const message = {
        id: row.message_id,
        title: row.message_title,
        messageType: row.message_type || "recuperar_plano",
        text: row.message_text,
        delayMinutes: row.message_delay_minutes,
        discountPercent: row.message_discount_percent,
        offerText: row.message_offer_text || "",
        suggestedPlanId: row.message_suggested_plan_id || null,
        suggestedPlanName: row.message_suggested_plan_name || "",
        suggestedPlan: row.message_suggested_plan_id
          ? {
              id: row.message_suggested_plan_id,
              name: row.message_suggested_plan_name || "",
              valueCents: row.message_suggested_plan_value_cents || 0,
              duration: row.message_suggested_plan_duration || ""
            }
          : null,
        mediaUrl: row.message_media_url
      };

      return {
        lead,
        message,
        dueAt: addMinutes(lead.lastInteractionAt || lead.createdAt, row.message_delay_minutes)
      };
    })
    .filter((candidate) => messageAppliesToLead(candidate.message, candidate.lead))
    .filter((candidate) => new Date(candidate.dueAt).getTime() <= nowTime)
    .sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt))
    .slice(0, Number(limit));
}

function markRemarketingSent(leadId, messageId, deliveryStatus = "sent") {
  const now = nowIso();
  const changes = db.prepare(`
    INSERT OR IGNORE INTO sent_remarketing_messages (
      lead_id, message_id, sent_at, delivery_status, created_at
    )
    VALUES (@leadId, @messageId, @now, @deliveryStatus, @now)
  `).run({ leadId, messageId, deliveryStatus, now }).changes;

  if (changes > 0) {
    const lead = getLead(leadId);
    if (lead && !["pagou", "perdido", "pausado"].includes(lead.status)) {
      db.prepare(`
        UPDATE leads
        SET status = 'remarketing',
            updated_at = @now
        WHERE id = @leadId
      `).run({ leadId, now });
    }
    syncLeadNextMessage(leadId);
  }

  return changes > 0;
}

function buildNextDispatches(limit = 8) {
  const now = Date.now();
  const rows = db.prepare(`
    SELECT leads.id AS lead_id,
           leads.name AS lead_name,
           leads.chat_id,
           leads.created_at AS lead_created_at,
           leads.last_interaction_at,
           leads.selected_plan_id,
           leads.status,
           remarketing_messages.id AS message_id,
           remarketing_messages.title AS message_title,
           remarketing_messages.message_type,
           remarketing_messages.suggested_plan_id,
           remarketing_messages.delay_minutes
    FROM leads
    JOIN remarketing_messages ON remarketing_messages.is_active = 1
    LEFT JOIN sent_remarketing_messages
      ON sent_remarketing_messages.lead_id = leads.id
     AND sent_remarketing_messages.message_id = remarketing_messages.id
    WHERE sent_remarketing_messages.id IS NULL
      AND leads.remarketing_paused = 0
      AND leads.status NOT IN ('pagou', 'perdido', 'pausado')
  `).all();

  return rows
    .filter((row) => messageAppliesToLead(
      {
        messageType: row.message_type || "recuperar_plano",
        suggestedPlanId: row.suggested_plan_id || null
      },
      { selectedPlanId: row.selected_plan_id }
    ))
    .map((row) => {
      const dueAt = addMinutes(row.last_interaction_at || row.lead_created_at, row.delay_minutes);
      return {
        leadId: row.lead_id,
        leadName: row.lead_name,
        chatId: row.chat_id,
        status: row.status,
        messageId: row.message_id,
        messageTitle: row.message_title,
        dueAt,
        isDue: new Date(dueAt).getTime() <= now
      };
    })
    .sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt))
    .slice(0, Number(limit));
}

function getDashboard() {
  const count = (sql, params = []) => db.prepare(sql).get(...params).total;
  return {
    totalLeads: count("SELECT COUNT(*) AS total FROM leads"),
    hotLeads: count("SELECT COUNT(*) AS total FROM leads WHERE temperature = 'quente'"),
    remarketingLeads: count("SELECT COUNT(*) AS total FROM leads WHERE status = 'remarketing'"),
    paidLeads: count("SELECT COUNT(*) AS total FROM leads WHERE status = 'pagou'"),
    activePlans: count("SELECT COUNT(*) AS total FROM plans WHERE is_active = 1"),
    messagesSent:
      count("SELECT COUNT(*) AS total FROM sent_remarketing_messages") +
      count("SELECT COUNT(*) AS total FROM events WHERE type IN ('manual_message_sent', 'post_purchase_sent', 'post_purchase_simulated')"),
    nextDispatches: buildNextDispatches(8)
  };
}

function buildLeadsCsv() {
  const headers = [
    "id",
    "nome",
    "username",
    "chat_id",
    "plano",
    "valor_plano",
    "order_bump_oferecido",
    "order_bump_aceito",
    "order_bump_nome",
    "order_bump_valor",
    "valor_final",
    "status_pagamento",
    "status",
    "temperatura",
    "origem",
    "ultima_interacao",
    "proxima_mensagem",
    "remarketing_pausado",
    "observacoes"
  ];

  const rows = listLeads().map((lead) => [
    lead.id,
    lead.name,
    lead.username,
    lead.chatId,
    lead.selectedPlan?.name || "",
    lead.selectedPlanValueCents,
    lead.orderBumpOffered ? "sim" : "não",
    lead.orderBumpAccepted === null ? "" : (lead.orderBumpAccepted ? "sim" : "não"),
    lead.orderBumpName,
    lead.orderBumpValueCents,
    lead.finalValueCents,
    lead.paymentStatus,
    lead.status,
    lead.temperature,
    lead.source,
    lead.lastInteractionAt,
    lead.nextMessageAt,
    lead.remarketingPaused ? "sim" : "não",
    lead.notes
  ]);

  return [headers, ...rows].map((row) => row.map(csvEscape).join(",")).join("\n");
}

module.exports = {
  answerOrderBumpForLead,
  buildLeadsCsv,
  createEvent,
  createLead,
  createPlan,
  createRemarketingMessage,
  getDashboard,
  getDueRemarketingCandidates,
  getLead,
  getLeadByChatId,
  getPlan,
  getSettings,
  listEvents,
  listLeads,
  listPlans,
  listRemarketingMessages,
  markLeadPaid,
  markRemarketingSent,
  messageAppliesToLead,
  pauseRemarketing,
  refreshAllLeadNextMessages,
  resumeRemarketing,
  selectPlanForLead,
  syncLeadNextMessage,
  updateLead,
  updatePlan,
  updateRemarketingMessage,
  updateSettings,
  upsertLeadFromTelegram
};
