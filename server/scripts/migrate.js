// Applies pending database migrations without starting the server.
// The server also applies them automatically on start-up.

import { loadConfig } from "../src/config.js";
import { openDatabase, migrate } from "../src/db.js";

const config = loadConfig();
const db = openDatabase(config.dbFile);
migrate(db, (msg) => console.log(msg));
const rows = db.prepare("SELECT version, name, applied_at FROM schema_migrations ORDER BY version").all();
console.log(`Database: ${config.dbFile}`);
for (const r of rows) console.log(`  v${r.version} ${r.name} (applied ${r.applied_at})`);
db.close();
