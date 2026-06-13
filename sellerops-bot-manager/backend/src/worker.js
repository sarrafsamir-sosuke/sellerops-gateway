require("dotenv").config();

const { startRemarketingWorker } = require("./remarketingWorker");
const { databaseFile } = require("./db");

const worker = startRemarketingWorker();

if (!worker.enabled) {
  console.log("Worker de remarketing desativado por ENABLE_REMARKETING_WORKER=false.");
  process.exit(0);
}

console.log(`Worker de remarketing rodando a cada ${worker.intervalSeconds}s.`);
console.log(`Banco SQLite: ${databaseFile}`);

process.once("SIGINT", () => {
  worker.stop();
  process.exit(0);
});

process.once("SIGTERM", () => {
  worker.stop();
  process.exit(0);
});
