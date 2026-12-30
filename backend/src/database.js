import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Database } from 'bun:sqlite';

export function createDatabase(
  databasePath = process.env.DATABASE_PATH ?? './data/piket-dapur.sqlite',
) {
  if (databasePath !== ':memory:') {
    mkdirSync(dirname(resolve(databasePath)), { recursive: true });
  }

  const database = new Database(databasePath, { create: true });
  database.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS players (
      tenant_slug TEXT NOT NULL,
      actor_type TEXT NOT NULL CHECK (actor_type IN ('student', 'employee', 'user')),
      actor_id TEXT NOT NULL,
      display_name TEXT NOT NULL,
      total_xp INTEGER NOT NULL DEFAULT 0 CHECK (total_xp >= 0),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (tenant_slug, actor_type, actor_id)
    );

    CREATE TABLE IF NOT EXISTS game_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_slug TEXT NOT NULL,
      actor_type TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      score INTEGER NOT NULL CHECK (score >= 0),
      orders_served INTEGER NOT NULL CHECK (orders_served >= 0),
      duration_seconds INTEGER NOT NULL CHECK (duration_seconds BETWEEN 0 AND 60),
      experience_delta INTEGER NOT NULL DEFAULT 0,
      played_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (tenant_slug, actor_type, actor_id)
        REFERENCES players (tenant_slug, actor_type, actor_id)
        ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS game_runs_leaderboard_idx
      ON game_runs (tenant_slug, actor_type, score DESC, played_at ASC);
  `);

  ensureColumn(
    database,
    'players',
    'total_xp',
    'INTEGER NOT NULL DEFAULT 0 CHECK (total_xp >= 0)',
  );
  ensureColumn(
    database,
    'game_runs',
    'experience_delta',
    'INTEGER NOT NULL DEFAULT 0',
  );

  return database;
}

function ensureColumn(database, tableName, columnName, definition) {
  const columns = database.query(`PRAGMA table_info(${tableName})`).all();
  if (!columns.some((column) => column.name === columnName)) {
    database.exec(
      `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`,
    );
  }
}
