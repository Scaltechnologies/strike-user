// Prints an ADMIN_PASSWORD_HASH value for server/.env.
// Usage: npm run hash-password            (prompts, input hidden)
//        echo "pw" | npm run hash-password (reads stdin)

import readline from "node:readline";
import { hashPassword } from "../src/lib/security.js";

async function readPassword() {
  if (!process.stdin.isTTY) {
    let data = "";
    for await (const chunk of process.stdin) data += chunk;
    return data.replace(/\r?\n$/, "");
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  rl._writeToOutput = (s) => {
    if (s.includes("Admin password")) process.stdout.write(s);
  };
  const pw = await new Promise((resolve) => rl.question("Admin password: ", resolve));
  rl.close();
  process.stdout.write("\n");
  return pw;
}

const password = await readPassword();
if (password.length < 12) {
  console.error("Use at least 12 characters.");
  process.exit(1);
}
console.log(hashPassword(password));
