require("dotenv").config();

const { databaseFile, migrate } = require("./db");

migrate();

console.log("Migrations aplicadas.");
console.log(`Banco SQLite: ${databaseFile}`);
