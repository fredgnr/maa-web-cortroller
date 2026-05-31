import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Typography,
  Stack,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { fetchPlans, deletePlan, runPlanNow, updatePlan } from '../api/client';
import PlanCard from '../components/PlanCard';
import ConfirmDialog from '../components/ConfirmDialog';
import type { TaskPlan } from '../types';

export default function PlansListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // 查询计划列表
  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['plans'],
    queryFn: fetchPlans,
  });

  // 删除弹窗状态
  const [deleteTarget, setDeleteTarget] = useState<TaskPlan | null>(null);

  // 删除 mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deletePlan(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans'] });
      toast.success('计划已删除');
      setDeleteTarget(null);
    },
    onError: () => toast.error('删除失败'),
  });

  // 切换启用
  const toggleMutation = useMutation({
    mutationFn: (plan: TaskPlan) => updatePlan(plan.id, { enabled: !plan.enabled }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans'] });
    },
    onError: () => toast.error('操作失败'),
  });

  // 立即执行
  const runMutation = useMutation({
    mutationFn: (id: string) => runPlanNow(id),
    onSuccess: () => {
      toast.success('已创建执行任务，等待 MAA 拉取');
      queryClient.invalidateQueries({ queryKey: ['executions'] });
    },
    onError: () => toast.error('执行失败'),
  });

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <Typography color="text.secondary">加载中...</Typography>
      </Box>
    );
  }

  return (
    <Box>
      {/* 页头 */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h5" fontWeight={600}>
          任务计划
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => navigate('/plans/new')}
        >
          新建计划
        </Button>
      </Box>

      {/* 计划列表 */}
      {plans.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <Typography variant="h6" color="text.secondary" gutterBottom>
            暂无任务计划
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            创建你的第一个计划，让 MAA 自动完成任务
          </Typography>
          <Button variant="outlined" onClick={() => navigate('/plans/new')}>
            创建计划
          </Button>
        </Box>
      ) : (
        <Stack spacing={2}>
          {plans.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              onEdit={() => navigate(`/plans/${plan.id}/edit`)}
              onDelete={() => setDeleteTarget(plan)}
              onToggleEnabled={() => toggleMutation.mutate(plan)}
              onRunNow={() => runMutation.mutate(plan.id)}
            />
          ))}
        </Stack>
      )}

      {/* 删除确认弹窗 */}
      <ConfirmDialog
        open={!!deleteTarget}
        title="删除计划"
        message={`确定要删除计划「${deleteTarget?.name}」吗？此操作不可撤销。`}
        action="delete"
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteMutation.isPending}
      />
    </Box>
  );
}
