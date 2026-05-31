import { Router, Request, Response } from 'express';
import { z } from 'zod';
import * as PlanModel from '../models/TaskPlan.js';
import * as ExecutionModel from '../models/Execution.js';
import { TASK_TYPE_OPTIONS, type TaskType, type TaskDef, type ScheduleConfig } from '../types/index.js';

export const plansRouter = Router();

const taskDefSchema = z.object({
  id: z.string().min(1),
  type: z.string().refine(
    (val) => TASK_TYPE_OPTIONS.some((t) => t.value === val) || val.startsWith('Settings-'),
    { message: 'Invalid task type' },
  ),
  params: z.string().optional(),
});

const scheduleSchema = z.object({
  times: z.array(z.string().regex(/^\d{2}:\d{2}$/, '时间格式必须为 HH:mm')).min(1, '至少需要一个时间点'),
  days: z.array(z.number().min(0).max(6)),
});

const createPlanSchema = z.object({
  name: z.string().min(1, '名称不能为空').max(100),
  description: z.string().max(500).optional().default(''),
  tasks: z.array(taskDefSchema).min(1, '至少需要一个任务'),
  schedule: scheduleSchema,
  enabled: z.boolean().optional().default(true),
});

const updatePlanSchema = createPlanSchema.partial();

function toTaskDefs(arr: z.infer<typeof taskDefSchema>[]): TaskDef[] {
  return arr.map((t) => ({ id: t.id, type: t.type as TaskType, params: t.params }));
}

// GET /api/plans
plansRouter.get('/plans', (_req: Request, res: Response) => {
  try {
    const plans = PlanModel.listPlans();
    res.json(plans);
  } catch (err) {
    console.error('GET /plans error:', err);
    res.status(500).json({ error: '获取计划列表失败' });
  }
});

// GET /api/plans/:id
plansRouter.get('/plans/:id', (req: Request, res: Response) => {
  try {
    const plan = PlanModel.getPlan(req.params.id as string);
    if (!plan) return res.status(404).json({ error: '计划不存在' });
    res.json(plan);
  } catch (err) {
    console.error('GET /plans/:id error:', err);
    res.status(500).json({ error: '获取计划详情失败' });
  }
});

// POST /api/plans
plansRouter.post('/plans', (req: Request, res: Response) => {
  try {
    const parsed = createPlanSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: '参数校验失败', details: parsed.error.flatten() });
    }
    const data = parsed.data;
    const plan = PlanModel.createPlan({
      name: data.name,
      description: data.description,
      schedule: data.schedule as ScheduleConfig,
      enabled: data.enabled,
      tasks: toTaskDefs(data.tasks),
    });
    res.status(201).json(plan);
  } catch (err) {
    console.error('POST /plans error:', err);
    res.status(500).json({ error: '创建计划失败' });
  }
});

// PUT /api/plans/:id
plansRouter.put('/plans/:id', (req: Request, res: Response) => {
  try {
    const parsed = updatePlanSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: '参数校验失败', details: parsed.error.flatten() });
    }
    const data = parsed.data;
    const plan = PlanModel.updatePlan(req.params.id as string, {
      name: data.name,
      description: data.description,
      schedule: data.schedule as ScheduleConfig | undefined,
      enabled: data.enabled,
      tasks: data.tasks ? toTaskDefs(data.tasks) : undefined,
    });
    if (!plan) return res.status(404).json({ error: '计划不存在' });
    res.json(plan);
  } catch (err) {
    console.error('PUT /plans/:id error:', err);
    res.status(500).json({ error: '更新计划失败' });
  }
});

// DELETE /api/plans/:id
plansRouter.delete('/plans/:id', (req: Request, res: Response) => {
  try {
    const deleted = PlanModel.deletePlan(req.params.id as string);
    if (!deleted) return res.status(404).json({ error: '计划不存在' });
    res.status(204).send();
  } catch (err) {
    console.error('DELETE /plans/:id error:', err);
    res.status(500).json({ error: '删除计划失败' });
  }
});

// POST /api/plans/:id/run
plansRouter.post('/plans/:id/run', (req: Request, res: Response) => {
  try {
    const plan = PlanModel.getPlan(req.params.id as string);
    if (!plan) return res.status(404).json({ error: '计划不存在' });

    const taskIds = plan.tasks.map((t) => ({ id: t.id, type: t.type, params: t.params }));
    const execution = ExecutionModel.createExecution(plan.id, taskIds, 'manual', 'manual');

    res.status(201).json(execution);
  } catch (err) {
    console.error('POST /plans/:id/run error:', err);
    res.status(500).json({ error: '执行计划失败' });
  }
});
