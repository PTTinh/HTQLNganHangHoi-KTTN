import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { loginPath } from '../utils/returnPath';
import { useAuthStore } from '../stores/authStore';

export default function RoleGuard({ roles, children }) {
  const { user, token } = useAuthStore();

  const location = useLocation();

  if (!token || !user) {
    return <Navigate to={loginPath(location)} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    // Redirect to their default homepage according to their role
    if (user.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
    if (user.role === 'teacher') return <Navigate to="/teacher/dashboard" replace />;
    return <Navigate to="/student/dashboard" replace />;
  }

  return children;
}

