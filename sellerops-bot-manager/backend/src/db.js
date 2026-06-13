require("dotenv").config();

const { DatabaseSync } = require("node:sqlite");
const fs = require("fs");
const path = require("path");

const backendRoot = path.resolve(__dirname, "..");

function resolveDatabaseFile() {
  const configured = process.env.DATABASE_FILE || process.env.DATABASE_URL || "./data/sellerops.sqlite";
  const cleaned = configured.replace(/^file:/, "").replace(/^sqlite:/, "");
  return path.isAbsolute(cleaned) ? cleaned : path.resolve(backendRoot, cleaned);
}

const databaseFile = resolveDatabaseFile();
fs.mkdirSync(path.dirname(databaseFile), { recursive: true });

const db = new DatabaseSync(databaseFile);
db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA foreign_keys = ON");

function ensureColumn(tableName, columnName, definition) {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all();
  if (!columns.some((column) => column.name === columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
  }
}

function migrate() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      operation_name TEXT NOT NULL DEFAULT 'SellerOps VIP',
      start_message TEXT NOT NULL DEFAULT 'Bem-vindo ao atendimento automático. Escolha um plano para continuar.',
      welcome_title TEXT NOT NULL DEFAULT 'Acesso premium',
      welcome_persona TEXT NOT NULL DEFAULT 'Sua operação',
      welcome_text TEXT NOT NULL DEFAULT 'Oi, seja bem-vindo. Aqui você encontra os acessos disponíveis e consegue escolher o plano ideal para começar.',
      before_plans_text TEXT NOT NULL DEFAULT 'Separei as opções abaixo para você escolher o plano ideal antes de seguir com o pagamento.',
      cta_main TEXT NOT NULL DEFAULT 'Escolher meu plano',
      initial_media_url TEXT NOT NULL DEFAULT '',
      initial_media_url_2 TEXT NOT NULL DEFAULT '',
      initial_media_url_3 TEXT NOT NULL DEFAULT '',
      sales_log_channel TEXT NOT NULL DEFAULT '',
      support_message TEXT NOT NULL DEFAULT 'Fale com @suporte para ajuda.',
      payment_message TEXT NOT NULL DEFAULT 'Pedido final:\\n\\nPlano: {plan_name}\\nValor do plano: {plan_value}\\nDuração: {plan_duration}\\n\\nOrder bump: {order_bump_status}\\nAdicional: {order_bump_name} {order_bump_value}\\n\\nTotal: {final_value}\\n\\nPague via Pix Copia e Cola:\\n\\n{payment_pointer}\\n\\nApós o pagamento, clique no botão abaixo para verificar o status.\\n\\nSuporte: {support}',
      payment_pointer TEXT NOT NULL DEFAULT 'pix-fake@sellerops.local',
      post_purchase_message TEXT NOT NULL DEFAULT 'Pagamento confirmado. Obrigado pela compra!',
      post_purchase_button_text TEXT NOT NULL DEFAULT 'Acessar VIP',
      post_purchase_button_url TEXT NOT NULL DEFAULT '',
      post_purchase_support_note TEXT NOT NULL DEFAULT 'Se precisar de ajuda, fale com o suporte.',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      value_cents INTEGER NOT NULL DEFAULT 0,
      duration TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      delivery_link TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      order_bump_enabled INTEGER NOT NULL DEFAULT 0,
      order_bump_name TEXT NOT NULL DEFAULT 'Conteúdo Extra',
      order_bump_text TEXT NOT NULL DEFAULT '',
      order_bump_value_cents INTEGER NOT NULL DEFAULT 0,
      order_bump_description TEXT NOT NULL DEFAULT '',
      order_bump_offer_text TEXT NOT NULL DEFAULT '',
      order_bump_media_url TEXT NOT NULL DEFAULT '',
      order_bump_media_caption TEXT NOT NULL DEFAULT '',
      order_bump_accept_button_text TEXT NOT NULL DEFAULT 'Sim, adicionar',
      order_bump_decline_button_text TEXT NOT NULL DEFAULT 'Não, continuar sem adicional',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL DEFAULT '',
      username TEXT NOT NULL DEFAULT '',
      chat_id TEXT UNIQUE,
      selected_plan_id INTEGER,
      selected_plan_value_cents INTEGER NOT NULL DEFAULT 0,
      order_bump_offered INTEGER NOT NULL DEFAULT 0,
      order_bump_accepted INTEGER,
      order_bump_name TEXT NOT NULL DEFAULT '',
      order_bump_value_cents INTEGER NOT NULL DEFAULT 0,
      final_value_cents INTEGER NOT NULL DEFAULT 0,
      payment_status TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'iniciou',
      temperature TEXT NOT NULL DEFAULT 'morno',
      source TEXT NOT NULL DEFAULT 'telegram',
      last_interaction_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      next_message_at TEXT,
      notes TEXT NOT NULL DEFAULT '',
      remarketing_paused INTEGER NOT NULL DEFAULT 0,
      paid_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (selected_plan_id) REFERENCES plans(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS remarketing_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      message_type TEXT NOT NULL DEFAULT 'recuperar_plano',
      text TEXT NOT NULL,
      delay_minutes INTEGER NOT NULL DEFAULT 5,
      discount_percent INTEGER NOT NULL DEFAULT 0,
      offer_text TEXT NOT NULL DEFAULT '',
      suggested_plan_id INTEGER,
      is_active INTEGER NOT NULL DEFAULT 1,
      media_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sent_remarketing_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER NOT NULL,
      message_id INTEGER NOT NULL,
      sent_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      delivery_status TEXT NOT NULL DEFAULT 'sent',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (lead_id, message_id),
      FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
      FOREIGN KEY (message_id) REFERENCES remarketing_messages(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      lead_id INTEGER,
      plan_id INTEGER,
      message TEXT NOT NULL DEFAULT '',
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE SET NULL,
      FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
    CREATE INDEX IF NOT EXISTS idx_leads_temperature ON leads(temperature);
    CREATE INDEX IF NOT EXISTS idx_leads_chat_id ON leads(chat_id);
    CREATE INDEX IF NOT EXISTS idx_events_created_at ON events(created_at);
    CREATE INDEX IF NOT EXISTS idx_sent_remarketing ON sent_remarketing_messages(lead_id, message_id);
  `);

  ensureColumn("remarketing_messages", "message_type", "TEXT NOT NULL DEFAULT 'recuperar_plano'");
  ensureColumn("remarketing_messages", "offer_text", "TEXT NOT NULL DEFAULT ''");
  ensureColumn("remarketing_messages", "suggested_plan_id", "INTEGER");
  ensureColumn("plans", "order_bump_name", "TEXT NOT NULL DEFAULT 'Conteúdo Extra'");
  ensureColumn("plans", "order_bump_offer_text", "TEXT NOT NULL DEFAULT ''");
  ensureColumn("plans", "order_bump_media_url", "TEXT NOT NULL DEFAULT ''");
  ensureColumn("plans", "order_bump_media_caption", "TEXT NOT NULL DEFAULT ''");
  ensureColumn("plans", "order_bump_accept_button_text", "TEXT NOT NULL DEFAULT 'Sim, adicionar'");
  ensureColumn("plans", "order_bump_decline_button_text", "TEXT NOT NULL DEFAULT 'Não, continuar sem adicional'");
  ensureColumn("settings", "welcome_title", "TEXT NOT NULL DEFAULT 'Acesso premium'");
  ensureColumn("settings", "welcome_persona", "TEXT NOT NULL DEFAULT 'Sua operação'");
  ensureColumn("settings", "welcome_text", "TEXT NOT NULL DEFAULT 'Oi, seja bem-vindo. Aqui você encontra os acessos disponíveis e consegue escolher o plano ideal para começar.'");
  ensureColumn("settings", "before_plans_text", "TEXT NOT NULL DEFAULT 'Separei as opções abaixo para você escolher o plano ideal antes de seguir com o pagamento.'");
  ensureColumn("settings", "cta_main", "TEXT NOT NULL DEFAULT 'Escolher meu plano'");
  ensureColumn("settings", "initial_media_url_2", "TEXT NOT NULL DEFAULT ''");
  ensureColumn("settings", "initial_media_url_3", "TEXT NOT NULL DEFAULT ''");
  ensureColumn("leads", "selected_plan_value_cents", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn("leads", "order_bump_offered", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn("leads", "order_bump_accepted", "INTEGER");
  ensureColumn("leads", "order_bump_name", "TEXT NOT NULL DEFAULT ''");
  ensureColumn("leads", "order_bump_value_cents", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn("leads", "final_value_cents", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn("leads", "payment_status", "TEXT NOT NULL DEFAULT ''");

  db.prepare(`
    INSERT OR IGNORE INTO settings (id)
    VALUES (1)
  `).run();
}

migrate();

module.exports = {
  db,
  databaseFile,
  migrate
};
