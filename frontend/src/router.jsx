import React from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import AppLayout from './layouts/AppLayout';
import RoleGuard from './components/RoleGuard';
import { useAuthStore } from './stores/authStore';

function HomeRedirect() {
  const { user, token } = useAuthStore();
  if (!token || !user) return <Navigate to="/login" replace />;
  if (user.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
  if (user.role === 'teacher') return <Navigate to="/teacher/dashboard" replace />;
  return <Navigate to="/student/dashboard" replace />;
}

// Auth
import LoginPage from './pages/auth/LoginPage';
import ProfilePage from './pages/auth/ProfilePage';

// Admin
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import UsersPage from './pages/admin/UsersPage';
import SubjectsPage from './pages/admin/SubjectsPage';
import AdminSystemPage from './pages/admin/AdminSystemPage';

// Teacher
import TeacherDashboardPage from './pages/teacher/TeacherDashboardPage';
import ClassroomsPage from './pages/teacher/ClassroomsPage';
import QuestionBankPage from './pages/teacher/QuestionBankPage';
import ImportPage from './pages/teacher/ImportPage';
import ExamsPage from './pages/teacher/ExamsPage';
import ExamCreateEditPage from './pages/teacher/ExamCreateEditPage';
import ExamReportPage from './pages/teacher/ExamReportPage';

// Student
import StudentDashboardPage from './pages/student/StudentDashboardPage';
import StudentClassroomsPage from './pages/student/StudentClassroomsPage';
import StudentExamsPage from './pages/student/StudentExamsPage';
import StudentPracticePage from './pages/student/StudentPracticePage';
import ExamRoomPage from './pages/student/ExamRoomPage';
import ExamResultPage from './pages/student/ExamResultPage';

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/',
    element: (
      <RoleGuard>
        <AppLayout />
      </RoleGuard>
    ),
    children: [
      {
        index: true,
        element: <HomeRedirect />,
      },
      {
        path: 'profile',
        element: <ProfilePage />,
      },

      // Admin routes
      {
        path: 'admin/dashboard',
        element: (
          <RoleGuard roles={['admin']}>
            <AdminDashboardPage />
          </RoleGuard>
        ),
      },
      {
        path: 'admin/users',
        element: (
          <RoleGuard roles={['admin']}>
            <UsersPage />
          </RoleGuard>
        ),
      },
      {
        path: 'admin/subjects',
        element: (
          <RoleGuard roles={['admin']}>
            <SubjectsPage />
          </RoleGuard>
        ),
      },
      {
        path: 'admin/system',
        element: (
          <RoleGuard roles={['admin']}>
            <AdminSystemPage />
          </RoleGuard>
        ),
      },

      // Teacher routes
      {
        path: 'teacher/dashboard',
        element: (
          <RoleGuard roles={['teacher', 'admin']}>
            <TeacherDashboardPage />
          </RoleGuard>
        ),
      },
      {
        path: 'teacher/classrooms',
        element: (
          <RoleGuard roles={['teacher', 'admin']}>
            <ClassroomsPage />
          </RoleGuard>
        ),
      },
      {
        path: 'teacher/questions',
        element: (
          <RoleGuard roles={['teacher', 'admin']}>
            <QuestionBankPage />
          </RoleGuard>
        ),
      },
      {
        path: 'teacher/imports',
        element: (
          <RoleGuard roles={['teacher', 'admin']}>
            <ImportPage />
          </RoleGuard>
        ),
      },
      {
        path: 'teacher/exams',
        element: (
          <RoleGuard roles={['teacher', 'admin']}>
            <ExamsPage />
          </RoleGuard>
        ),
      },
      {
        path: 'teacher/exams/create',
        element: (
          <RoleGuard roles={['teacher', 'admin']}>
            <ExamCreateEditPage />
          </RoleGuard>
        ),
      },
      {
        path: 'teacher/exams/:id/edit',
        element: (
          <RoleGuard roles={['teacher', 'admin']}>
            <ExamCreateEditPage />
          </RoleGuard>
        ),
      },
      {
        path: 'teacher/exams/:id/report',
        element: (
          <RoleGuard roles={['teacher', 'admin']}>
            <ExamReportPage />
          </RoleGuard>
        ),
      },

      // Student routes
      {
        path: 'student/dashboard',
        element: (
          <RoleGuard roles={['student']}>
            <StudentDashboardPage />
          </RoleGuard>
        ),
      },
      {
        path: 'student/classrooms',
        element: (
          <RoleGuard roles={['student']}>
            <StudentClassroomsPage />
          </RoleGuard>
        ),
      },
      {
        path: 'student/exams',
        element: (
          <RoleGuard roles={['student']}>
            <StudentExamsPage />
          </RoleGuard>
        ),
      },
      {
        path: 'student/practice',
        element: (
          <RoleGuard roles={['student']}>
            <StudentPracticePage />
          </RoleGuard>
        ),
      },
      {
        path: 'student/exam-result/:attemptId',
        element: (
          <RoleGuard roles={['student', 'teacher', 'admin']}>
            <ExamResultPage />
          </RoleGuard>
        ),
      },
    ],
  },
  // Standalone Fullscreen Exam Room
  {
    path: '/student/exam-room/:examId',
    element: (
      <RoleGuard roles={['student']}>
        <ExamRoomPage />
      </RoleGuard>
    ),
  },
  {
    path: '*',
    element: <Navigate to="/login" replace />,
  },
]);

