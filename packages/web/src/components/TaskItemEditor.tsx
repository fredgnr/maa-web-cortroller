import { IconButton, Select, MenuItem, TextField, Box } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import DragHandleIcon from '@mui/icons-material/DragHandle';
import { TASK_TYPE_OPTIONS } from '../constants';
import type { TaskType, TaskDef } from '../types';

interface TaskItemEditorProps {
  task: TaskDef;
  onChange: (updated: TaskDef) => void;
  onDelete: () => void;
  dragListeners?: Record<string, unknown>;
}

export default function TaskItemEditor({ task, onChange, onDelete, dragListeners }: TaskItemEditorProps) {
  const isSettings = task.type.startsWith('Settings-');

  const handleTypeChange = (value: string) => {
    onChange({
      ...task,
      type: value as TaskType,
      params: value.startsWith('Settings-') ? task.params || '' : undefined,
    });
  };

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        py: 1,
      }}
    >
      {/* 拖拽手柄 */}
      <Box
        {...(dragListeners || {})}
        sx={{ cursor: 'grab', display: 'flex', alignItems: 'center', touchAction: 'none' }}
      >
        <DragHandleIcon sx={{ color: 'grey.400' }} />
      </Box>

      {/* 任务类型下拉 */}
      <Select
        value={task.type}
        onChange={(e) => handleTypeChange(e.target.value)}
        size="small"
        sx={{ minWidth: 180 }}
      >
        {TASK_TYPE_OPTIONS.map((opt) => (
          <MenuItem key={opt.value} value={opt.value}>
            {opt.label}
          </MenuItem>
        ))}
      </Select>

      {/* Settings 参数输入 */}
      {isSettings && (
        <TextField
          size="small"
          label="配置项名称"
          placeholder="如 ConnectionAddress"
          value={task.params || ''}
          onChange={(e) => onChange({ ...task, params: e.target.value })}
          sx={{ minWidth: 220 }}
        />
      )}

      {/* 删除按钮 */}
      <IconButton onClick={onDelete} color="error" size="small" sx={{ ml: 'auto' }}>
        <DeleteIcon />
      </IconButton>
    </Box>
  );
}
