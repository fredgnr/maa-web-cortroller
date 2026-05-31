import { Router, Request, Response } from 'express';
import { z } from 'zod';
import * as DeviceModel from '../models/Device.js';
import * as ExecutionModel from '../models/Execution.js';
import * as PlanModel from '../models/TaskPlan.js';
import type { MaaTaskItem } from '../types/index.js';

export const maaRouter = Router();

// Validation schemas
const maaTaskRequestSchema = z.object({
  user: z.string().min(1),
  device: z.string().min(1),
});

const maaReportRequestSchema = z.object({
  user: z.string().min(1),
  device: z.string().min(1),
  task: z.string().min(1),
  status: z.enum(['SUCCESS', 'FAILED']),
  payload: z.string().default(''),
});

// POST /api/maa/task — 任务获取（MAA 每 1 秒轮询）
maaRouter.post('/task', (req: Request, res: Response) => {
  try {
    const parsed = maaTaskRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: '参数错误', details: parsed.error.flatten() });
    }

    const { user, device } = parsed.data;

    // 注册 / 更新设备
    DeviceModel.upsertDevice(device, user);

    // Step 1: 检查该设备是否有正在执行的 running 实例
    const running = ExecutionModel.getRunningExecution(device, user);
    if (running) {
      const results = ExecutionModel.getExecutionResults(running.id);
      // 返回未完成的 tasks（MAA 根据 ID 去重，不会重复执行已完成的）
      const pendingResults = results.filter((r) => r.status === null);
      const tasks: MaaTaskItem[] = pendingResults.map((r) => ({
        id: r.taskId,
        type: r.type as MaaTaskItem['type'],
      }));
      return res.json({ tasks });
    }

    // Step 2: 检查是否有该设备的 pending 执行（手动触发时可能指定了 device）
    // 或者查找任何 pending 的执行实例分配给当前设备
    const execution = ExecutionModel.claimPendingExecution(device, user);
    if (execution) {
      const results = ExecutionModel.getExecutionResults(execution.id);
      const tasks: MaaTaskItem[] = results.map((r) => ({
        id: r.taskId,
        type: r.type as MaaTaskItem['type'],
      }));
      return res.json({ tasks });
    }

    // Step 3: 无任务
    return res.json({ tasks: [] });
  } catch (err) {
    console.error('POST /maa/task error:', err);
    res.status(500).json({ tasks: [] });
  }
});

// POST /api/maa/report — 任务汇报
maaRouter.post('/report', (req: Request, res: Response) => {
  try {
    const parsed = maaReportRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: '参数错误', details: parsed.error.flatten() });
    }

    const { user, device, task, status, payload } = parsed.data;

    // 更新设备活跃时间
    DeviceModel.upsertDevice(device, user);

    // 记录任务结果
    const result = ExecutionModel.recordTaskResult(task, status, payload);
    if (!result) {
      return res.status(404).json({ error: '未找到对应任务' });
    }

    return res.json({ ok: true });
  } catch (err) {
    console.error('POST /maa/report error:', err);
    res.status(500).json({ error: '汇报失败' });
  }
});
