function nowIso() {
  return new Date().toISOString();
}

function addMinutes(isoDate, minutes) {
  return new Date(new Date(isoDate).getTime() + Number(minutes) * 60 * 1000).toISOString();
}

function boolToInt(value) {
  return value ? 1 : 0;
}

function intToBool(value) {
  return Number(value) === 1;
}

function normalizeCents(value, fallback = 0) {
  if (value === undefined || value === null || value === "") return fallback;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(0, Math.round(numeric)) : fallback;
}

function normalizePercent(value, fallback = 0) {
  if (value === undefined || value === null || value === "") return fallback;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(0, Math.round(numeric)) : fallback;
}

function moneyFromCents(valueCents) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(Number(valueCents || 0) / 100);
}

function safeTemplateValue(value, fallback = "") {
  if (value === undefined || value === null) return fallback;
  const text = String(value);
  if (["undefined", "null"].includes(text.trim().toLowerCase())) return fallback;
  return text;
}

function applyTemplate(template, variables, fallback = "") {
  return String(template || "").replace(/\{([a-z_]+)\}/gi, (_, key) => {
    return safeTemplateValue(variables[key], fallback);
  });
}

function csvEscape(value) {
  const text = value === undefined || value === null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function safeJsonParse(value, fallback = {}) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

module.exports = {
  addMinutes,
  applyTemplate,
  boolToInt,
  csvEscape,
  intToBool,
  moneyFromCents,
  normalizeCents,
  normalizePercent,
  nowIso,
  safeTemplateValue,
  safeJsonParse
};
