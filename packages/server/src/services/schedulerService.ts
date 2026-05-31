import cron from 'node-cron';
import { getEnabledPlans } from '../models/TaskPlan.js';
import { createExecution } from '../models/Execution.js';

let schedulerStarted = false;

export function startScheduler(): void {
  if (schedulerStarted) return;
  schedulerStarted = true;

  // 每分钟检查一次
  cron.schedule('* * * * *', () => {
    try {
      const plans = getEnabledPlans();
      const now = new Date();
      const currentHour = String(now.getHours()).padStart(2, '0');
      const currentMinute = String(now.getMinutes()).padStart(2, '0');
      const currentTime = `${currentHour}:${currentMinute}`;
      const currentDay = now.getDay();

      for (const plan of plans) {
        const { times, days } = plan.schedule;
        if (!days.includes(currentDay)) continue;
        if (!times.includes(currentTime)) continue;

        console.log(`[Scheduler] Triggering plan: ${plan.name} (${plan.id})`);
        createExecution(
          plan.id,
          plan.tasks.map((t) => ({ id: t.id, type: t.type, params: t.params })),
          '',
          '',
        );
      }
    } catch (err) {
      console.error('[Scheduler] Error:', err);
    }
  });

  console.log('[Scheduler] Scheduler started (checking every minute)');
}
