import {
  BadgeCheck,
  Bot,
  CheckCircle2,
  CreditCard,
  Download,
  Flame,
  GitBranch,
  LayoutDashboard,
  ListChecks,
  Megaphone,
  MessageSquare,
  Moon,
  Package,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Search,
  Send,
  Sun,
  Users,
  Zap
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "./api";

const navigation = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "bot", label: "Bot", icon: Bot },
  { id: "plans", label: "Planos", icon: Package },
  { id: "payment", label: "Pagamento", icon: CreditCard },
  { id: "postPurchase", label: "Pós-compra", icon: BadgeCheck },
  { id: "remarketing", label: "Remarketing", icon: Megaphone },
  { id: "leads", label: "Leads", icon: Users },
  { id: "flow", label: "Fluxo", icon: GitBranch },
  { id: "events", label: "Eventos", icon: ListChecks }
];

const statusOptions = [
  "iniciou",
  "escolheu plano",
  "pagamento pendente",
  "pagou",
  "remarketing",
  "perdido",
  "pausado"
];

const temperatureOptions = ["quente", "morno", "frio"];

const defaultPlanDraft = {
  name: "",
  value: "49.00",
  duration: "30 dias",
  description: "",
  deliveryLink: "",
  isActive: true,
  orderBumpEnabled: false,
  orderBumpName: "Conteúdo Extra",
  orderBumpText: "",
  orderBumpValue: "19.00",
  orderBumpDescription: "",
  orderBumpOfferText: "",
  orderBumpMediaUrl: "",
  orderBumpMediaCaption: "",
  orderBumpAcceptButtonText: "Sim, adicionar por R$19,90",
  orderBumpDeclineButtonText: "Não, continuar sem adicional"
};

const remarketingTypeOptions = [
  { value: "sem_plano", label: "Lead sem plano" },
  { value: "recuperar_plano", label: "Recuperar plano escolhido" },
  { value: "plano_alternativo", label: "Plano alternativo" },
  { value: "downsell", label: "Downsell" },
  { value: "ultima_chamada", label: "Última chamada" }
];

const defaultRemarketingDraft = {
  title: "",
  messageType: "recuperar_plano",
  text: "",
  delayMinutes: 5,
  discountPercent: 0,
  offerText: "",
  suggestedPlanId: "",
  isActive: true,
  mediaUrl: ""
};

const remarketingVariables = [
  "{first_name}",
  "{username}",
  "{plan_name}",
  "{plan_value}",
  "{plan_duration}",
  "{discount}",
  "{promo_value}",
  "{offer_name}",
  "{final_value}",
  "{order_bump_name}",
  "{order_bump_value}",
  "{payment_pointer}",
  "{support}"
];

function money(valueCents) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(Number(valueCents || 0) / 100);
}

