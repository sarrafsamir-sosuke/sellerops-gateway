require("dotenv").config();

const { db, databaseFile } = require("./db");
const { refreshAllLeadNextMessages } = require("./store");

function minutesAgo(minutes) {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString();
}

function runSeed() {
  db.exec(`
    DELETE FROM sent_remarketing_messages;
    DELETE FROM events;
    DELETE FROM leads;
    DELETE FROM remarketing_messages;
    DELETE FROM plans;
    DELETE FROM settings;
    DELETE FROM sqlite_sequence WHERE name IN (
      'sent_remarketing_messages',
      'events',
      'leads',
      'remarketing_messages',
      'plans'
    );
  `);

  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO settings (
      id, operation_name, start_message, initial_media_url, sales_log_channel,
      support_message, payment_message, payment_pointer, post_purchase_message,
      post_purchase_button_text, post_purchase_button_url, post_purchase_support_note,
      created_at, updated_at
    )
    VALUES (
      1, @operationName, @startMessage, @initialMediaUrl, @salesLogChannel,
      @supportMessage, @paymentMessage, @paymentPointer, @postPurchaseMessage,
      @postPurchaseButtonText, @postPurchaseButtonUrl, @postPurchaseSupportNote,
      @now, @now
    )
  `).run({
    operationName: "SellerOps Gateway Demo",
    startMessage: [
      "Bem-vindo ao atendimento automático da SellerOps.",
      "Escolha um acesso abaixo para receber as instruções de pagamento."
    ].join("\n"),
    initialMediaUrl: "https://placehold.co/900x500/eef4ff/2563eb?text=SellerOps+Gateway",
    salesLogChannel: "@canal_vendas_demo",
    supportMessage: "@suporte_sellerops",
    paymentMessage: [
      "Pedido final:",
      "",
      "Plano: {plan_name}",
      "Valor do plano: {plan_value}",
      "Duração: {plan_duration}",
      "",
      "Order bump: {order_bump_status}",
      "Adicional: {order_bump_name} {order_bump_value}",
      "",
      "Total: {final_value}",
      "",
      "Pague via Pix Copia e Cola:",
      "",
      "{payment_pointer}",
      "",
      "Toque na chave Pix acima para copiá-la.",
      "Após o pagamento, clique no botão abaixo para verificar o status.",
      "",
      "Suporte: {support}"
    ].join("\n"),
    paymentPointer: "00020126580014br.gov.bcb.pix0136pix-fake-sellerops-demo",
    postPurchaseMessage: "Pagamento confirmado. Obrigado pela compra!",
    postPurchaseButtonText: "Acessar área de membros",
    postPurchaseButtonUrl: "https://t.me/+linkvipdemo",
    postPurchaseSupportNote: "Se o acesso não abrir, fale com @suporte_sellerops.",
    now
  });

  const insertPlan = db.prepare(`
    INSERT INTO plans (
      name, value_cents, duration, description, delivery_link, is_active,
      order_bump_enabled, order_bump_name, order_bump_text, order_bump_value_cents,
      order_bump_description, order_bump_offer_text, order_bump_accept_button_text,
      order_bump_decline_button_text, created_at, updated_at
    )
    VALUES (
      @name, @valueCents, @duration, @description, @deliveryLink, @isActive,
      @orderBumpEnabled, @orderBumpName, @orderBumpText, @orderBumpValueCents,
      @orderBumpDescription, @orderBumpOfferText, @orderBumpAcceptButtonText,
      @orderBumpDeclineButtonText, @createdAt, @updatedAt
    )
  `);

  insertPlan.run({
    name: "Acesso Mensal",
    valueCents: 2990,
    duration: "30 dias",
    description: "Plano de entrada para acessar a área de membros por um mês.",
    deliveryLink: "https://t.me/+vipmensaldemo",
    isActive: 1,
    orderBumpEnabled: 1,
    orderBumpName: "Conteúdo Extra",
    orderBumpText: "Adicionar Pack Especial com conteúdo extra.",
    orderBumpValueCents: 1990,
    orderBumpDescription: "Material complementar entregue junto do acesso principal.",
    orderBumpOfferText: "Antes de finalizar, você quer adicionar o Conteúdo Extra por apenas R$19,90?",
    orderBumpAcceptButtonText: "Sim, adicionar por R$19,90",
    orderBumpDeclineButtonText: "Não, continuar sem adicional",
    createdAt: minutesAgo(240),
    updatedAt: now
  });

  insertPlan.run({
    name: "Acesso Trimestral",
    valueCents: 6990,
    duration: "90 dias",
    description: "Plano recomendado para leads quentes com melhor custo-benefício.",
    deliveryLink: "https://t.me/+viptrimestraldemo",
    isActive: 1,
    orderBumpEnabled: 1,
    orderBumpName: "Pack Especial",
    orderBumpText: "Adicionar Pack Especial com checklist premium.",
    orderBumpValueCents: 1990,
    orderBumpDescription: "Checklist e material extra liberados no pós-compra.",
    orderBumpOfferText: "Antes de finalizar, você quer adicionar o Pack Especial por apenas R$19,90?",
    orderBumpAcceptButtonText: "Sim, adicionar por R$19,90",
    orderBumpDeclineButtonText: "Não, continuar sem adicional",
    createdAt: minutesAgo(230),
    updatedAt: now
  });

  insertPlan.run({
    name: "Acesso Vitalício",
    valueCents: 14990,
    duration: "Vitalício",
    description: "Oferta principal para demonstrar ticket maior no funil.",
    deliveryLink: "https://t.me/+vipanualdemo",
    isActive: 1,
    orderBumpEnabled: 0,
    orderBumpName: "",
    orderBumpText: "",
    orderBumpValueCents: 0,
    orderBumpDescription: "",
    orderBumpOfferText: "",
    orderBumpAcceptButtonText: "Sim, adicionar",
    orderBumpDeclineButtonText: "Não, continuar sem adicional",
    createdAt: minutesAgo(220),
    updatedAt: now
  });

  const insertRemarketing = db.prepare(`
    INSERT INTO remarketing_messages (
      title, message_type, text, delay_minutes, discount_percent, offer_text, suggested_plan_id, is_active, media_url,
      created_at, updated_at
    )
    VALUES (
      @title, @messageType, @text, @delayMinutes, @discountPercent, @offerText, @suggestedPlanId, @isActive, @mediaUrl,
      @createdAt, @updatedAt
    )
  `);

  [
    {
      title: "Sem plano - lembrete",
      messageType: "sem_plano",
      text: "Vi que você iniciou o atendimento, mas ainda não escolheu um plano. Posso te mostrar a melhor opção para começar hoje?",
      delayMinutes: 1,
      discountPercent: 0,
      offerText: "Presets: teste em 1 minuto; produção sugerida em 4 horas.",
      suggestedPlanId: 1
    },
    {
      title: "Plano escolhido - lembrete",
      messageType: "recuperar_plano",
      text: "Vi que você escolheu o plano {plan_name}, mas ainda não finalizou o pagamento. Seu acesso ainda está reservado por enquanto.",
      delayMinutes: 2,
      discountPercent: 0,
      offerText: "Recupera lead que escolheu plano e ainda não pagou.",
      suggestedPlanId: null
    },
    {
      title: "Sem plano - oferta sugerida",
      messageType: "sem_plano",
      text: "Temos uma condição especial disponível agora. O plano {offer_name} pode ser uma boa opção para você começar com acesso imediato.",
      delayMinutes: 3,
      discountPercent: 5,
      offerText: "Oferta sugerida para quem iniciou e não escolheu plano.",
      suggestedPlanId: 1
    },
    {
      title: "Plano escolhido - desconto 5%",
      messageType: "recuperar_plano",
      text: "Liberei uma condição melhor para você finalizar agora: {discount}% de desconto no plano {plan_name}. O valor promocional fica {promo_value}.",
      delayMinutes: 4,
      discountPercent: 5,
      offerText: "Primeira oferta progressiva para pagamento pendente.",
      suggestedPlanId: null
    },
    {
      title: "Downsell - alternativa acessível",
      messageType: "downsell",
      text: "Se o {plan_name} não encaixou agora, tenho uma opção mais acessível para você começar: {offer_name} por {promo_value}.",
      delayMinutes: 5,
      discountPercent: 10,
      offerText: "Oferece plano alternativo mais barato.",
      suggestedPlanId: 1
    },
    {
      title: "Plano escolhido - desconto 10%",
      messageType: "recuperar_plano",
      text: "Última chance de garantir o {plan_name} com {discount}% de desconto. Se quiser finalizar, é só seguir com o pagamento abaixo.",
      delayMinutes: 6,
      discountPercent: 10,
      offerText: "Segunda oferta progressiva para pagamento pendente.",
      suggestedPlanId: null
    },
    {
      title: "Plano escolhido - última chamada",
      messageType: "ultima_chamada",
      text: "Pra te ajudar a entrar hoje, liberei uma condição especial de {discount}% no {plan_name}. Essa oferta pode sair do ar a qualquer momento.",
      delayMinutes: 8,
      discountPercent: 15,
      offerText: "Última chamada comercial.",
      suggestedPlanId: null
    },
    {
      title: "Sem plano - encerramento",
      messageType: "sem_plano",
      text: "Encerrando por aqui. Se quiser retomar depois, é só mandar /start novamente.",
      delayMinutes: 5,
      discountPercent: 0,
      offerText: "Mensagem final para lead sem plano.",
      suggestedPlanId: null
    }
  ].forEach((message) => {
    insertRemarketing.run({
      ...message,
      isActive: 1,
      mediaUrl: "",
      createdAt: minutesAgo(210),
      updatedAt: now
    });
  });

  const insertLead = db.prepare(`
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
      @lastInteractionAt, NULL, @notes, @remarketingPaused,
      @paidAt, @createdAt, @updatedAt
    )
  `);

  insertLead.run({
    name: "Ana Martins",
    username: "ana_demo",
    chatId: "1001001001",
    selectedPlanId: 1,
    selectedPlanValueCents: 2990,
    orderBumpOffered: 1,
    orderBumpAccepted: 1,
    orderBumpName: "Conteúdo Extra",
    orderBumpValueCents: 1990,
    finalValueCents: 4980,
    paymentStatus: "pagamento pendente",
    status: "pagamento pendente",
    temperature: "quente",
    source: "demo",
    lastInteractionAt: minutesAgo(0),
    notes: "Escolheu mensal, aceitou Order Bump e recebeu chave Pix.",
    remarketingPaused: 0,
    paidAt: null,
    createdAt: minutesAgo(1),
    updatedAt: minutesAgo(0)
  });

  insertLead.run({
    name: "Bruno Costa",
    username: "bruno_vip",
    chatId: "1001001002",
    selectedPlanId: 2,
    selectedPlanValueCents: 6990,
    orderBumpOffered: 1,
    orderBumpAccepted: 0,
    orderBumpName: "Pack Especial",
    orderBumpValueCents: 1990,
    finalValueCents: 6990,
    paymentStatus: "pago",
    status: "pagou",
    temperature: "quente",
    source: "demo",
    lastInteractionAt: minutesAgo(45),
    notes: "Pagamento manual confirmado.",
    remarketingPaused: 1,
    paidAt: minutesAgo(44),
    createdAt: minutesAgo(80),
    updatedAt: minutesAgo(44)
  });

  insertLead.run({
    name: "Carla Nunes",
    username: "carla_ops",
    chatId: "1001001003",
    selectedPlanId: 1,
    selectedPlanValueCents: 2990,
    orderBumpOffered: 1,
    orderBumpAccepted: 0,
    orderBumpName: "Conteúdo Extra",
    orderBumpValueCents: 1990,
    finalValueCents: 2990,
    paymentStatus: "pagamento pendente",
    status: "remarketing",
    temperature: "morno",
    source: "demo",
    lastInteractionAt: minutesAgo(0),
    notes: "Recebeu duas mensagens, ainda sem pagamento.",
    remarketingPaused: 0,
    paidAt: null,
    createdAt: minutesAgo(35),
    updatedAt: minutesAgo(0)
  });

  insertLead.run({
    name: "Diego Lima",
    username: "diego_lima",
    chatId: "1001001004",
    selectedPlanId: null,
    selectedPlanValueCents: 0,
    orderBumpOffered: 0,
    orderBumpAccepted: null,
    orderBumpName: "",
    orderBumpValueCents: 0,
    finalValueCents: 0,
    paymentStatus: "",
    status: "pausado",
    temperature: "frio",
    source: "manual",
    lastInteractionAt: minutesAgo(90),
    notes: "Pediu para não receber novas mensagens por enquanto.",
    remarketingPaused: 1,
    paidAt: null,
    createdAt: minutesAgo(120),
    updatedAt: minutesAgo(90)
  });

  insertLead.run({
    name: "Elisa Rocha",
    username: "elisa_rocha",
    chatId: "1001001005",
    selectedPlanId: null,
    selectedPlanValueCents: 0,
    orderBumpOffered: 0,
    orderBumpAccepted: null,
    orderBumpName: "",
    orderBumpValueCents: 0,
    finalValueCents: 0,
    paymentStatus: "",
    status: "iniciou",
    temperature: "morno",
    source: "demo",
    lastInteractionAt: minutesAgo(0),
    notes: "Lead novo, aguardando primeira mensagem.",
    remarketingPaused: 0,
    paidAt: null,
    createdAt: minutesAgo(0),
    updatedAt: minutesAgo(0)
  });

  db.prepare(`
    INSERT INTO sent_remarketing_messages (
      lead_id, message_id, sent_at, delivery_status, created_at
    )
    VALUES
      (3, 2, @sentOne, 'simulated', @sentOne),
      (3, 4, @sentTwo, 'simulated', @sentTwo)
  `).run({
    sentOne: minutesAgo(28),
    sentTwo: minutesAgo(23)
  });

  const insertEvent = db.prepare(`
    INSERT INTO events (type, lead_id, plan_id, message, metadata_json, created_at)
    VALUES (@type, @leadId, @planId, @message, @metadataJson, @createdAt)
  `);

  [
    {
      type: "seed_created",
      leadId: null,
      planId: null,
      message: "Seed inicial criado.",
      metadataJson: "{}",
      createdAt: now
    },
    {
      type: "lead_marked_paid",
      leadId: 2,
      planId: 2,
      message: "Bruno Costa marcado como pago.",
      metadataJson: '{"source":"seed"}',
      createdAt: minutesAgo(44)
    },
    {
      type: "remarketing_message_sent",
      leadId: 3,
      planId: 1,
      message: "Mensagem \"Plano escolhido - desconto 5%\" enviada para Carla Nunes.",
      metadataJson: '{"deliveryStatus":"simulated"}',
      createdAt: minutesAgo(23)
    }
  ].forEach((event) => insertEvent.run(event));

  refreshAllLeadNextMessages();
}

runSeed();

console.log("Seed concluido.");
console.log(`Banco SQLite: ${databaseFile}`);
