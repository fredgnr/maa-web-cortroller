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

export interface TaskDef {
  id: string;
  type: TaskType;
  params?: string;
}

export interface ScheduleConfig {
  times: string[];   // ["HH:mm", ...] 多个执行时间点
  days: number[];    // 0=Sun ... 6=Sat
}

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

export interface CreatePlanRequest {
  name: string;
  description?: string;
  tasks: TaskDef[];
  schedule: ScheduleConfig;
  enabled?: boolean;
}

export type UpdatePlanRequest = Partial<CreatePlanRequest>;
