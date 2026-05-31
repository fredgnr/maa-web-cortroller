import {
  Card,
  CardContent,
  CardActions,
  Typography,
  Switch,
  IconButton,
  Chip,
  Box,
  Tooltip,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import type { TaskPlan } from '../types';
import { TASK_TYPE_OPTIONS, WEEKDAY_OPTIONS } from '../constants';

interface PlanCardProps {
  plan: TaskPlan;
  onEdit: () => void;
  onDelete: () => void;
  onToggleEnabled: () => void;
  onRunNow: () => void;
  running?: boolean;
}

function getTaskLabel(type: string): string {
  const opt = TASK_TYPE_OPTIONS.find((t) => t.value === type);
  if (opt) return opt.label;
  if (type.startsWith('Settings-')) return '配置: ' + type.replace('Settings-', '');
  return type;
}

function formatSchedule(times: string[], days: number[]): string {
  if (days.length === 0) return '手动触发（无重复日期）';
  const dayNames = days
    .sort((a, b) => a - b)
    .map((d) => WEEKDAY_OPTIONS.find((w) => w.value === d)?.label || '')
    .filter(Boolean);
  const timeStr = times.join(', ');
  if (days.length === 7) return '每天 ' + timeStr;
  return '每周 ' + dayNames.join('、') + ' ' + timeStr;
}

export default function PlanCard({ plan, onEdit, onDelete, onToggleEnabled, onRunNow, running = false }: PlanCardProps) {
  const scheduleText = formatSchedule(plan.schedule.times, plan.schedule.days);

  return (
    <Card sx={{ opacity: plan.enabled ? 1 : 0.55, transition: 'opacity 0.2s' }}>
      <CardContent sx={{ pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="h6">{plan.name}</Typography>
            {!plan.enabled && <Chip label="已禁用" size="small" color="default" />}
            {running && <Chip label="执行中" size="small" color="success" />}
          </Box>
          <Switch checked={plan.enabled} onChange={onToggleEnabled} size="small" />
        </Box>

        {plan.description ? (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {plan.description}
          </Typography>
        ) : null}

        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          ⏰ {scheduleText}
        </Typography>

        <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
          {plan.tasks.map((task) => (
            <Chip key={task.id} label={getTaskLabel(task.type)} size="small" variant="outlined" />
          ))}
        </Box>
      </CardContent>

      <CardActions sx={{ pt: 0, justifyContent: 'flex-end' }}>
        <Tooltip title="立即执行">
          <IconButton onClick={onRunNow} size="small" color="primary"><PlayArrowIcon /></IconButton>
        </Tooltip>
        <Tooltip title="编辑">
          <IconButton onClick={onEdit} size="small"><EditIcon /></IconButton>
        </Tooltip>
        <Tooltip title="删除">
          <IconButton onClick={onDelete} size="small" color="error"><DeleteIcon /></IconButton>
        </Tooltip>
      </CardActions>
    </Card>
  );
}
