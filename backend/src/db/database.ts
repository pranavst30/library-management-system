import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

export function createDatabase(dbPath?: string): DatabaseSync {
  const resolvedPath =
    dbPath ?? process.env.DB_PATH ?? path.resolve(process.cwd(), 'library.db');
  const db = new DatabaseSync(resolvedPath);

  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  initializeSchema(db);
  return db;
}

export function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL CHECK (role IN ('member', 'librarian'))
    );

    CREATE TABLE IF NOT EXISTS books (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      isbn TEXT NOT NULL UNIQUE,
      total_copies INTEGER NOT NULL CHECK (total_copies >= 1),
      available_copies INTEGER NOT NULL CHECK (available_copies >= 0 AND available_copies <= total_copies)
    );

    CREATE TABLE IF NOT EXISTS loans (
      id TEXT PRIMARY KEY,
      book_id TEXT NOT NULL REFERENCES books(id),
      user_id TEXT NOT NULL REFERENCES users(id),
      borrowed_at TEXT NOT NULL,
      due_at TEXT NOT NULL,
      returned_at TEXT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_loans_user_active
      ON loans (user_id, returned_at);

    CREATE INDEX IF NOT EXISTS idx_loans_active
      ON loans (returned_at);
  `);
}
