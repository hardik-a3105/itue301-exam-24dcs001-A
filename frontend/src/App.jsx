import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import NavBar from './components/NavBar';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import BookParcelPage from './pages/BookParcelPage';
import MyParcelsPage from './pages/MyParcelsPage';

// Lazy-loaded: ends up in its own JS chunk, downloaded only when /agent is opened.
const AgentPanel = lazy(() => import('./pages/AgentPanel'));
const ManageParcels = lazy(() => import('./pages/ManageParcels'));
const ManageHubs = lazy(() => import('./pages/ManageHubs'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AdminUsers = lazy(() => import('./pages/AdminUsers'));

function WorkspaceRoute({ role, children }) {
  return <ProtectedRoute role={role}><Suspense fallback={<p className="page state-box" role="status">Loading workspace…</p>}>{children}</Suspense></ProtectedRoute>;
}

export default function App() {
  const { token } = useAuth();

  return (
    <>
      {token && <NavBar />}
      <main>
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route
            path="/book"
            element={
              <ProtectedRoute role="customer">
                <BookParcelPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-parcels"
            element={
              <ProtectedRoute role="customer">
                <MyParcelsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agent"
            element={
              <ProtectedRoute role="agent">
                <Suspense fallback={<p className="page state-box" role="status">Loading agent tools…</p>}>
                  <AgentPanel />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route path="/agent/hubs" element={<WorkspaceRoute role="agent"><ManageHubs /></WorkspaceRoute>} />
          <Route path="/admin" element={<WorkspaceRoute role="admin"><AdminDashboard /></WorkspaceRoute>} />
          <Route path="/admin/parcels" element={<WorkspaceRoute role="admin"><ManageParcels /></WorkspaceRoute>} />
          <Route path="/admin/hubs" element={<WorkspaceRoute role="admin"><ManageHubs /></WorkspaceRoute>} />
          <Route path="/admin/users" element={<WorkspaceRoute role="admin"><AdminUsers /></WorkspaceRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
