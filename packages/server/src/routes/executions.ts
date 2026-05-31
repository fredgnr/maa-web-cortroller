import { Router, Request, Response } from 'express';
import * as ExecutionModel from '../models/Execution.js';

export const executionsRouter = Router();

// GET /api/executions — 执行历史列表
executionsRouter.get('/executions', (req: Request, res: Response) => {
  try {
    const limitParam = req.query.limit as string | undefined;
    const limit = limitParam ? parseInt(limitParam) : 50;
    const executions = ExecutionModel.listExecutions(limit);
    res.json(executions);
  } catch (err) {
    console.error('GET /executions error:', err);
    res.status(500).json({ error: '获取执行历史失败' });
  }
});

// GET /api/executions/:id — 单次执行详情（含任务结果）
executionsRouter.get('/executions/:id', (req: Request, res: Response) => {
  try {
    const executionId = req.params.id as string;
    const execution = ExecutionModel.getExecution(executionId);
    if (!execution) {
      return res.status(404).json({ error: '执行记录不存在' });
    }
    const results = ExecutionModel.getExecutionResults(executionId);
    res.json({ ...execution, results });
  } catch (err) {
    console.error('GET /executions/:id error:', err);
    res.status(500).json({ error: '获取执行详情失败' });
  }
});
