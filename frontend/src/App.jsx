import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';
import { getDashboardPathForRole } from './utils/routeAccess';

import LandingPage from './pages/LandingPage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import AddBatchPage from './pages/AddBatchPage';
import ProductListPage from './pages/ProductListPage';
import WarehouseStockPage from './pages/WarehouseStockPage';
import TemperaturePage from './pages/TemperaturePage';
import TransportOrdersPage from './pages/TransportOrdersPage';
import SpoilageRiskPage from './pages/SpoilageRiskPage';
import CompliancePage from './pages/CompliancePage';
import DiscountSalePage from './pages/DiscountSalePage';
import NgoDonationPage from './pages/NgoDonationPage';
import NotificationsPage from './pages/NotificationsPage';
import ReportsPage from './pages/ReportsPage';
import AdminUsersPage from './pages/AdminUsersPage';
import ProfileSettingsPage from './pages/ProfileSettingsPage';
import ScanPage from './pages/ScanPage';
import TrackBatchPage from './pages/TrackBatchPage';

function RoleDashboardRedirect() {
  const { user } = useAuth();
  return <Navigate to={getDashboardPathForRole(user?.role)} replace />;
}

export default function App() {
  return (
    <Routes>
      {/* Public pages (accessible without login) */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/scan" element={<ScanPage />} />
      <Route path="/track/:batchCode" element={<TrackBatchPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Full-bleed Spatial Glassmorphic Role Dashboards (strictly protected & role-checked) */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <RoleDashboardRedirect />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/dashboard"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/supplier/dashboard"
        element={
          <ProtectedRoute allowedRoles={['supplier']}>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/warehouse/dashboard"
        element={
          <ProtectedRoute allowedRoles={['warehouse_manager']}>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/transporter/dashboard"
        element={
          <ProtectedRoute allowedRoles={['transporter']}>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/retailer/dashboard"
        element={
          <ProtectedRoute allowedRoles={['retailer']}>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/ngo/dashboard"
        element={
          <ProtectedRoute allowedRoles={['ngo']}>
            <DashboardPage />
          </ProtectedRoute>
        }
      />

      {/* Protected Authenticated App Shell for inner management modules */}
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        {/* Private modules with strict RBAC */}
        <Route
          path="/batches/new"
          element={
            <ProtectedRoute allowedRoles={['supplier', 'admin']}>
              <AddBatchPage />
            </ProtectedRoute>
          }
        />
        <Route path="/products" element={<ProductListPage />} />
        <Route
          path="/warehouses"
          element={
            <ProtectedRoute allowedRoles={['warehouse_manager', 'admin']}>
              <WarehouseStockPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/temperature"
          element={
            <ProtectedRoute allowedRoles={['warehouse_manager', 'transporter', 'admin']}>
              <TemperaturePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/transport"
          element={
            <ProtectedRoute allowedRoles={['transporter', 'warehouse_manager', 'supplier', 'admin']}>
              <TransportOrdersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/spoilage-risk"
          element={
            <ProtectedRoute allowedRoles={['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo']}>
              <SpoilageRiskPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/compliance"
          element={
            <ProtectedRoute allowedRoles={['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo']}>
              <CompliancePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/discounts"
          element={
            <ProtectedRoute allowedRoles={['retailer', 'admin']}>
              <DiscountSalePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/donations"
          element={
            <ProtectedRoute allowedRoles={['ngo', 'warehouse_manager', 'admin']}>
              <NgoDonationPage />
            </ProtectedRoute>
          }
        />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route
          path="/reports"
          element={
            <ProtectedRoute allowedRoles={['admin', 'warehouse_manager', 'supplier', 'retailer', 'ngo']}>
              <ReportsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminUsersPage />
            </ProtectedRoute>
          }
        />
        <Route path="/profile" element={<ProfileSettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
