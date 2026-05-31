import { useState } from 'react';
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Collapse,
  IconButton,
  TablePagination,
} from '@mui/material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import { useQuery } from '@tanstack/react-query';
import { fetchExecutions, fetchExecution } from '../api/client';
import type { PlanExecution, TaskResult } from '../types';

/** 状态对应的 Chip */
function StatusChip({ status }: { status: PlanExecution['status'] }) {
  const map: Record<string, { label: string; color: 'default' | 'primary' | 'success' | 'error' }> =
    {
      pending: { label: '待执行', color: 'default' },
      running: { label: '执行中', color: 'primary' },
      completed: { label: '已完成', color: 'success' },
      failed: { label: '失败', color: 'error' },
    };
  const info = map[status] || { label: status, color: 'default' as const };
  return <Chip label={info.label} color={info.color} size="small" />;
}

/** 任务结果状态 */
function TaskStatus({ status }: { status: TaskResult['status'] }) {
  if (!status) return <Chip label="等待中" size="small" variant="outlined" />;
  return status === 'SUCCESS' ? (
    <Chip label="成功" color="success" size="small" />
  ) : (
    <Chip label="失败" color="error" size="small" />
  );
}

/** 单行展开内部的任务结果列表 */
function ExpandableRow({ execution }: { execution: PlanExecution }) {
  const [open, setOpen] = useState(false);
  const [fetchedId, setFetchedId] = useState<string | null>(null);

  // 点击展开时按需加载详情
  const { data: detail, isFetching } = useQuery({
    queryKey: ['execution', execution.id],
    queryFn: () => fetchExecution(execution.id),
    enabled: open && fetchedId === execution.id,
    staleTime: 30_000,
  });

  const handleToggle = () => {
    if (!open) {
      setFetchedId(execution.id);
    }
    setOpen(!open);
  };

  const results = detail?.results || [];

  return (
    <>
      <TableRow hover>
        <TableCell>
          <IconButton size="small" onClick={handleToggle}>
            {open ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
          </IconButton>
        </TableCell>
        <TableCell>{execution.planName || '-'}</TableCell>
        <TableCell>
          <Typography variant="body2" fontFamily="monospace">
            {execution.deviceId?.slice(0, 12) || '-'}…
          </Typography>
        </TableCell>
        <TableCell>
          <StatusChip status={execution.status} />
        </TableCell>
        <TableCell>
          {execution.completedCount} / {execution.taskCount}
        </TableCell>
        <TableCell>
          {execution.startedAt
            ? new Date(execution.startedAt).toLocaleString('zh-CN')
            : '-'}
        </TableCell>
        <TableCell>
          {execution.completedAt
            ? new Date(execution.completedAt).toLocaleString('zh-CN')
            : '-'}
        </TableCell>
      </TableRow>

      {/* 展开的子行 */}
      <TableRow>
        <TableCell sx={{ py: 0 }} colSpan={7}>
          <Collapse in={open} timeout="auto" unmountOnExit>
            <Box sx={{ py: 2, pl: 6 }}>
              {isFetching ? (
                <Typography variant="body2" color="text.secondary">
                  加载中...
                </Typography>
              ) : results.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  暂无任务结果
                </Typography>
              ) : (
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>任务 ID</TableCell>
                      <TableCell>类型</TableCell>
                      <TableCell>状态</TableCell>
                      <TableCell>上报时间</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {results.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>
                          <Typography variant="body2" fontFamily="monospace" fontSize={12}>
                            {r.taskId?.slice(0, 12)}…
                          </Typography>
                        </TableCell>
                        <TableCell>{r.type}</TableCell>
                        <TableCell>
                          <TaskStatus status={r.status} />
                        </TableCell>
                        <TableCell>
                          {r.reportedAt
                            ? new Date(r.reportedAt).toLocaleString('zh-CN')
                            : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Box>
          </Collapse>
        </TableCell>
      </TableRow>
    </>
  );
}

export default function ExecutionHistoryPage() {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);

  const { data: executions = [], isLoading } = useQuery({
    queryKey: ['executions'],
    queryFn: () => fetchExecutions(100),
    refetchInterval: 10_000, // 每 10 秒自动刷新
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
      <Typography variant="h5" fontWeight={600} sx={{ mb: 3 }}>
        执行历史
      </Typography>

      {executions.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <Typography variant="h6" color="text.secondary" gutterBottom>
            暂无执行记录
          </Typography>
          <Typography variant="body2" color="text.secondary">
            当有任务计划被触发执行后，记录会出现在这里
          </Typography>
        </Box>
      ) : (
        <Paper variant="outlined">
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ width: 50 }} />
                  <TableCell>计划</TableCell>
                  <TableCell>设备</TableCell>
                  <TableCell>状态</TableCell>
                  <TableCell>进度</TableCell>
                  <TableCell>开始时间</TableCell>
                  <TableCell>完成时间</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {executions
                  .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                  .map((exe) => (
                    <ExpandableRow key={exe.id} execution={exe} />
                  ))}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            component="div"
            count={executions.length}
            page={page}
            onPageChange={(_, p) => setPage(p)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(e) => {
              setRowsPerPage(parseInt(e.target.value, 10));
              setPage(0);
            }}
            rowsPerPageOptions={[10, 25, 50]}
            labelRowsPerPage="每页行数"
          />
        </Paper>
      )}
    </Box>
  );
}
