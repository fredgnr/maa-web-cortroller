// ===== MAA 支持的任务类型 =====
export type TaskType =
  | 'LinkStart'
  | 'LinkStart-Base'
  | 'LinkStart-WakeUp'
  | 'LinkStart-Combat'
  | 'LinkStart-Recruiting'
  | 'LinkStart-Mall'
  | 'LinkStart-Mission'
  | 'LinkStart-AutoRoguelike'
  | 'LinkStart-Reclamation'
  | 'CaptureImage'
  | 'CaptureImageNow'
  | 'StopTask'
  | 'HeartBeat'
  | 'Toolbox-GachaOnce'
  | 'Toolbox-GachaTenTimes'
  | `Settings-${string}`;

// ===== 任务定义 =====
export interface TaskDef {
  id: string;
  type: TaskType;
  params?: string;
}

// ===== 时间调度配置 =====
export interface ScheduleConfig {
  times: string[];   // ["HH:mm", ...] 多个执行时间点，精度到分钟
  days: number[];    // 0=Sun ... 6=Sat，空数组表示不自动执行
}

// ===== 任务计划 =====
export interface TaskPlan {
  id: string;
  name: string;
  description: string;
  tasks: TaskDef[];
  schedule: ScheduleConfig;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

// ===== 执行实例 =====
export interface PlanExecution {
  id: string;
  planId: string;
  userId: string;
  deviceId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  taskCount: number;
  completedCount: number;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface PlanExecutionWithPlan extends PlanExecution {
  planName: string;
}

// ===== 任务结果 =====
export interface TaskResult {
  id: number;
  executionId: string;
  taskId: string;
  type: string;
  status: 'SUCCESS' | 'FAILED' | null;
  payload: string;
  reportedAt: string | null;
}

// ===== 设备 =====
export interface Device {
  deviceId: string;
  userId: string;
  lastSeen: string;
}

// ===== API 请求/响应 =====
export interface CreatePlanRequest {
  name: string;
  description?: string;
  tasks: TaskDef[];
  schedule: ScheduleConfig;
  enabled?: boolean;
}

export type UpdatePlanRequest = Partial<CreatePlanRequest>;

export interface MaaTaskRequest {
  user: string;
  device: string;
}

export interface MaaTaskItem {
  id: string;
  type: TaskType;
  params?: string;
}

export interface MaaTaskResponse {
  tasks: MaaTaskItem[];
}

export interface MaaReportRequest {
  user: string;
  device: string;
  task: string;
  status: 'SUCCESS' | 'FAILED';
  payload: string;
}

// ===== 常量 =====
export const WEEKDAY_OPTIONS = [
  { label: '周日', value: 0 },
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 },
] as const;

export const TASK_TYPE_OPTIONS = [
  { label: '一键长草', value: 'LinkStart' as TaskType },
  { label: '基建换班', value: 'LinkStart-Base' as TaskType },
  { label: '唤醒', value: 'LinkStart-WakeUp' as TaskType },
  { label: '刷关', value: 'LinkStart-Combat' as TaskType },
  { label: '公招', value: 'LinkStart-Recruiting' as TaskType },
  { label: '信用商店', value: 'LinkStart-Mall' as TaskType },
  { label: '任务奖励', value: 'LinkStart-Mission' as TaskType },
  { label: '肉鸽', value: 'LinkStart-AutoRoguelike' as TaskType },
  { label: '生息演算', value: 'LinkStart-Reclamation' as TaskType },
  { label: '截图', value: 'CaptureImage' as TaskType },
  { label: '立即截图', value: 'CaptureImageNow' as TaskType },
  { label: '抽卡一次', value: 'Toolbox-GachaOnce' as TaskType },
  { label: '抽卡十连', value: 'Toolbox-GachaTenTimes' as TaskType },
  { label: '心跳', value: 'HeartBeat' as TaskType },
  { label: '停止任务', value: 'StopTask' as TaskType },
] as const;
