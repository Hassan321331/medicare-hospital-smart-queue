const Database = require("better-sqlite3");
const fs = require("fs");
const path = require("path");

const dbPath = process.env.DB_PATH || path.join(__dirname, "hospital.db");

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);

db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS patients (
    id TEXT PRIMARY KEY,
    token TEXT NOT NULL,
    name TEXT NOT NULL,
    phone TEXT,
    department TEXT,
    doctorId TEXT,
    status TEXT,
    date TEXT
  );

  CREATE TABLE IF NOT EXISTS doctors (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    department TEXT,
    room TEXT
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );
`);

const migrated = db.prepare(
  "SELECT value FROM settings WHERE key = 'json_migration_done'"
).get();

if (!migrated) {
  const dataFile = path.join(__dirname, "data.json");

  if (fs.existsSync(dataFile)) {
    const oldData = JSON.parse(fs.readFileSync(dataFile, "utf8"));

    const migrate = db.transaction(() => {
      const insertPatient = db.prepare(`
        INSERT OR IGNORE INTO patients
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const insertDoctor = db.prepare(`
        INSERT OR IGNORE INTO doctors
        VALUES (?, ?, ?, ?)
      `);

      (oldData.patients || []).forEach(p => {
        insertPatient.run(
          String(p.id), p.token || "", p.name || "",
          p.phone || "", p.department || "",
          p.doctorId || "", p.status || "Waiting", p.date || ""
        );
      });

      (oldData.doctors || []).forEach(d => {
        insertDoctor.run(
          String(d.id), d.name || "",
          d.department || "", d.room || ""
        );
      });

      const oldCounter = Number(oldData.tokenCounter || 0);

      db.prepare(`
        INSERT INTO settings (key, value)
        VALUES ('tokenCounter', ?)
        ON CONFLICT(key) DO UPDATE SET
        value = CASE
          WHEN CAST(value AS INTEGER) < CAST(excluded.value AS INTEGER)
          THEN excluded.value ELSE value END
      `).run(String(oldCounter));

      db.prepare(`
        INSERT INTO settings (key, value)
        VALUES ('json_migration_done', 'yes')
      `).run();
    });

    migrate();
    console.log("Old data migration completed.");
  }
}

console.log("SQLite Database Ready!");

module.exports = db;