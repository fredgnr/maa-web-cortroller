import type { Database as SqlJsDatabase } from 'sql.js';

export function initDb(db: SqlJsDatabase): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS task_plans (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      description TEXT DEFAULT '',
      tasks       TEXT NOT NULL,
      schedule    TEXT NOT NULL,  -- JSON: ScheduleConfig { time: "HH:mm", days: number[] }
      enabled     INTEGER DEFAULT 1,
      created_at  TEXT DEFAULT (datetime('now')),
      updated_at  TEXT DEFAULT (datetime('now'))
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS plan_executions (
      id              TEXT PRIMARY KEY,
      plan_id         TEXT NOT NULL,
      user_id         TEXT NOT NULL,
      device_id       TEXT NOT NULL,
      status          TEXT DEFAULT 'pending',
      task_count      INTEGER DEFAULT 0,
      completed_count INTEGER DEFAULT 0,
      started_at      TEXT,
      completed_at    TEXT,
      created_at      TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (plan_id) REFERENCES task_plans(id) ON DELETE CASCADE
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS task_results (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      execution_id  TEXT NOT NULL,
      task_id       TEXT NOT NULL,
      type          TEXT NOT NULL,
      status        TEXT,
      payload       TEXT DEFAULT '',
      reported_at   TEXT,
      FOREIGN KEY (execution_id) REFERENCES plan_executions(id) ON DELETE CASCADE
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS devices (
      device_id TEXT NOT NULL,
      user_id   TEXT NOT NULL,
      last_seen TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (device_id, user_id)
    );
  `);

  // Index for MAA polling: find pending execution quickly
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_executions_status
    ON plan_executions(status);
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_executions_device_status
    ON plan_executions(device_id, user_id, status);
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_task_results_execution
    ON task_results(execution_id, task_id);
  `);
}
