export interface TaskResult {
  id: number;
  taskId: string;
  type: string;
  status: 'SUCCESS' | 'FAILED' | null;
  payload: string;
  reportedAt: string | null;
}

export interface PlanExecution {
  id: string;
  planId: string;
  planName: string;
  userId: string;
  deviceId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  taskCount: number;
  completedCount: number;
  results?: TaskResult[];
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}