function formatDate(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function centsToValue(valueCents) {
  return (Number(valueCents || 0) / 100).toFixed(2);
}

function valueToCents(value) {
  const normalized = String(value || "0").replace(",", ".");
  const numeric = Number(normalized);
  return Number.isFinite(numeric) ? Math.round(numeric * 100) : 0;
}

function cleanValue(value, fallback = "") {
  if (value === undefined || value === null) return fallback;
  const text = String(value);
  if (["undefined", "null"].includes(text.trim().toLowerCase())) return fallback;
  return text;
}

function replaceTemplate(template, settings, plan) {
  const values = {
    plan_name: plan?.name || "VIP Mensal",
    plan_value: money(plan?.valueCents || 4900),
    plan_duration: plan?.duration || "30 dias",
    order_bump_name: plan?.orderBumpName || "Conteúdo Extra",
    order_bump_value: money(plan?.orderBumpValueCents || 0),
    order_bump_status: plan?.orderBumpEnabled ? "Aceito ou recusado no bot" : "Não oferecido",
    final_value: money((plan?.valueCents || 4900) + (plan?.orderBumpEnabled ? (plan?.orderBumpValueCents || 0) : 0)),
    payment_pointer: settings?.paymentPointer || "pix-fake@sellerops.local",
    support: settings?.supportMessage || "@suporte"
  };

  return String(template || "").replace(/\{([a-z_]+)\}/gi, (_, key) => cleanValue(values[key]));
}

function planPayload(draft) {
  return {
    name: draft.name,
    valueCents: valueToCents(draft.value),
    duration: draft.duration,
    description: draft.description,
    deliveryLink: draft.deliveryLink,
    isActive: Boolean(draft.isActive),
    orderBumpEnabled: Boolean(draft.orderBumpEnabled),
    orderBumpName: draft.orderBumpName,
    orderBumpText: draft.orderBumpText,
    orderBumpValueCents: valueToCents(draft.orderBumpValue),
    orderBumpDescription: draft.orderBumpDescription,
    orderBumpOfferText: draft.orderBumpOfferText,
    orderBumpMediaUrl: draft.orderBumpMediaUrl,
    orderBumpMediaCaption: draft.orderBumpMediaCaption,
    orderBumpAcceptButtonText: draft.orderBumpAcceptButtonText,
    orderBumpDeclineButtonText: draft.orderBumpDeclineButtonText
  };
}

function percent(value, total) {
  if (!total) return "0%";
  return `${Math.round((Number(value || 0) / Number(total || 1)) * 100)}%`;
}

function formatDelay(minutes) {
  const total = Number(minutes || 0);
  if (!total) return "0 min";
  if (total < 60) return `${total} min`;
  const hours = total / 60;
  if (Number.isInteger(hours) && hours < 24) return `${total} min (${hours}h)`;
  if (Number.isInteger(hours / 24)) return `${total} min (${hours / 24}d)`;
  return `${total} min (${hours.toFixed(1)}h)`;
}

function remarketingTypeLabel(type) {
  return remarketingTypeOptions.find((option) => option.value === type)?.label || "Recuperar plano escolhido";
}

function messageAppliesToLead(message, lead) {
  const type = message?.messageType || "recuperar_plano";
  const hasPlan = Boolean(lead?.selectedPlanId);
  if (type === "sem_plano") return !hasPlan;
  if (["plano_alternativo", "downsell"].includes(type) && message?.suggestedPlanId) {
    return hasPlan && Number(message.suggestedPlanId) !== Number(lead.selectedPlanId);
  }
  if (["recuperar_plano", "plano_alternativo", "downsell", "ultima_chamada"].includes(type)) return hasPlan;
  return true;
}

function calculatePromo(baseValueCents, discountPercent) {
  const base = Number(baseValueCents || 0);
  const discount = Math.max(0, Number(discountPercent || 0));
  return Math.max(0, Math.round(base * (100 - discount) / 100));
}

function messagePromoPreview(message, plans, fallbackPlan) {
  const suggested = plans.find((plan) => plan.id === Number(message?.suggestedPlanId)) || fallbackPlan || plans[0];
  const base = suggested?.valueCents || 0;
  return {
    offerName: suggested?.name || "Plano sugerido",
    baseValueCents: base,
    promoValueCents: calculatePromo(base, message?.discountPercent)
  };
}

function leadRecoveryOffer(lead, messages, plans) {
  const message = [...messages]
    .filter((item) => item.isActive && messageAppliesToLead(item, lead))
    .sort((a, b) => Number(a.delayMinutes || 0) - Number(b.delayMinutes || 0))[0];
  if (!message) return null;

  const suggested = plans.find((plan) => plan.id === Number(message.suggestedPlanId));
  const useSuggested = (!lead.selectedPlanId || ["downsell", "plano_alternativo"].includes(message.messageType)) && suggested;
  const baseValueCents = useSuggested
    ? suggested.valueCents
    : (lead.finalValueCents || lead.selectedPlanValueCents || lead.selectedPlan?.valueCents || 0);

  return {
    messageTitle: message.title,
    discountPercent: Number(message.discountPercent || 0),
    promoValueCents: calculatePromo(baseValueCents, message.discountPercent),
    offerName: useSuggested ? suggested.name : (lead.selectedPlan?.name || "Plano escolhido")
  };
}

function statusClass(status) {
  const tones = {
    iniciou: "border-blue/20 bg-blueSoft text-blue",
    "escolheu plano": "border-blue/20 bg-blueSoft text-blue",
    "pagamento pendente": "border-amber/20 bg-amber/10 text-amber",
    pagou: "border-green/20 bg-green/10 text-green",
    remarketing: "border-cyan/20 bg-cyan/10 text-cyan",
    perdido: "border-red/20 bg-red/10 text-red",
    pausado: "border-line bg-panelSoft text-muted"
  };
  return tones[status] || "border-line bg-panelSoft text-muted";
}

function temperatureClass(temperature) {
  const tones = {
    quente: "border-red/20 bg-red/10 text-red",
    morno: "border-amber/20 bg-amber/10 text-amber",
    frio: "border-blue/20 bg-blueSoft text-blue"
  };
  return tones[temperature] || "border-line bg-panelSoft text-muted";
}

function StatusBadge({ value }) {
  return <span className={`badge ${statusClass(value)}`}>{value || "-"}</span>;
}

function TemperatureBadge({ value }) {
  return <span className={`badge ${temperatureClass(value)}`}>{value || "-"}</span>;
}

function orderBumpLabel(lead) {
  if (!lead.orderBumpOffered) return "Não oferecido";
  if (lead.orderBumpAccepted === true) return "Aceito";
  if (lead.orderBumpAccepted === false) return "Recusado";
  return "Aguardando";
}

function App() {
  const [activePage, setActivePage] = useState("dashboard");
  const [theme, setTheme] = useState(() => localStorage.getItem("sellerops-theme") || "light");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [data, setData] = useState({
    dashboard: null,
    settings: null,
    plans: [],
    remarketingMessages: [],
    leads: [],
    events: []
  });

  const loadData = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const [dashboard, settings, plans, remarketingMessages, leads, events] = await Promise.all([
        api.dashboard(),
        api.settings(),
        api.plans(),
        api.remarketingMessages(),
        api.leads(),
        api.events()
      ]);

      setData({ dashboard, settings, plans, remarketingMessages, leads, events });
      if (quiet) setToast("Dados atualizados.");
    } catch (error) {
      setToast(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.body.dataset.theme = theme;
    localStorage.setItem("sellerops-theme", theme);
  }, [theme]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function mutate(action, successMessage) {
    setBusy(true);
    try {
      const result = await action();
      setToast(successMessage || "Alteracao salva.");
      await loadData(true);
      return result;
    } catch (error) {
      setToast(error.message);
      return null;
    } finally {
      setBusy(false);
    }
  }

  const page = {
    dashboard: (
      <DashboardPage dashboard={data.dashboard} leads={data.leads} plans={data.plans} settings={data.settings} />
    ),
    bot: (
      <BotSettingsPage settings={data.settings} busy={busy} onSave={(body) => mutate(() => api.updateSettings(body), "Bot atualizado.")} />
    ),
    plans: (
      <PlansPage
        plans={data.plans}
        busy={busy}
        onCreate={(body) => mutate(() => api.createPlan(body), "Plano criado.")}
        onSave={(id, body) => mutate(() => api.updatePlan(id, body), "Plano salvo.")}
      />
    ),
    payment: (
      <PaymentPage
        settings={data.settings}
        plans={data.plans}
        busy={busy}
        onSave={(body) => mutate(() => api.updateSettings(body), "Mensagem de pagamento salva.")}
      />
    ),
    postPurchase: (
      <PostPurchasePage
        settings={data.settings}
        busy={busy}
        onSave={(body) => mutate(() => api.updateSettings(body), "Pós-compra salvo.")}
      />
    ),
    remarketing: (
      <RemarketingPage
        messages={data.remarketingMessages}
        leads={data.leads}
        plans={data.plans}
        events={data.events}
        busy={busy}
        onCreate={(body) => mutate(() => api.createRemarketingMessage(body), "Mensagem criada.")}
        onRun={() => mutate(() => api.runRemarketing(), "Worker executado.")}
        onSave={(id, body) => mutate(() => api.updateRemarketingMessage(id, body), "Mensagem salva.")}
      />
    ),
    leads: (
      <LeadsPage
        leads={data.leads}
        messages={data.remarketingMessages}
        plans={data.plans}
        busy={busy}
        onUpdate={(id, body) => mutate(() => api.updateLead(id, body), "Lead atualizado.")}
        onPaid={(id) => mutate(() => api.markLeadPaid(id), "Lead marcado como pago.")}
        onPause={(id) => mutate(() => api.pauseRemarketing(id), "Remarketing pausado.")}
        onResume={(id) => mutate(() => api.resumeRemarketing(id), "Remarketing retomado.")}
        onSend={(id, text) => mutate(() => api.sendLeadMessage(id, text), "Mensagem enviada ou simulada.")}
      />
    ),
    flow: <FlowPage />,
    events: <EventsPage events={data.events} />
  }[activePage];

  return (
    <div className="min-h-screen bg-ink text-text">
      <div className="flex min-h-screen">
        <aside className="hidden w-72 shrink-0 border-r border-line bg-panel px-4 py-5 lg:block">
          <Brand settings={data.settings} />
          <nav className="mt-8 space-y-1">
            {navigation.map((item) => (
              <NavButton
                key={item.id}
                item={item}
                active={activePage === item.id}
                onClick={() => setActivePage(item.id)}
              />
            ))}
          </nav>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="sticky top-0 z-10 border-b border-line bg-panel/90 px-4 py-4 backdrop-blur lg:px-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="lg:hidden">
                  <Brand settings={data.settings} compact />
                </div>
                <h1 className="mt-2 text-2xl font-semibold lg:mt-0">
                  {navigation.find((item) => item.id === activePage)?.label}
                </h1>
                <p className="mt-1 text-sm text-muted">
                  {data.settings?.operationName || "SellerOps Bot Manager"} · Gateway Telegram
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`badge gap-2 ${data.settings?.botTokenConfigured ? "border-green/20 bg-green/10 text-green" : "border-amber/20 bg-amber/10 text-amber"}`}>
                  <Radio className="h-4 w-4 text-green" />
                  {data.settings?.botTokenConfigured ? "Token configurado" : "Token ausente"}
                </span>
                <button
                  className="btn"
                  onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                  title={theme === "dark" ? "Usar modo claro" : "Usar modo escuro"}
                >
                  {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  {theme === "dark" ? "Claro" : "Escuro"}
                </button>
                <button className="btn" onClick={() => loadData(true)} disabled={busy}>
                  <RefreshCw className="h-4 w-4" />
                  Atualizar
                </button>
              </div>
            </div>
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1 lg:hidden">
              {navigation.map((item) => (
                <button
                  key={item.id}
                  className={`btn whitespace-nowrap ${activePage === item.id ? "btn-primary" : ""}`}
                  onClick={() => setActivePage(item.id)}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </button>
              ))}
            </div>
          </header>

          <div className="px-4 py-6 lg:px-8">
            {toast && (
              <div className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-blue/20 bg-blueSoft px-4 py-3 text-sm text-blue">
                <span>{toast}</span>
                <button className="text-text" onClick={() => setToast("")}>
                  Fechar
                </button>
              </div>
            )}
            {loading ? <LoadingState /> : page}
          </div>
        </main>
      </div>
    </div>
  );
}

function Brand({ settings, compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-blue bg-blue text-white shadow-sm shadow-blue/20">
        <Bot className="h-6 w-6" />
      </div>
      <div className="min-w-0">
        <p className={`${compact ? "text-base" : "text-lg"} truncate font-semibold tracking-tight`}>SellerOps</p>
        <p className="truncate text-xs font-medium text-muted">{settings?.operationName || "Bot Manager"}</p>
      </div>
    </div>
  );
}

function NavButton({ item, active, onClick }) {
  return (
    <button
      className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-semibold transition ${
        active ? "bg-blue text-white shadow-sm shadow-blue/20" : "text-muted hover:bg-blueSoft hover:text-blue"
      }`}
      onClick={onClick}
    >
      <item.icon className="h-4 w-4 shrink-0" />
      <span className="truncate">{item.label}</span>
    </button>
  );
}

function LoadingState() {
  return (
    <div className="panel flex min-h-96 items-center justify-center">
      <div className="flex items-center gap-3 text-muted">
        <RefreshCw className="h-5 w-5 animate-spin" />
        Carregando dados
      </div>
    </div>
  );
}

function Section({ title, actions, children }) {
  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      className={`btn ${checked ? "border-blue bg-blueSoft text-blue" : ""}`}
      onClick={() => onChange(!checked)}
    >
      {checked ? <CheckCircle2 className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
      {label}
    </button>
  );
}

function DashboardPage({ dashboard, leads, plans, settings }) {
  const totalLeads = dashboard?.totalLeads || 0;
  const paidLeads = dashboard?.paidLeads || 0;
  const pendingLeads = leads.filter((lead) => lead.status === "pagamento pendente").length;
  const conversion = percent(paidLeads, totalLeads);
  const metrics = [
    { label: "Leads captados", value: totalLeads, icon: Users, color: "text-blue", helper: "Base ativa do funil" },
    { label: "Pagamentos pendentes", value: pendingLeads, icon: CreditCard, color: "text-amber", helper: "Aguardando confirmação" },
    { label: "Em remarketing", value: dashboard?.remarketingLeads || 0, icon: Megaphone, color: "text-cyan", helper: "Na esteira automática" },
    { label: "Planos ativos", value: dashboard?.activePlans || 0, icon: Package, color: "text-blue", helper: "Ofertas publicadas" },
    { label: "Mensagens enviadas", value: dashboard?.messagesSent || 0, icon: MessageSquare, color: "text-green", helper: "Bot, manual e automações" },
    { label: "Conversão estimada", value: conversion, icon: Zap, color: "text-blue", helper: `${paidLeads} pagos de ${totalLeads} leads` }
  ];

  return (
    <div className="space-y-8">
      <div className="panel overflow-hidden p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-blue">Operação em tempo real</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-text">Gateway de vendas Telegram pronto para demonstração</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
              Painel, bot, planos, pagamento manual, Order Bump, remarketing e pós-compra organizados para a prévia comercial.
            </p>
          </div>
          <div className="grid min-w-64 grid-cols-2 gap-3">
            <div className="rounded-lg border border-blue/15 bg-blueSoft p-3">
              <p className="text-xs font-semibold uppercase text-blue">Token</p>
              <p className="mt-1 text-lg font-semibold">{settings?.botTokenConfigured ? "Configurado" : "Ausente"}</p>
            </div>
            <div className="rounded-lg border border-green/15 bg-green/10 p-3">
              <p className="text-xs font-semibold uppercase text-green">Worker</p>
              <p className="mt-1 text-lg font-semibold">Ativo</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map((metric) => (
          <div key={metric.label} className="panel p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-muted">{metric.label}</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight">{metric.value}</p>
                <p className="mt-2 text-xs text-muted">{metric.helper}</p>
              </div>
              <div className="rounded-lg border border-line bg-panelSoft p-2">
                <metric.icon className={`h-5 w-5 ${metric.color}`} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Section title="Próximos disparos">
          <div className="panel overflow-hidden">
            <Table
              headers={["Lead", "Mensagem", "Horário", "Estado"]}
              rows={(dashboard?.nextDispatches || []).map((item) => [
                item.leadName,
                item.messageTitle,
                formatDate(item.dueAt),
                <span className={`badge ${item.isDue ? "border-amber/20 bg-amber/10 text-amber" : "border-blue/20 bg-blueSoft text-blue"}`}>
                  {item.isDue ? "Pronto" : "Agendado"}
                </span>
              ])}
              empty="Sem disparos programados."
            />
          </div>
        </Section>

        <Section title="Operação">
          <div className="panel p-4">
            <div className="space-y-4">
              <DashboardLine label="Leads ativos" value={leads.filter((lead) => !["pagou", "perdido"].includes(lead.status)).length} />
              <DashboardLine label="Planos publicados" value={plans.filter((plan) => plan.isActive).length} />
              <DashboardLine label="Pausados" value={leads.filter((lead) => lead.remarketingPaused).length} />
              <DashboardLine label="Pendentes" value={leads.filter((lead) => lead.status === "pagamento pendente").length} />
              <DashboardLine label="Conversão" value={conversion} />
            </div>
          </div>
        </Section>
      </div>
    </div>
  );
}

function DashboardLine({ label, value }) {
  return (
    <div className="flex items-center justify-between border-b border-line pb-3 last:border-0 last:pb-0">
      <span className="text-sm text-muted">{label}</span>
      <span className="text-lg font-semibold">{value}</span>
    </div>
  );
}

function BotSettingsPage({ settings, busy, onSave }) {
  const [form, setForm] = useState(settings || {});

  useEffect(() => {
    setForm(settings || {});
  }, [settings]);

  return (
    <Section
      title="Configurações do bot"
      actions={
        <button className="btn btn-primary" onClick={() => onSave(form)} disabled={busy}>
          <Save className="h-4 w-4" />
          Salvar
        </button>
      }
    >
      <div className="panel grid gap-5 p-5 lg:grid-cols-2">
        <Field label="Nome da operação">
          <input className="field" value={form.operationName || ""} onChange={(event) => setForm({ ...form, operationName: event.target.value })} />
        </Field>
        <Field label="Token do bot">
          <input className="field" value={settings?.botTokenConfigured ? "Configurado via .env" : "Ausente no .env"} readOnly />
        </Field>
        <Field label="Mídia inicial opcional">
          <input className="field" value={form.initialMediaUrl || ""} onChange={(event) => setForm({ ...form, initialMediaUrl: event.target.value })} />
        </Field>
        <Field label="Mídia 2 da sequência /start">
          <input className="field" value={form.initialMediaUrl2 || ""} onChange={(event) => setForm({ ...form, initialMediaUrl2: event.target.value })} />
        </Field>
        <Field label="Mídia 3 da sequência /start">
          <input className="field" value={form.initialMediaUrl3 || ""} onChange={(event) => setForm({ ...form, initialMediaUrl3: event.target.value })} />
        </Field>
        <Field label="Grupo/canal de registro">
          <input className="field" value={form.salesLogChannel || ""} onChange={(event) => setForm({ ...form, salesLogChannel: event.target.value })} />
        </Field>
        <div className="lg:col-span-2">
          <Field label="Título da oferta /welcome">
            <input className="field" value={form.welcomeTitle || ""} onChange={(event) => setForm({ ...form, welcomeTitle: event.target.value })} />
          </Field>
          <Field label="Persona / nome da operação">
            <input className="field" value={form.welcomePersona || ""} onChange={(event) => setForm({ ...form, welcomePersona: event.target.value })} />
          </Field>
          <Field label="Texto de boas-vindas">
            <textarea className="field min-h-24" value={form.welcomeText || ""} onChange={(event) => setForm({ ...form, welcomeText: event.target.value })} />
          </Field>
          <Field label="Texto antes dos planos">
            <textarea className="field min-h-24" value={form.beforePlansText || ""} onChange={(event) => setForm({ ...form, beforePlansText: event.target.value })} />
          </Field>
          <Field label="CTA principal">
            <input className="field" value={form.ctaMain || ""} onChange={(event) => setForm({ ...form, ctaMain: event.target.value })} />
          </Field>
          <Field label="Mensagem inicial após /start (fallback)">
            <textarea className="field min-h-36" value={form.startMessage || ""} onChange={(event) => setForm({ ...form, startMessage: event.target.value })} />
          </Field>
        </div>
        <div className="lg:col-span-2">
          <Field label="Mensagem de suporte">
            <textarea className="field min-h-24" value={form.supportMessage || ""} onChange={(event) => setForm({ ...form, supportMessage: event.target.value })} />
          </Field>
        </div>
      </div>
    </Section>
  );
}

function PlansPage({ plans, busy, onCreate, onSave }) {
  const [drafts, setDrafts] = useState({});
  const [newPlan, setNewPlan] = useState(defaultPlanDraft);

  useEffect(() => {
    setDrafts(
      Object.fromEntries(
        plans.map((plan) => [
          plan.id,
          {
            ...plan,
            value: centsToValue(plan.valueCents),
            orderBumpName: plan.orderBumpName || "Conteúdo Extra",
            orderBumpValue: centsToValue(plan.orderBumpValueCents),
            orderBumpOfferText: plan.orderBumpOfferText || "",
            orderBumpMediaUrl: plan.orderBumpMediaUrl || "",
            orderBumpMediaCaption: plan.orderBumpMediaCaption || "",
            orderBumpAcceptButtonText: plan.orderBumpAcceptButtonText || "Sim, adicionar",
            orderBumpDeclineButtonText: plan.orderBumpDeclineButtonText || "Não, continuar sem adicional"
          }
        ])
      )
    );
  }, [plans]);

  async function create() {
    const result = await onCreate(planPayload(newPlan));
    if (result) setNewPlan(defaultPlanDraft);
  }

  return (
    <div className="space-y-8">
      <Section
        title="Novo plano"
        actions={
          <button className="btn btn-primary" onClick={create} disabled={busy}>
            <Plus className="h-4 w-4" />
            Criar
          </button>
        }
      >
        <PlanForm draft={newPlan} onChange={setNewPlan} />
      </Section>

      <Section title="Planos cadastrados">
        <div className="grid gap-4 xl:grid-cols-2">
          {plans.map((plan) => (
            <div key={plan.id} className="panel p-5">
              <div className="mb-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-semibold tracking-tight">{plan.name}</h3>
                    <p className="mt-1 text-sm text-muted">{plan.duration} · {plan.deliveryLink || "Sem link de entrega"}</p>
                  </div>
                  <span className={`badge ${plan.isActive ? "border-green/20 bg-green/10 text-green" : "border-line bg-panelSoft text-muted"}`}>
                    {plan.isActive ? "Ativo" : "Inativo"}
                  </span>
                </div>
                <div className="rounded-lg border border-line bg-panelSoft p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Valor do checkout</p>
                  <p className="mt-1 text-3xl font-semibold tracking-tight">{money(plan.valueCents)}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className={`badge ${plan.orderBumpEnabled ? "border-blue/20 bg-blueSoft text-blue" : "border-line bg-panel text-muted"}`}>
                      Order bump {plan.orderBumpEnabled ? "ativo" : "inativo"}
                    </span>
                    {plan.orderBumpEnabled ? <span className="badge border-green/20 bg-green/10 text-green">{plan.orderBumpName || "Adicional"} + {money(plan.orderBumpValueCents)}</span> : null}
                    {plan.orderBumpEnabled ? <span className="badge border-blue/20 bg-panel text-blue">Total {money(plan.valueCents + plan.orderBumpValueCents)}</span> : null}
                  </div>
                </div>
              </div>
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Configuração</p>
                  <p className="text-sm text-muted">{plan.description || "Sem descrição cadastrada."}</p>
                </div>
                <button className="btn" onClick={() => onSave(plan.id, planPayload(drafts[plan.id]))} disabled={busy || !drafts[plan.id]}>
                  <Save className="h-4 w-4" />
                  Salvar
                </button>
              </div>
              {drafts[plan.id] ? (
                <PlanForm
                  framed={false}
                  draft={drafts[plan.id]}
                  onChange={(next) => setDrafts({ ...drafts, [plan.id]: next })}
                />
              ) : null}
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}

function PlanForm({ draft, onChange, framed = true }) {
  const update = (key, value) => onChange({ ...draft, [key]: value });

  return (
    <div className={`${framed ? "panel p-5" : ""} grid gap-4 lg:grid-cols-2`}>
      <Field label="Nome">
        <input className="field" value={draft.name || ""} onChange={(event) => update("name", event.target.value)} />
      </Field>
      <Field label="Valor">
        <input className="field" inputMode="decimal" value={draft.value || ""} onChange={(event) => update("value", event.target.value)} />
      </Field>
      <Field label="Duração">
        <input className="field" value={draft.duration || ""} onChange={(event) => update("duration", event.target.value)} />
      </Field>
      <Field label="Link do entregável">
        <input className="field" value={draft.deliveryLink || ""} onChange={(event) => update("deliveryLink", event.target.value)} />
      </Field>
      <div className="lg:col-span-2">
        <Field label="Descrição">
          <textarea className="field min-h-24" value={draft.description || ""} onChange={(event) => update("description", event.target.value)} />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2 lg:col-span-2">
        <Toggle checked={Boolean(draft.isActive)} onChange={(value) => update("isActive", value)} label={draft.isActive ? "Ativo" : "Inativo"} />
        <Toggle checked={Boolean(draft.orderBumpEnabled)} onChange={(value) => update("orderBumpEnabled", value)} label="Order bump" />
      </div>
      {draft.orderBumpEnabled ? (
        <>
          <Field label="Nome do order bump">
            <input className="field" value={draft.orderBumpName || ""} onChange={(event) => update("orderBumpName", event.target.value)} />
          </Field>
          <Field label="Valor do order bump">
            <input className="field" inputMode="decimal" value={draft.orderBumpValue || ""} onChange={(event) => update("orderBumpValue", event.target.value)} />
          </Field>
          <Field label="Texto do order bump">
            <input className="field" value={draft.orderBumpText || ""} onChange={(event) => update("orderBumpText", event.target.value)} />
          </Field>
          <Field label="Mídia do order bump (opcional)">
            <input className="field" value={draft.orderBumpMediaUrl || ""} onChange={(event) => update("orderBumpMediaUrl", event.target.value)} />
          </Field>
          <Field label="Legenda da mídia do order bump">
            <input className="field" value={draft.orderBumpMediaCaption || ""} onChange={(event) => update("orderBumpMediaCaption", event.target.value)} />
          </Field>
          <Field label="Mensagem da oferta no bot">
            <input className="field" value={draft.orderBumpOfferText || ""} onChange={(event) => update("orderBumpOfferText", event.target.value)} />
          </Field>
          <Field label="Botão aceitar">
            <input className="field" value={draft.orderBumpAcceptButtonText || ""} onChange={(event) => update("orderBumpAcceptButtonText", event.target.value)} />
          </Field>
          <Field label="Botão recusar">
            <input className="field" value={draft.orderBumpDeclineButtonText || ""} onChange={(event) => update("orderBumpDeclineButtonText", event.target.value)} />
          </Field>
          <div className="lg:col-span-2">
            <Field label="Descrição do Order Bump">
              <textarea className="field min-h-20" value={draft.orderBumpDescription || ""} onChange={(event) => update("orderBumpDescription", event.target.value)} />
            </Field>
          </div>
        </>
      ) : null}
    </div>
  );
}

function PaymentPage({ settings, plans, busy, onSave }) {
  const [form, setForm] = useState(settings || {});
  const activePlan = plans.find((plan) => plan.isActive) || plans[0];
  const preview = replaceTemplate(form.paymentMessage, { ...settings, ...form }, activePlan);

  useEffect(() => {
    setForm(settings || {});
  }, [settings]);

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_0.8fr]">
      <Section
        title="Mensagem de pagamento"
        actions={
          <button className="btn btn-primary" onClick={() => onSave(form)} disabled={busy}>
            <Save className="h-4 w-4" />
            Salvar
          </button>
        }
      >
        <div className="panel space-y-5 p-5">
          <Field label="Pix copia e cola manual">
            <input className="field" value={form.paymentPointer || ""} onChange={(event) => setForm({ ...form, paymentPointer: event.target.value })} />
          </Field>
          <Field label="Template">
            <textarea className="field min-h-96" value={form.paymentMessage || ""} onChange={(event) => setForm({ ...form, paymentMessage: event.target.value })} />
          </Field>
          <div className="flex flex-wrap gap-2">
            {["{plan_name}", "{plan_value}", "{plan_duration}", "{order_bump_name}", "{order_bump_value}", "{order_bump_status}", "{final_value}", "{payment_pointer}", "{support}"].map((tag) => (
              <span key={tag} className="badge">{tag}</span>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Preview">
        <pre className="panel min-h-96 whitespace-pre-wrap p-5 text-sm leading-6 text-text">{preview}</pre>
      </Section>
    </div>
  );
}

function PostPurchasePage({ settings, busy, onSave }) {
  const [form, setForm] = useState(settings || {});

  useEffect(() => {
    setForm(settings || {});
  }, [settings]);

  return (
    <Section
      title="Pós-compra"
      actions={
        <button className="btn btn-primary" onClick={() => onSave(form)} disabled={busy}>
          <Save className="h-4 w-4" />
          Salvar
        </button>
      }
    >
      <div className="panel grid gap-5 p-5 lg:grid-cols-2">
        <div className="lg:col-span-2">
          <Field label="Mensagem de agradecimento">
            <textarea className="field min-h-36" value={form.postPurchaseMessage || ""} onChange={(event) => setForm({ ...form, postPurchaseMessage: event.target.value })} />
          </Field>
        </div>
        <Field label="Botão/link de acesso">
          <input className="field" value={form.postPurchaseButtonText || ""} onChange={(event) => setForm({ ...form, postPurchaseButtonText: event.target.value })} />
        </Field>
        <Field label="Link do entregável/VIP">
          <input className="field" value={form.postPurchaseButtonUrl || ""} onChange={(event) => setForm({ ...form, postPurchaseButtonUrl: event.target.value })} />
        </Field>
        <div className="lg:col-span-2">
          <Field label="Observação de suporte">
            <textarea className="field min-h-24" value={form.postPurchaseSupportNote || ""} onChange={(event) => setForm({ ...form, postPurchaseSupportNote: event.target.value })} />
          </Field>
        </div>
      </div>
    </Section>
  );
}

function RemarketingPage({ messages, leads, plans, events, busy, onCreate, onRun, onSave }) {
  const [drafts, setDrafts] = useState({});
  const [newMessage, setNewMessage] = useState(defaultRemarketingDraft);
  const eligibleLeads = leads.filter((lead) => !lead.remarketingPaused && !["pagou", "perdido", "pausado"].includes(lead.status)).length;
  const activeMessages = messages.filter((message) => message.isActive).length;
  const nextDispatchAt = leads
    .map((lead) => lead.nextMessageAt)
    .filter(Boolean)
    .sort((a, b) => new Date(a) - new Date(b))[0];
  const lastRemarketingEvent = events.find((event) => event.type === "remarketing_message_sent");

  useEffect(() => {
    setDrafts(Object.fromEntries(messages.map((message) => [message.id, {
      ...message,
      suggestedPlanId: message.suggestedPlanId || ""
    }])));
  }, [messages]);

  async function create() {
    const result = await onCreate({
      ...newMessage,
      suggestedPlanId: newMessage.suggestedPlanId || null
    });
    if (result) setNewMessage(defaultRemarketingDraft);
  }

  return (
    <div className="space-y-8">
      <div className="grid gap-4 md:grid-cols-3">
        <div className="panel p-5">
          <p className="text-sm font-medium text-muted">Leads elegíveis</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight">{eligibleLeads}</p>
          <p className="mt-2 text-xs text-muted">Não pagos, não pausados e ainda no funil.</p>
        </div>
        <div className="panel p-5">
          <p className="text-sm font-medium text-muted">Mensagens ativas</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight">{activeMessages}</p>
          <p className="mt-2 text-xs text-muted">Sequência automática publicada.</p>
        </div>
        <div className="panel p-5">
          <p className="text-sm font-medium text-muted">Próxima execução</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight">{nextDispatchAt ? formatDate(nextDispatchAt) : "-"}</p>
          <p className="mt-2 text-xs text-muted">Worker local checa a fila a cada 60s.</p>
        </div>
        <div className="panel p-5 md:col-span-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-semibold text-text">Intervalos em minutos, prontos para horas em produção</p>
              <p className="mt-1 text-sm text-muted">Use 1, 2 e 3 minutos para teste rápido. Para produção: 240 = 4h, 300 = 5h, 720 = 12h, 1440 = 24h.</p>
            </div>
            <div className="text-sm text-muted">
              Última execução: <span className="font-semibold text-text">{lastRemarketingEvent ? formatDate(lastRemarketingEvent.createdAt) : "-"}</span>
            </div>
          </div>
        </div>
      </div>

      <Section title="Esteira de Remarketing/Downsell">
        <div className="panel p-5">
          <div className="grid gap-4 lg:grid-cols-4">
            {messages.map((message, index) => {
              const preview = messagePromoPreview(message, plans);
              return (
                <div key={message.id} className="relative rounded-lg border border-line bg-panelSoft p-4">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="badge border-blue/20 bg-blueSoft text-blue">{index + 1}</span>
                    <span className={`badge ${message.isActive ? "border-green/20 bg-green/10 text-green" : "border-line bg-panel text-muted"}`}>
                      {message.isActive ? "Ativa" : "Inativa"}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold">{message.title}</h3>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-blue">{remarketingTypeLabel(message.messageType)}</p>
                  <p className="mt-2 min-h-16 text-sm leading-6 text-muted">{message.text}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="badge">{formatDelay(message.delayMinutes)}</span>
                    <span className="badge border-amber/20 bg-amber/10 text-amber">{message.discountPercent}% off</span>
                    <span className="badge border-green/20 bg-green/10 text-green">Promo {money(preview.promoValueCents)}</span>
                    {preview.offerName ? <span className="badge border-blue/20 bg-blueSoft text-blue">{preview.offerName}</span> : null}
                  </div>
                  {message.offerText ? <p className="mt-3 text-xs leading-5 text-muted">Nota interna: {message.offerText}</p> : null}
                </div>
              );
            })}
          </div>
        </div>
      </Section>

      <Section
        title="Nova mensagem da sequência"
        actions={
          <>
            <button className="btn" onClick={onRun} disabled={busy}>
              <Play className="h-4 w-4" />
              Rodar agora
            </button>
            <button className="btn btn-primary" onClick={create} disabled={busy}>
              <Plus className="h-4 w-4" />
              Criar
            </button>
          </>
        }
      >
        <RemarketingForm draft={newMessage} plans={plans} onChange={setNewMessage} />
      </Section>

      <Section title="Mensagens cadastradas">
        <div className="grid gap-4 xl:grid-cols-2">
          {messages.map((message) => (
            <div key={message.id} className="panel p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-semibold">{message.title}</h3>
                  <p className="text-sm text-muted">{remarketingTypeLabel(message.messageType)} · {formatDelay(message.delayMinutes)} · {message.discountPercent}% off</p>
                </div>
                <button className="btn" onClick={() => onSave(message.id, {
                  ...drafts[message.id],
                  suggestedPlanId: drafts[message.id]?.suggestedPlanId || null
                })} disabled={busy || !drafts[message.id]}>
                  <Save className="h-4 w-4" />
                  Salvar
                </button>
              </div>
              {drafts[message.id] ? (
                <RemarketingForm
                  framed={false}
                  draft={drafts[message.id]}
                  plans={plans}
                  onChange={(next) => setDrafts({ ...drafts, [message.id]: next })}
                />
              ) : null}
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}

function RemarketingForm({ draft, plans, onChange, framed = true }) {
  const update = (key, value) => onChange({ ...draft, [key]: value });
  const preview = messagePromoPreview(draft, plans);

  return (
    <div className={`${framed ? "panel p-5" : ""} grid gap-4 lg:grid-cols-2`}>
      <Field label="Título interno">
        <input className="field" value={draft.title || ""} onChange={(event) => update("title", event.target.value)} />
      </Field>
      <Field label="Tipo da mensagem">
        <select className="field" value={draft.messageType || "recuperar_plano"} onChange={(event) => update("messageType", event.target.value)}>
          {remarketingTypeOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </Field>
      <Field label="Delay em minutos">
        <input className="field" type="number" min="1" value={draft.delayMinutes || 1} onChange={(event) => update("delayMinutes", Number(event.target.value))} />
        <div className="mt-2 flex flex-wrap gap-2">
          {[1, 2, 3, 240, 300, 720, 1440].map((minutes) => (
            <button key={minutes} type="button" className="badge hover:border-blue hover:text-blue" onClick={() => update("delayMinutes", minutes)}>
              {formatDelay(minutes)}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Teste: 1, 2 e 3 minutos. Produção: 240 = 4h, 300 = 5h, 720 = 12h, 1440 = 24h.</p>
      </Field>
      <Field label="Desconto aplicado">
        <input className="field" type="number" min="0" value={draft.discountPercent || 0} onChange={(event) => update("discountPercent", Number(event.target.value))} />
        <p className="mt-2 text-xs text-muted">Valor promocional estimado: <span className="font-semibold text-text">{money(preview.promoValueCents)}</span></p>
      </Field>
      <Field label="Plano/oferta sugerida">
        <select
          className="field"
          value={draft.suggestedPlanId || ""}
          onChange={(event) => update("suggestedPlanId", event.target.value ? Number(event.target.value) : "")}
        >
          <option value="">Sem plano sugerido</option>
          {plans.map((plan) => (
            <option key={plan.id} value={plan.id}>{plan.name}</option>
          ))}
        </select>
      </Field>
      <Field label="Mídia opcional">
        <input className="field" value={draft.mediaUrl || ""} onChange={(event) => update("mediaUrl", event.target.value)} />
      </Field>
      <Field label="Nota interna/admin">
        <input
          className="field"
          value={draft.offerText || ""}
          onChange={(event) => update("offerText", event.target.value)}
          placeholder="Ex: campanha de 4h, público quente, oferta alternativa"
        />
        <p className="mt-2 text-xs text-muted">Este campo aparece no painel. Ele não é enviado ao lead.</p>
      </Field>
      <div className="lg:col-span-2">
        <Field label="Texto enviado ao lead">
          <textarea className="field min-h-28" value={draft.text || ""} onChange={(event) => update("text", event.target.value)} />
        </Field>
        <p className="mt-2 rounded-md border border-amber/20 bg-amber/10 px-3 py-2 text-xs leading-5 text-amber">
          O texto enviado ao lead não deve conter delay, ambiente de produção, instruções de teste, placeholders ou qualquer informação interna.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {remarketingVariables.map((tag) => (
            <span key={tag} className="badge">{tag}</span>
          ))}
        </div>
      </div>
      <div className="lg:col-span-2">
        <Toggle checked={Boolean(draft.isActive)} onChange={(value) => update("isActive", value)} label={draft.isActive ? "Ativa" : "Inativa"} />
      </div>
    </div>
  );
}

function LeadsPage({ leads, messages, plans, busy, onUpdate, onPaid, onPause, onResume, onSend }) {
  const [query, setQuery] = useState("");
  const [manualMessages, setManualMessages] = useState({});

  const filteredLeads = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return leads;
    return leads.filter((lead) =>
      [lead.name, lead.username, lead.chatId, lead.status, lead.temperature]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalized))
    );
  }, [leads, query]);

  async function sendManual(lead) {
    const text = manualMessages[lead.id];
    if (!text) return;
    const result = await onSend(lead.id, text);
    if (result) setManualMessages({ ...manualMessages, [lead.id]: "" });
  }

  return (
    <Section
      title="Leads / Mailing"
      actions={
        <>
          <span className="badge border-blue/20 bg-blueSoft text-blue">{filteredLeads.length} leads</span>
          <a className="btn" href={api.exportCsvUrl}>
            <Download className="h-4 w-4" />
            CSV
          </a>
        </>
      }
    >
      <div className="panel p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            className="field pl-9"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar lead, username, chat_id ou status"
          />
        </div>
      </div>

      <div className="panel overflow-x-auto">
        <table className="min-w-[1180px] w-full text-left text-sm">
          <thead className="table-head">
            <tr>
              {["Lead", "Pedido", "Status", "Temp.", "Origem", "Próximo disparo", "Manual", "Ações"].map((header) => (
                <th key={header} className="px-4 py-3 font-semibold">{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredLeads.map((lead) => (
              <tr key={lead.id} className="table-row">
                <td className="px-4 py-3 align-top">
                  <div className="flex gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blueSoft text-sm font-semibold text-blue">
                      {String(lead.name || "?").slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold">{lead.name}</div>
                      <div className="text-xs text-muted">@{lead.username || "-"} / {lead.chatId || "sem chat_id"}</div>
                      <div className="mt-2 max-w-56 text-xs leading-5 text-muted">{lead.notes}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 align-top">
                  <div className="mb-2">
                    <StatusBadge value={lead.status} />
                  </div>
                  <select
                    className="field min-w-44"
                    value={lead.selectedPlanId || ""}
                    onChange={(event) => onUpdate(lead.id, { selectedPlanId: event.target.value ? Number(event.target.value) : null })}
                    disabled={busy}
                  >
                    <option value="">Sem plano</option>
                    {plans.map((plan) => (
                      <option key={plan.id} value={plan.id}>{plan.name}</option>
                    ))}
                  </select>
                  <div className="mt-3 space-y-1 text-xs text-muted">
                    {(() => {
                      const recovery = leadRecoveryOffer(lead, messages || [], plans);
                      return recovery ? (
                        <>
                          <div>Desconto aplicado: <span className="font-semibold text-amber">{recovery.discountPercent}%</span></div>
                          <div>Valor promocional: <span className="font-semibold text-green">{money(recovery.promoValueCents)}</span></div>
                        </>
                      ) : null;
                    })()}
                    <div>Plano: <span className="font-semibold text-text">{money(lead.selectedPlanValueCents || lead.selectedPlan?.valueCents || 0)}</span></div>
                    <div>
                      Order bump: <span className={`font-semibold ${lead.orderBumpAccepted ? "text-green" : lead.orderBumpOffered ? "text-amber" : "text-muted"}`}>
                        {orderBumpLabel(lead)}
                      </span>
                    </div>
                    {lead.orderBumpOffered ? (
                      <div>{lead.orderBumpName || "Adicional"}: {money(lead.orderBumpValueCents)}</div>
                    ) : null}
                    <div>Valor final: <span className="font-semibold text-blue">{money(lead.finalValueCents || lead.selectedPlanValueCents || lead.selectedPlan?.valueCents || 0)}</span></div>
                    <div>Status pag.: {lead.paymentStatus || "-"}</div>
                  </div>
                </td>
                <td className="px-4 py-3 align-top">
                  <div className="mb-2">
                    <TemperatureBadge value={lead.temperature} />
                  </div>
                  <select
                    className="field min-w-44"
                    value={lead.status}
                    onChange={(event) => onUpdate(lead.id, { status: event.target.value })}
                    disabled={busy}
                  >
                    {statusOptions.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3 align-top">
                  <select
                    className="field min-w-32"
                    value={lead.temperature}
                    onChange={(event) => onUpdate(lead.id, { temperature: event.target.value })}
                    disabled={busy}
                  >
                    {temperatureOptions.map((temperature) => (
                      <option key={temperature} value={temperature}>{temperature}</option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3 align-top text-muted">{lead.source}</td>
                <td className="px-4 py-3 align-top">
                  <div>{formatDate(lead.nextMessageAt)}</div>
                  <div className={`mt-2 inline-flex rounded-full px-2 py-1 text-xs font-semibold ${lead.remarketingPaused ? "bg-panelSoft text-muted" : "bg-green/10 text-green"}`}>
                    {lead.remarketingPaused ? "pausado" : "ativo"}
                  </div>
                </td>
                <td className="px-4 py-3 align-top">
                  <div className="flex min-w-72 gap-2">
                    <input
                      className="field"
                      value={manualMessages[lead.id] || ""}
                      onChange={(event) => setManualMessages({ ...manualMessages, [lead.id]: event.target.value })}
                      placeholder="Mensagem"
                    />
                    <button className="icon-btn" title="Enviar mensagem" onClick={() => sendManual(lead)} disabled={busy}>
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                </td>
                <td className="px-4 py-3 align-top">
                  <div className="flex flex-wrap gap-2">
                    <button className="icon-btn" title="Marcar como pago" onClick={() => onPaid(lead.id)} disabled={busy || lead.status === "pagou"}>
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                    {lead.remarketingPaused ? (
                      <button className="icon-btn" title="Retomar remarketing" onClick={() => onResume(lead.id)} disabled={busy || lead.status === "pagou"}>
                        <Play className="h-4 w-4" />
                      </button>
                    ) : (
                      <button className="icon-btn" title="Pausar remarketing" onClick={() => onPause(lead.id)} disabled={busy || lead.status === "pagou"}>
                        <Pause className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filteredLeads.length === 0 ? (
              <tr>
                <td colSpan="8" className="px-4 py-10 text-center text-muted">Nenhum lead encontrado.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function FlowPage() {
  const steps = [
    { title: "Lead envia /start", detail: "Cadastro ou atualização do contato", icon: Bot },
    { title: "Bot apresenta planos", detail: "Mensagem inicial + botões ativos", icon: MessageSquare },
    { title: "Plano escolhido", detail: "Bot oferece Order Bump quando estiver ativo", icon: Package },
    { title: "Pagamento manual", detail: "Template com variáveis e valor final", icon: CreditCard },
    { title: "Remarketing", detail: "Downsell sem duplicar mensagens", icon: Megaphone },
    { title: "Pós-compra", detail: "Acesso enviado após marcar como pago", icon: BadgeCheck }
  ];

  return (
    <Section title="Preview do fluxo do bot">
      <div className="grid gap-6 xl:grid-cols-[1fr_0.8fr]">
        <div className="panel p-5">
          <div className="space-y-4">
            {steps.map((step, index) => (
              <div key={step.title} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border border-blue/20 bg-blueSoft text-blue">
                    <step.icon className="h-5 w-5" />
                  </div>
                  {index < steps.length - 1 ? <div className="h-full min-h-8 w-px bg-line" /> : null}
                </div>
                <div className="pb-4">
                  <p className="text-sm font-semibold text-text">{step.title}</p>
                  <p className="mt-1 text-sm text-muted">{step.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel bg-panelSoft p-5">
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-muted">
            <MessageSquare className="h-4 w-4" />
            Simulação Telegram
          </div>
          <div className="space-y-3">
            <div className="max-w-[78%] rounded-lg bg-panel p-3 text-sm shadow-sm">/start</div>
            <div className="ml-auto max-w-[84%] rounded-lg bg-blue p-3 text-sm text-white shadow-sm">
              Bem-vindo. Escolha um plano para continuar.
            </div>
            <div className="ml-auto flex max-w-[84%] flex-col gap-2">
              {["Acesso Mensal", "Acesso Trimestral"].map((item) => (
                <div key={item} className="rounded-md border border-blue/20 bg-panel px-3 py-2 text-sm font-semibold text-blue">{item}</div>
              ))}
            </div>
            <div className="max-w-[78%] rounded-lg bg-panel p-3 text-sm shadow-sm">Acesso Mensal</div>
            <div className="ml-auto max-w-[84%] rounded-lg bg-blue p-3 text-sm text-white shadow-sm">
              Antes de finalizar, deseja adicionar Conteúdo Extra por R$ 19,90?
            </div>
            <div className="max-w-[78%] rounded-lg bg-panel p-3 text-sm shadow-sm">Sim, adicionar</div>
            <div className="ml-auto max-w-[84%] rounded-lg bg-blue p-3 text-sm text-white shadow-sm">
              Plano: Acesso Mensal<br />Order Bump: Conteúdo Extra<br />Valor final: R$ 49,80
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}

function EventsPage({ events }) {
  return (
    <Section title="Eventos">
      <div className="panel overflow-hidden">
        <Table
          headers={["Horário", "Tipo", "Lead", "Plano", "Mensagem"]}
          rows={events.map((event) => [
            formatDate(event.createdAt),
            <span className="badge border-blue/20 bg-blueSoft text-blue">{event.type}</span>,
            event.leadName || "-",
            event.planName || "-",
            event.message
          ])}
          empty="Nenhum evento registrado."
        />
      </div>
    </Section>
  );
}

function Table({ headers, rows, empty }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-[760px] w-full text-left text-sm">
        <thead className="table-head">
          <tr>
            {headers.map((header) => (
              <th key={header} className="px-4 py-3 font-semibold">{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="table-row">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-4 py-3 align-top">{cell}</td>
              ))}
            </tr>
          ))}
          {rows.length === 0 ? (
            <tr>
              <td colSpan={headers.length} className="px-4 py-10 text-center text-muted">{empty}</td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

export default App;
