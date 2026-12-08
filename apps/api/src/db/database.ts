import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
const configured = process.env.DATABASE_PATH ?? './data/workbench.sqlite';
const dbPath = path.isAbsolute(configured) ? configured : path.resolve(process.cwd(), configured);
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS documents (
 id TEXT PRIMARY KEY, filename TEXT NOT NULL, format TEXT NOT NULL,
 extracted_text TEXT NOT NULL, uploaded_at TEXT NOT NULL, status TEXT NOT NULL, error TEXT
);
CREATE TABLE IF NOT EXISTS analyses (
 id TEXT PRIMARY KEY, prompt TEXT NOT NULL, result_json TEXT NOT NULL,
 provider TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS analysis_documents (
 analysis_id TEXT NOT NULL, document_id TEXT NOT NULL,
 PRIMARY KEY (analysis_id, document_id),
 FOREIGN KEY (analysis_id) REFERENCES analyses(id),
 FOREIGN KEY (document_id) REFERENCES documents(id)
);
`);
