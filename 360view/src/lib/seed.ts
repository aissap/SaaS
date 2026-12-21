import fs from "node:fs";
import path from "node:path";
import { initDb, getDb, hashPassword } from "./db";

const DEMO_PASSWORD = "demo1234";
const SEED_PATH = path.join(process.cwd(), "src", "lib", "seed.sql");

function main(): void {
  initDb();
  const db = getDb();

  // Load schema seed data (properties, scenes, bookings, pricing, etc.)
  const seedSql = fs.readFileSync(SEED_PATH, "utf8");
  db.exec(seedSql);

  // Replace placeholder password hashes with real scrypt hashes
  const ownerHash = hashPassword(DEMO_PASSWORD);
  const agentHash = hashPassword(DEMO_PASSWORD);

  db.prepare(
    "UPDATE users SET password_hash = ? WHERE id = ?"
  ).run(ownerHash, "user_1");
  db.prepare(
    "UPDATE users SET password_hash = ? WHERE id = ?"
  ).run(agentHash, "user_2");

  console.log("Seeded demo users:");
  console.log("  demo@lumenstays.com / demo1234 (owner)");
  console.log("  agent@lumenstays.com / agent1234 (agent)");
}

main();
