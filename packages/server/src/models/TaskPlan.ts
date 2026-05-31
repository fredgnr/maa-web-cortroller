import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/connection.js';
import type { TaskPlan, CreatePlanRequest, UpdatePlanRequest, ScheduleConfig } from '../types/index.js';

interface PlanRow {
  id: string;
  name: string;
  description: string;
  tasks: string;
  schedule: string;
  enabled: number;
  created_at: string;
  updated_at: string;
}

function parsePlanRow(row: PlanRow): TaskPlan {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    tasks: JSON.parse(row.tasks),
    schedule: JSON.parse(row.schedule) as ScheduleConfig,
    enabled: row.enabled === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listPlans(): TaskPlan[] {
  const db = getDb();
  const stmt = db.prepare('SELECT * FROM task_plans ORDER BY created_at DESC');
  const plans: TaskPlan[] = [];
  while (stmt.step()) {
    plans.push(parsePlanRow(stmt.getAsObject() as unknown as PlanRow));
  }
  stmt.free();
  return plans;
}

export function getPlan(id: string): TaskPlan | null {
  const db = getDb();
  const stmt = db.prepare('SELECT * FROM task_plans WHERE id = ?');
  stmt.bind([id]);
  let plan: TaskPlan | null = null;
  if (stmt.step()) {
    plan = parsePlanRow(stmt.getAsObject() as unknown as PlanRow);
  }
  stmt.free();
  return plan;
}

export function createPlan(data: CreatePlanRequest): TaskPlan {
  const db = getDb();
  const id = uuidv4();
  const now = new Date().toISOString();
  const plan: TaskPlan = {
    id,
    name: data.name,
    description: data.description || '',
    tasks: data.tasks,
    schedule: data.schedule,
    enabled: data.enabled ?? true,
    createdAt: now,
    updatedAt: now,
  };

  db.run(
    `INSERT INTO task_plans (id, name, description, tasks, schedule, enabled, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      plan.id,
      plan.name,
      plan.description,
      JSON.stringify(plan.tasks),
      JSON.stringify(plan.schedule),
      plan.enabled ? 1 : 0,
      plan.createdAt,
      plan.updatedAt,
    ],
  );

  return plan;
}

export function updatePlan(id: string, data: UpdatePlanRequest): TaskPlan | null {
  const existing = getPlan(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const updated: TaskPlan = {
    ...existing,
    name: data.name ?? existing.name,
    description: data.description ?? existing.description,
    tasks: data.tasks ?? existing.tasks,
    schedule: data.schedule ?? existing.schedule,
    enabled: data.enabled ?? existing.enabled,
    updatedAt: now,
  };

  const db = getDb();
  db.run(
    `UPDATE task_plans SET name=?, description=?, tasks=?, schedule=?, enabled=?, updated_at=? WHERE id=?`,
    [
      updated.name,
      updated.description,
      JSON.stringify(updated.tasks),
      JSON.stringify(updated.schedule),
      updated.enabled ? 1 : 0,
      updated.updatedAt,
      id,
    ],
  );

  return updated;
}

export function deletePlan(id: string): boolean {
  const existing = getPlan(id);
  if (!existing) return false;
  const db = getDb();
  db.run('DELETE FROM task_plans WHERE id = ?', [id]);
  return true;
}

export function getEnabledPlans(): TaskPlan[] {
  const db = getDb();
  const stmt = db.prepare('SELECT * FROM task_plans WHERE enabled = 1');
  const plans: TaskPlan[] = [];
  while (stmt.step()) {
    const row = stmt.getAsObject() as unknown as PlanRow;
    const plan = parsePlanRow(row);
    // 只返回有勾选天数的计划（有实际调度配置的）
    if (plan.schedule.days.length > 0) {
      plans.push(plan);
    }
  }
  stmt.free();
  return plans;
}
