// Writes a consistent copy of the SQLite database. Safe while the API is running.
// Usage: npm run backup -- <output-file>
// The deploy script runs this before every migration.

import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { loadConfig } from "../src/config.js";

const out = process.argv[2];
if (!out) {
  console.error("Usage: npm run backup -- <output-file>");
  process.exit(1);
}

const config = loadConfig();
if (!fs.existsSync(config.dbFile)) {
  console.log(`No database at ${config.dbFile} yet, nothing to back up.`);
  process.exit(0);
}

const target = path.resolve(out);
fs.mkdirSync(path.dirname(target), { recursive: true });

const db = new DatabaseSync(config.dbFile);
db.exec("PRAGMA busy_timeout = 5000;");
// VACUUM INTO takes a transactionally consistent snapshot, including WAL contents.
db.exec(`VACUUM INTO '${target.replaceAll("'", "''")}'`);
db.close();
console.log(`Backed up ${config.dbFile} to ${target}`);
