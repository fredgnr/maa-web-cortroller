import type { TaskType } from './types/task';

/** 星期选项 */
export const WEEKDAY_OPTIONS = [
  { label: '周日', value: 0 },
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 },
] as const;

/** 执行时间：每半小时一档 */
export const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2);
  const m = i % 2 === 0 ? '00' : '30';
  return `${String(h).padStart(2, '0')}:${m}`;
});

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
