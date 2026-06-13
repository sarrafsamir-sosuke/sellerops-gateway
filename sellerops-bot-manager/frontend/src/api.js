const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3333/api";

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    ...options
  });

  if (!response.ok) {
    let detail = response.statusText;
    try {
      const body = await response.json();
      detail = body.error || body.detail || detail;
    } catch {
      // Mantem a mensagem padrao quando a resposta nao e JSON.
    }
    throw new Error(detail);
  }

  if (response.status === 204) return null;
  return response.json();
}

export const api = {
  baseUrl: API_URL,
  exportCsvUrl: `${API_URL}/leads/export.csv`,
  dashboard: () => request("/dashboard"),
  events: () => request("/events"),
  health: () => request("/health"),
  leads: () => request("/leads"),
  plans: () => request("/plans"),
  remarketingMessages: () => request("/remarketing-messages"),
  settings: () => request("/settings"),
  createLead: (body) => request("/leads", { method: "POST", body: JSON.stringify(body) }),
  createPlan: (body) => request("/plans", { method: "POST", body: JSON.stringify(body) }),
  createRemarketingMessage: (body) =>
    request("/remarketing-messages", { method: "POST", body: JSON.stringify(body) }),
  markLeadPaid: (id) => request(`/leads/${id}/mark-paid`, { method: "POST", body: JSON.stringify({}) }),
  pauseRemarketing: (id) => request(`/leads/${id}/pause-remarketing`, { method: "POST" }),
  resumeRemarketing: (id) => request(`/leads/${id}/resume-remarketing`, { method: "POST" }),
  runRemarketing: () => request("/remarketing/run-once", { method: "POST", body: JSON.stringify({}) }),
  sendLeadMessage: (id, text) =>
    request(`/leads/${id}/send-message`, { method: "POST", body: JSON.stringify({ text }) }),
  updateLead: (id, body) => request(`/leads/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  updatePlan: (id, body) => request(`/plans/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  updateRemarketingMessage: (id, body) =>
    request(`/remarketing-messages/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  updateSettings: (body) => request("/settings", { method: "PUT", body: JSON.stringify(body) })
};
