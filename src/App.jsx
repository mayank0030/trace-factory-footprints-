import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Landing from './pages/Landing.jsx';
import Dashboard from './pages/Dashboard.jsx';
import BatchList from './pages/BatchList.jsx';
import BatchNew from './pages/BatchNew.jsx';
import BatchDetail from './pages/BatchDetail.jsx';
import ReportCard from './pages/ReportCard.jsx';
import Judges from './pages/Judges.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route element={<Layout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/batches" element={<BatchList />} />
        <Route path="/batches/new" element={<BatchNew />} />
        <Route path="/batches/:id" element={<BatchDetail />} />
        <Route path="/report/:id" element={<ReportCard />} />
        <Route path="/judges" element={<Judges />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
