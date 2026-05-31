import { useState, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import {
  TextField,
  Button,
  Switch,
  FormControlLabel,
  Box,
  Typography,
  Paper,
  ToggleButton,
  ToggleButtonGroup,
  IconButton,
  Chip,
  Select,
  MenuItem,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { TASK_TYPE_OPTIONS, WEEKDAY_OPTIONS } from '../constants';
import TaskItemEditor from './TaskItemEditor';
import type { TaskDef, TaskPlan, CreatePlanRequest, ScheduleConfig } from '../types';

// ---- 可排序任务行 ----
interface SortableTaskItemProps {
  task: TaskDef;
  index: number;
  onChange: (updated: TaskDef) => void;
  onDelete: () => void;
}

function SortableTaskItem({ task, index, onChange, onDelete }: SortableTaskItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <Box ref={setNodeRef} style={style} {...attributes}>
      <TaskItemEditor
        task={task}
        onChange={onChange}
        onDelete={onDelete}
        dragListeners={listeners}
      />
    </Box>
  );
}

// ---- PlanForm ----
interface PlanFormProps {
  initialData?: TaskPlan;
  onSubmit: (data: CreatePlanRequest) => void;
  onCancel: () => void;
  submitting?: boolean;
}

function createEmptyTask(): TaskDef {
  return { id: uuidv4(), type: 'LinkStart' };
}

export default function PlanForm({ initialData, onSubmit, onCancel, submitting = false }: PlanFormProps) {
  const [name, setName] = useState(initialData?.name || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [times, setTimes] = useState<string[]>(initialData?.schedule?.times || []);
  const [days, setDays] = useState<number[]>(initialData?.schedule?.days ?? []);
  const [enabled, setEnabled] = useState(initialData?.enabled ?? true);
  const [tasks, setTasks] = useState<TaskDef[]>(
    initialData?.tasks?.length ? initialData.tasks : [createEmptyTask()],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  // --- 拖拽传感器 ---
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    setTasks((prev) => {
      const oldIndex = prev.findIndex((t) => t.id === active.id);
      const newIndex = prev.findIndex((t) => t.id === over.id);
      if (oldIndex === -1 || newIndex === -1) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  }, []);

  // --- 时间点管理 ---
  const [newHour, setNewHour] = useState('08');
  const [newMinute, setNewMinute] = useState('00');

  const addTime = () => {
    const t = `${newHour.padStart(2, '0')}:${newMinute.padStart(2, '0')}`;
    setTimes((prev) => {
      if (prev.includes(t)) return prev;
      return [...prev, t].sort();
    });
  };

  const removeTime = (t: string) => {
    setTimes((prev) => prev.filter((x) => x !== t));
  };

  // --- 星期管理 ---
  const handleDayToggle = (_event: React.MouseEvent<HTMLElement>, selected: number[]) => {
    setDays(selected.sort((a, b) => a - b));
  };

  // --- 任务管理 ---
  const handleTaskChange = useCallback((index: number, updated: TaskDef) => {
    setTasks((prev) => prev.map((t, i) => (i === index ? updated : t)));
  }, []);

  const handleTaskDelete = useCallback((index: number) => {
    setTasks((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleAddTask = useCallback(() => {
    setTasks((prev) => [...prev, createEmptyTask()]);
  }, []);

  const handleSubmit = () => {
    const newErrors: Record<string, string> = {};
    if (!name.trim()) newErrors.name = '名称不能为空';
    if (times.length === 0) newErrors.times = '请添加至少一个执行时间点';
    if (tasks.length === 0) newErrors.tasks = '至少需要一个任务';
    tasks.forEach((task, i) => {
      if (task.type.startsWith('Settings-') && !task.params?.trim()) {
        newErrors[`task-${i}`] = '配置项需要填写参数';
      }
    });

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    const schedule: ScheduleConfig = { times, days };
    onSubmit({ name: name.trim(), description: description.trim(), schedule, enabled, tasks });
  };

  const scheduleHint =
    days.length === 0
      ? '未选择任何日期，该计划不会自动执行（仅可手动触发）'
      : `每周${days.map((d) => WEEKDAY_OPTIONS[d]?.label).join('、')} 的 ${times.join(', ')} 执行`;

  const taskIds = tasks.map((t) => t.id);

  return (
    <Box sx={{ maxWidth: 700 }}>
      <Typography variant="h6" sx={{ mb: 2 }}>
        {initialData ? '编辑计划' : '新建计划'}
      </Typography>

      <TextField
        label="计划名称"
        value={name}
        onChange={(e) => { setName(e.target.value); setErrors((prev) => ({ ...prev, name: '' })); }}
        error={!!errors.name}
        helperText={errors.name}
        fullWidth size="small" sx={{ mb: 2 }}
      />

      <TextField
        label="描述"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        fullWidth size="small" multiline rows={2} sx={{ mb: 2 }}
      />

      {/* ===== 执行时间配置 ===== */}
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
          <Typography variant="subtitle2">执行时间</Typography>
          <FormControlLabel
            control={<Switch checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />}
            label="启用"
          />
        </Box>

        {/* 时间点选择器 */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <TextField
            label="时"
            type="number"
            value={newHour}
            onChange={(e) => setNewHour(e.target.value)}
            inputProps={{ min: 0, max: 23 }}
            size="small"
            sx={{ width: 80 }}
          />
          <Typography>:</Typography>
          <TextField
            label="分"
            type="number"
            value={newMinute}
            onChange={(e) => setNewMinute(e.target.value)}
            inputProps={{ min: 0, max: 59 }}
            size="small"
            sx={{ width: 80 }}
          />
          <Button variant="outlined" size="small" onClick={addTime} startIcon={<AddIcon />}>
            添加
          </Button>
        </Box>

        {/* 已选时间标签 */}
        {errors.times && <Typography variant="caption" color="error">{errors.times}</Typography>}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: times.length > 0 ? 1.5 : 0 }}>
          {times.map((t) => (
            <Chip
              key={t}
              label={t}
              size="small"
              onDelete={() => removeTime(t)}
              deleteIcon={
                <IconButton size="small" sx={{ p: 0 }}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              }
            />
          ))}
        </Box>

        {/* 星期选择 */}
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          重复日期（可多选）
        </Typography>
        <ToggleButtonGroup value={days} onChange={handleDayToggle} size="small" sx={{ flexWrap: 'wrap', gap: 0.5 }}>
          {WEEKDAY_OPTIONS.map((d) => (
            <ToggleButton key={d.value} value={d.value} sx={{ borderRadius: 1, px: 2 }}>
              {d.label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>

        {/* 预览 */}
        <Typography variant="body2" color="primary" sx={{ mt: 1.5 }}>
          {scheduleHint}
        </Typography>
      </Paper>

      {/* ===== 可拖拽任务列表 ===== */}
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
          <Typography variant="subtitle1">任务列表</Typography>
          <Button variant="outlined" size="small" startIcon={<AddIcon />} onClick={handleAddTask}>
            添加任务
          </Button>
        </Box>

        {errors.tasks && <Typography variant="caption" color="error">{errors.tasks}</Typography>}

        {tasks.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
            暂无任务，点击"添加任务"开始
          </Typography>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
              {tasks.map((task, index) => (
                <Box key={task.id}>
                  <SortableTaskItem
                    task={task}
                    index={index}
                    onChange={(updated) => handleTaskChange(index, updated)}
                    onDelete={() => handleTaskDelete(index)}
                  />
                  {errors[`task-${index}`] && (
                    <Typography variant="caption" color="error" sx={{ ml: 5 }}>
                      {errors[`task-${index}`]}
                    </Typography>
                  )}
                </Box>
              ))}
            </SortableContext>
          </DndContext>
        )}
      </Paper>

      {/* 操作按钮 */}
      <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
        <Button onClick={onCancel} disabled={submitting}>取消</Button>
        <Button onClick={handleSubmit} variant="contained" disabled={submitting}>
          {submitting ? '保存中...' : '保存'}
        </Button>
      </Box>
    </Box>
  );
}
