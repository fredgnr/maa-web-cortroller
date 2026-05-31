import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import PlansListPage from './pages/PlansListPage';
import PlanEditPage from './pages/PlanEditPage';
import ExecutionHistoryPage from './pages/ExecutionHistoryPage';
import DevicesPage from './pages/DevicesPage';

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Navigate to="/plans" replace />} />
        <Route path="/plans" element={<PlansListPage />} />
        <Route path="/plans/new" element={<PlanEditPage />} />
        <Route path="/plans/:id/edit" element={<PlanEditPage />} />
        <Route path="/executions" element={<ExecutionHistoryPage />} />
        <Route path="/devices" element={<DevicesPage />} />
      </Route>
    </Routes>
  );
}

export default App;
