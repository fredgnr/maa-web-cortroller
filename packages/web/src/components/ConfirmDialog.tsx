import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
} from '@mui/material';

export type ConfirmAction = 'delete' | 'disable' | 'enable' | 'run' | 'save' | 'default';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  action?: ConfirmAction;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}

const ACTION_LABELS: Record<ConfirmAction, { confirm: string; cancel: string; color: 'error' | 'warning' | 'primary' | 'success' }> = {
  delete:  { confirm: '删除',   cancel: '取消', color: 'error' },
  disable: { confirm: '禁用',   cancel: '取消', color: 'warning' },
  enable:  { confirm: '启用',   cancel: '取消', color: 'success' },
  run:     { confirm: '立即执行', cancel: '取消', color: 'primary' },
  save:    { confirm: '保存',   cancel: '取消', color: 'primary' },
  default: { confirm: '确认',   cancel: '取消', color: 'primary' },
};

export default function ConfirmDialog({
  open,
  title,
  message,
  action = 'default',
  onConfirm,
  onCancel,
  loading = false,
}: ConfirmDialogProps) {
  const labels = ACTION_LABELS[action];

  return (
    <Dialog open={open} onClose={loading ? undefined : onCancel} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{message}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={loading}>
          {labels.cancel}
        </Button>
        <Button onClick={onConfirm} color={labels.color} variant="contained" disabled={loading}>
          {labels.confirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
