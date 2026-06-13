function getTelegramBotToken() {
  return process.env.TELEGRAM_BOT_TOKEN || "";
}

function hasTelegramBotToken() {
  return Boolean(getTelegramBotToken());
}

module.exports = {
  getTelegramBotToken,
  hasTelegramBotToken
};
