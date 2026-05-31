import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/connection.js';
import type { PlanExecution, PlanExecutionWithPlan, TaskResult } from '../types/index.js';

interface ExecutionRow {
  id: string;
  plan_id: string;
  user_id: string;
  device_id: string;
  status: string;
  task_count: number;
  completed_count: number;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

function parseExecutionRow(row: ExecutionRow): PlanExecution {
  return {
    id: row.id,
    planId: row.plan_id,
    userId: row.user_id,
    deviceId: row.device_id,
    status: row.status as PlanExecution['status'],
    taskCount: row.task_count,
    completedCount: row.completed_count,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
  };
}

export function createExecution(
  planId: string,
  taskIds: { id: string; type: string; params?: string }[],
  userId: string,
  deviceId: string,
): PlanExecution {
  const db = getDb();
  const id = uuidv4();
  const now = new Date().toISOString();

  db.run(
    `INSERT INTO plan_executions (id, plan_id, user_id, device_id, status, task_count, completed_count, started_at, created_at)
     VALUES (?, ?, ?, ?, 'pending', ?, 0, NULL, ?)`,
    [id, planId, userId, deviceId, taskIds.length, now],
  );

  // Pre-insert pending task results
  const insertResult = db.prepare(
    'INSERT INTO task_results (execution_id, task_id, type) VALUES (?, ?, ?)',
  );
  for (const task of taskIds) {
    insertResult.bind([id, task.id, task.type]);
    insertResult.step();
    insertResult.reset();
  }
  insertResult.free();

  return {
    id,
    planId,
    userId,
    deviceId,
    status: 'pending',
    taskCount: taskIds.length,
    completedCount: 0,
    startedAt: null,
    completedAt: null,
    createdAt: now,
  };
}

export function getExecution(id: string): PlanExecution | null {
  const db = getDb();
  const stmt = db.prepare('SELECT * FROM plan_executions WHERE id = ?');
  stmt.bind([id]);
  let result: PlanExecution | null = null;
  if (stmt.step()) {
    result = parseExecutionRow(stmt.getAsObject() as unknown as ExecutionRow);
  }
  stmt.free();
  return result;
}

export function listExecutions(limit = 50): PlanExecutionWithPlan[] {
  const db = getDb();
  const stmt = db.prepare(
    `SELECT pe.*, tp.name as plan_name
     FROM plan_executions pe
     LEFT JOIN task_plans tp ON pe.plan_id = tp.id
     ORDER BY pe.created_at DESC
     LIMIT ?`,
  );
  stmt.bind([limit]);

  const results: PlanExecutionWithPlan[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject() as unknown as ExecutionRow & { plan_name: string };
    results.push({
      ...parseExecutionRow(row),
      planName: row.plan_name,
    });
  }
  stmt.free();
  return results;
}

export function getExecutionResults(executionId: string): TaskResult[] {
  const db = getDb();
  const stmt = db.prepare(
    'SELECT * FROM task_results WHERE execution_id = ? ORDER BY id ASC',
  );
  stmt.bind([executionId]);

  const results: TaskResult[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject() as unknown as {
      id: number;
      execution_id: string;
      task_id: string;
      type: string;
      status: 'SUCCESS' | 'FAILED' | null;
      payload: string;
      reported_at: string | null;
    };
    results.push({
      id: row.id,
      executionId: row.execution_id,
      taskId: row.task_id,
      type: row.type,
      status: row.status,
      payload: row.payload,
      reportedAt: row.reported_at,
    });
  }
  stmt.free();
  return results;
}

/** Find the running execution for a device/user pair */
export function getRunningExecution(deviceId: string, userId: string): PlanExecution | null {
  const db = getDb();
  const stmt = db.prepare(
    "SELECT * FROM plan_executions WHERE device_id = ? AND user_id = ? AND status = 'running' LIMIT 1",
  );
  stmt.bind([deviceId, userId]);
  let result: PlanExecution | null = null;
  if (stmt.step()) {
    result = parseExecutionRow(stmt.getAsObject() as unknown as ExecutionRow);
  }
  stmt.free();
  return result;
}

/** Find and claim the oldest pending execution (returns it as running) */
export function claimPendingExecution(deviceId: string, userId: string): PlanExecution | null {
  const db = getDb();

  // Atomic claim: update the oldest pending to running and return it
  db.run(
    `UPDATE plan_executions
     SET status = 'running', user_id = ?, device_id = ?, started_at = datetime('now')
     WHERE id = (
       SELECT id FROM plan_executions
       WHERE status = 'pending'
       ORDER BY created_at ASC
       LIMIT 1
     )`,
    [userId, deviceId],
  );

  return getRunningExecution(deviceId, userId);
}

/** Record a task result reported by MAA */
export function recordTaskResult(
  taskId: string,
  status: 'SUCCESS' | 'FAILED',
  payload: string,
): {
  execution: PlanExecution;
  allDone: boolean;
} | null {
  const db = getDb();

  // Find the execution this task belongs to
  const findStmt = db.prepare(
    'SELECT execution_id FROM task_results WHERE task_id = ? LIMIT 1',
  );
  findStmt.bind([taskId]);
  let executionId: string | null = null;
  if (findStmt.step()) {
    executionId = findStmt.getAsObject().execution_id as string;
  }
  findStmt.free();

  if (!executionId) return null;

  // Update the task result
  db.run(
    "UPDATE task_results SET status = ?, payload = ?, reported_at = datetime('now') WHERE task_id = ?",
    [status, payload, taskId],
  );

  // Increment completed count
  db.run(
    'UPDATE plan_executions SET completed_count = completed_count + 1 WHERE id = ?',
    [executionId],
  );

  // Check if all tasks are done
  const execStmt = db.prepare('SELECT * FROM plan_executions WHERE id = ?');
  execStmt.bind([executionId]);
  let execution: PlanExecution | null = null;
  if (execStmt.step()) {
    execution = parseExecutionRow(execStmt.getAsObject() as unknown as ExecutionRow);
  }
  execStmt.free();

  if (!execution) return null;

  const allDone = execution.completedCount >= execution.taskCount;
  if (allDone) {
    db.run(
      "UPDATE plan_executions SET status = 'completed', completed_at = datetime('now') WHERE id = ?",
      [executionId],
    );
    execution.status = 'completed';
    execution.completedAt = new Date().toISOString();
  }

  return { execution, allDone };
}
