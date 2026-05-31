import { useNavigate, useParams } from 'react-router-dom';
import { Box, Typography, CircularProgress } from '@mui/material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { fetchPlan, createPlan, updatePlan } from '../api/client';
import PlanForm from '../components/PlanForm';
import type { CreatePlanRequest } from '../types';

export default function PlanEditPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // 编辑模式：加载现有数据
  const { data: plan, isLoading } = useQuery({
    queryKey: ['plan', id],
    queryFn: () => fetchPlan(id!),
    enabled: isEdit,
  });

  // 创建 mutation
  const createMutation = useMutation({
    mutationFn: (data: CreatePlanRequest) => createPlan(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans'] });
      toast.success('计划已创建');
      navigate('/plans');
    },
    onError: () => toast.error('创建失败'),
  });

  // 更新 mutation
  const updateMutation = useMutation({
    mutationFn: (data: CreatePlanRequest) => updatePlan(id!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plans'] });
      queryClient.invalidateQueries({ queryKey: ['plan', id] });
      toast.success('计划已更新');
      navigate('/plans');
    },
    onError: () => toast.error('更新失败'),
  });

  const handleSubmit = (data: CreatePlanRequest) => {
    if (isEdit) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  if (isEdit && isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (isEdit && !plan) {
    return (
      <Box sx={{ textAlign: 'center', py: 8 }}>
        <Typography color="error">计划不存在</Typography>
      </Box>
    );
  }

  return (
    <PlanForm
      initialData={plan}
      onSubmit={handleSubmit}
      onCancel={() => navigate('/plans')}
      submitting={createMutation.isPending || updateMutation.isPending}
    />
  );
}
