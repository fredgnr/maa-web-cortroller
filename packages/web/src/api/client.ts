import axios from 'axios';
import type {
  TaskPlan,
  CreatePlanRequest,
  UpdatePlanRequest,
  PlanExecution,
  Device,
} from '../types';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

// ===== 任务计划 =====

export async function fetchPlans(): Promise<TaskPlan[]> {
  const { data } = await api.get('/plans');
  return data;
}

export async function fetchPlan(id: string): Promise<TaskPlan> {
  const { data } = await api.get(`/plans/${id}`);
  return data;
}

export async function createPlan(plan: CreatePlanRequest): Promise<TaskPlan> {
  const { data } = await api.post('/plans', plan);
  return data;
}

export async function updatePlan(id: string, plan: UpdatePlanRequest): Promise<TaskPlan> {
  const { data } = await api.put(`/plans/${id}`, plan);
  return data;
}

export async function deletePlan(id: string): Promise<void> {
  await api.delete(`/plans/${id}`);
}

export async function runPlanNow(id: string): Promise<PlanExecution> {
  const { data } = await api.post(`/plans/${id}/run`);
  return data;
}

// ===== 执行历史 =====

export async function fetchExecutions(limit = 50): Promise<PlanExecution[]> {
  const { data } = await api.get('/executions', { params: { limit } });
  return data;
}

export async function fetchExecution(id: string): Promise<PlanExecution> {
  const { data } = await api.get(`/executions/${id}`);
  return data;
}

// ===== 设备 =====

export async function fetchDevices(): Promise<Device[]> {
  const { data } = await api.get('/devices');
  return data;
}
