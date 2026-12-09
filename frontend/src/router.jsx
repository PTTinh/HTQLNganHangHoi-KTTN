import React, { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import AppLayout from './layouts/AppLayout';
import RoleGuard from './components/RoleGuard';
import HomeRedirect from './components/HomeRedirect';
import PageLoader from './components/PageLoader';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import AccountRecoveryPage from './pages/auth/AccountRecoveryPage';

// Lazy-loaded pages so students entering the exam room do not preload teacher/admin bundles
const lazyPage = (loader) => (
  <Suspense fallback={<PageLoader />}>
    {React.createElement(lazy(loader))}
  </Suspense>
);

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/register',
    element: <RegisterPage />,
  },
  {
    path: '/verify-email',
    element: <AccountRecoveryPage key="verify" mode="verify" />,
  },
  {
    path: '/forgot-password',
    element: <AccountRecoveryPage key="forgot" mode="forgot" />,
  },
  {
    path: '/reset-password',
    element: <AccountRecoveryPage key="reset" mode="reset" />,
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
        element: lazyPage(() => import('./pages/auth/ProfilePage')),
      },

      // Admin routes
      {
        path: 'admin/dashboard',
        element: (
          <RoleGuard roles={['admin']}>
            {lazyPage(() => import('./pages/admin/AdminDashboardPage'))}
          </RoleGuard>
        ),
      },
      {
        path: 'admin/users',
        element: (
          <RoleGuard roles={['admin']}>
            {lazyPage(() => import('./pages/admin/UsersPage'))}
          </RoleGuard>
        ),
      },
      {
        path: 'admin/subjects',
        element: (
          <RoleGuard roles={['admin']}>
            {lazyPage(() => import('./pages/admin/SubjectsPage'))}
          </RoleGuard>
        ),
      },
      {
        path: 'admin/system',
        element: (
          <RoleGuard roles={['admin']}>
            {lazyPage(() => import('./pages/admin/AdminSystemPage'))}
          </RoleGuard>
        ),
      },

      // Teacher routes
      {
        path: 'teacher/dashboard',
        element: (
          <RoleGuard roles={['teacher', 'admin']}>
            {lazyPage(() => import('./pages/teacher/TeacherDashboardPage'))}
          </RoleGuard>
        ),
      },
      {
        path: 'teacher/classrooms',
        element: (
          <RoleGuard roles={['teacher', 'admin']}>
            {lazyPage(() => import('./pages/teacher/ClassroomsPage'))}
          </RoleGuard>
        ),
      },
      {
        path: 'teacher/questions',
        element: (
          <RoleGuard roles={['teacher', 'admin']}>
            {lazyPage(() => import('./pages/teacher/QuestionBankPage'))}
          </RoleGuard>
        ),
      },
      {
        path: 'teacher/imports',
        element: (
          <RoleGuard roles={['teacher', 'admin']}>
            {lazyPage(() => import('./pages/teacher/ImportPage'))}
          </RoleGuard>
        ),
      },
      {
        path: 'teacher/exams',
        element: (
          <RoleGuard roles={['teacher', 'admin']}>
            {lazyPage(() => import('./pages/teacher/ExamsPage'))}
          </RoleGuard>
        ),
      },
      {
        path: 'teacher/exams/create',
        element: (
          <RoleGuard roles={['teacher', 'admin']}>
            {lazyPage(() => import('./pages/teacher/ExamCreateEditPage'))}
          </RoleGuard>
        ),
      },
      {
        path: 'teacher/exams/:id/edit',
        element: (
          <RoleGuard roles={['teacher', 'admin']}>
            {lazyPage(() => import('./pages/teacher/ExamCreateEditPage'))}
          </RoleGuard>
        ),
      },
      {
        path: 'teacher/exams/:id/report',
        element: (
          <RoleGuard roles={['teacher', 'admin']}>
            {lazyPage(() => import('./pages/teacher/ExamReportPage'))}
          </RoleGuard>
        ),
      },

      // Student routes
      {
        path: 'student/dashboard',
        element: (
          <RoleGuard roles={['student']}>
            {lazyPage(() => import('./pages/student/StudentDashboardPage'))}
          </RoleGuard>
        ),
      },
      {
        path: 'student/classrooms',
        element: (
          <RoleGuard roles={['student']}>
            {lazyPage(() => import('./pages/student/StudentClassroomsPage'))}
          </RoleGuard>
        ),
      },
      {
        path: 'student/exams',
        element: (
          <RoleGuard roles={['student']}>
            {lazyPage(() => import('./pages/student/StudentExamsPage'))}
          </RoleGuard>
        ),
      },
      {
        path: 'student/practice',
        element: (
          <RoleGuard roles={['student']}>
            {lazyPage(() => import('./pages/student/StudentPracticePage'))}
          </RoleGuard>
        ),
      },
      {
        path: 'student/exam-result/:attemptId',
        element: (
          <RoleGuard roles={['student']}>
            {lazyPage(() => import('./pages/student/ExamResultPage'))}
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
        {lazyPage(() => import('./pages/student/ExamRoomPage'))}
      </RoleGuard>
    ),
  },
  // Standalone Fullscreen Practice Room
  {
    path: '/student/practice-room/mistakes',
    element: (
      <RoleGuard roles={['student']}>
        {lazyPage(() => import('./pages/student/PracticeRoomPage'))}
      </RoleGuard>
    ),
  },
  {
    path: '/student/practice-room/:deckId',
    element: (
      <RoleGuard roles={['student']}>
        {lazyPage(() => import('./pages/student/PracticeRoomPage'))}
      </RoleGuard>
    ),
  },
  {
    path: '*',
    element: <Navigate to="/login" replace />,
  },
]);
