/**
 * Resets the database and loads the demo hospital network.
 * Usage: npm run db:seed   (WARNING: deletes all existing data, including the audit log)
 */
import { DatabaseSync } from "node:sqlite";
import { getDbPath, initializeSchema, seedDatabase } from "../src/lib/db.ts";

const dbPath = getDbPath();
const db = new DatabaseSync(dbPath);
db.exec("PRAGMA foreign_keys = ON;");
initializeSchema(db);
seedDatabase(db);
db.close();

console.log(`Database reset and seeded at ${dbPath}`);
