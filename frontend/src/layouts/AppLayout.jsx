import React, { useMemo, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Layout, Dropdown, Drawer, Grid, message } from 'antd';
import {
  AppstoreOutlined,
  TeamOutlined,
  ReadOutlined,
  SettingOutlined,
  BookOutlined,
  FileTextOutlined,
  FileDoneOutlined,
  SafetyCertificateOutlined,
  MenuOutlined,
  UserOutlined,
  LogoutOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../stores/authStore';
import api from '../api/client';
import BrandLogo from '../components/BrandLogo';

const { Header, Sider, Content, Footer } = Layout;
const { useBreakpoint } = Grid;

const ROLE_CONFIG = {
  admin: {
    label: 'Quản trị viên',
    section: 'Quản trị',
    pillClass: 'app-pill--red',
  },
  teacher: {
    label: 'Giáo viên',
    section: 'Giảng dạy',
    pillClass: 'app-pill--blue',
  },
  student: {
    label: 'Học sinh',
    section: 'Học tập',
    pillClass: 'app-pill--green',
  },
};

const ROUTE_TITLES = {
  '/profile': 'Hồ sơ cá nhân',
  '/admin/dashboard': 'Tổng quan Quản trị Hệ thống',
  '/admin/users': 'Quản lý Người dùng',
  '/admin/subjects': 'Danh mục Môn học',
  '/admin/system': 'Kiểm duyệt & Cấu hình',
  '/teacher/dashboard': 'Tổng quan giảng dạy',
  '/teacher/classrooms': 'Lớp học & Sổ điểm',
  '/teacher/questions': 'Ngân hàng câu hỏi',
  '/teacher/imports': 'Bóc tách Word/PDF',
  '/teacher/exams': 'Quản lý Đề thi',
  '/teacher/exams/create': 'Tạo mới Kỳ thi',
  '/student/dashboard': 'Góc Học Tập & Ôn Luyện',
  '/student/exams': 'Kỳ thi trực tuyến',
  '/student/practice': 'Tự ôn tập & Sổ câu sai',
  '/student/classrooms': 'Lớp học của tôi',
};

function getInitials(fullName) {
  if (!fullName) return 'U';
  const parts = fullName.trim().split(/\s+/);
  return parts[parts.length - 1]?.[0]?.toUpperCase() || 'U';
}

export default function AppLayout() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const screens = useBreakpoint();
  const isMobile = !screens.lg;

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const role = user?.role || 'student';
  const roleInfo = ROLE_CONFIG[role] || ROLE_CONFIG.student;

  const navGroups = useMemo(() => {
    if (role === 'admin') {
      return [
        {
          label: 'QUẢN TRỊ HỆ THỐNG',
          items: [
            { key: '/admin/dashboard', label: 'Tổng quan hệ thống', icon: <AppstoreOutlined /> },
            { key: '/admin/users', label: 'Quản lý Người dùng', icon: <TeamOutlined /> },
            { key: '/admin/subjects', label: 'Danh mục Môn học', icon: <ReadOutlined /> },
            { key: '/admin/system', label: 'Kiểm duyệt & Cấu hình', icon: <SettingOutlined /> },
          ],
        },
        {
          label: 'ĐÀO TẠO & KHO CHUNG',
          items: [
            { key: '/teacher/classrooms', label: 'Lớp học toàn trường', icon: <TeamOutlined /> },
            { key: '/teacher/questions', label: 'Ngân hàng câu hỏi chung', icon: <BookOutlined /> },
            { key: '/teacher/imports', label: 'Bóc tách Word/PDF', icon: <FileTextOutlined /> },
            { key: '/teacher/exams', label: 'Giám sát Kỳ thi', icon: <SafetyCertificateOutlined /> },
          ],
        },
      ];
    }

    if (role === 'teacher') {
      return [
        {
          label: null,
          items: [
            { key: '/teacher/dashboard', label: 'Tổng quan giảng dạy', icon: <AppstoreOutlined /> },
            { key: '/teacher/classrooms', label: 'Lớp học & Sổ điểm', icon: <TeamOutlined /> },
            { key: '/teacher/questions', label: 'Ngân hàng câu hỏi', icon: <BookOutlined /> },
            { key: '/teacher/imports', label: 'Bóc tách Word/PDF', icon: <FileTextOutlined /> },
            { key: '/teacher/exams', label: 'Quản lý Đề thi', icon: <FileDoneOutlined /> },
          ],
        },
      ];
    }

    return [
      {
        label: null,
        items: [
          { key: '/student/dashboard', label: 'Góc học tập', icon: <AppstoreOutlined /> },
          { key: '/student/exams', label: 'Kỳ thi trực tuyến', icon: <FileDoneOutlined /> },
          { key: '/student/practice', label: 'Tự ôn tập & Sổ câu sai', icon: <BookOutlined /> },
          { key: '/student/classrooms', label: 'Lớp học của tôi', icon: <TeamOutlined /> },
        ],
      },
    ];
  }, [role]);

  const isActivePath = (key) => {
    if (location.pathname === key) return true;
    if (key === '/teacher/exams' && location.pathname.startsWith('/teacher/exams/')) return true;
    if (key === '/student/exams' && location.pathname.startsWith('/student/exam-result/')) return true;
    return false;
  };

  const breadcrumbTitle = useMemo(() => {
    if (ROUTE_TITLES[location.pathname]) {
      if (role === 'teacher' && location.pathname === '/teacher/dashboard' && user?.full_name) {
        return `Xin chào, Thầy/Cô ${user.full_name}!`;
      }
      return ROUTE_TITLES[location.pathname];
    }
    if (location.pathname.includes('/edit')) return 'Chỉnh sửa Kỳ thi';
    if (location.pathname.includes('/report')) return 'Báo cáo & Giám sát';
    if (location.pathname.startsWith('/student/exam-result/')) return 'Kết quả bài thi';
    return roleInfo.label;
  }, [location.pathname, role, roleInfo.label, user]);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network/401 errors while clearing session
    } finally {
      logout();
      message.success('Đã đăng xuất');
      navigate('/login');
    }
  };

  const handleNavClick = (path) => {
    navigate(path);
    if (isMobile) setMobileOpen(false);
  };

  const userDropdownItems = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: 'Hồ sơ cá nhân',
      onClick: () => navigate('/profile'),
    },
    { type: 'divider' },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Đăng xuất',
      danger: true,
      onClick: handleLogout,
    },
  ];

  const renderSidebarContent = (isCompact) => (
    <div className="app-sider-inner">
      <button
        type="button"
        aria-label="Về trang tổng quan"
        onClick={() => handleNavClick(`/${role}/dashboard`)}
        style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          padding: isCompact ? '0 20px' : '0 20px',
          cursor: 'pointer',
          flexShrink: 0,
          background: 'transparent',
          border: 0,
          borderBottom: '1px solid #f1f5f9',
          width: '100%',
        }}
      >
        <BrandLogo collapsed={isCompact} />
      </button>

      <div className="app-sider-nav">
        {navGroups.map((group, idx) => (
          <div key={group.label || idx} style={{ marginBottom: 6 }}>
            {group.label && !isCompact && (
              <div className="app-nav-group-label">{group.label}</div>
            )}
            {group.items.map((item) => {
              const active = isActivePath(item.key);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleNavClick(item.key)}
                  className={`app-nav-item ${active ? 'is-active' : ''}`}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  title={isCompact ? item.label : undefined}
                  style={{
                    justifyContent: isCompact ? 'center' : 'flex-start',
                    padding: isCompact ? '10px 0' : '10px 14px',
                  }}
                >
                  <span className="app-nav-icon">{item.icon}</span>
                  {!isCompact && (
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div style={{ padding: '8px 12px 14px', borderTop: '1px solid #f1f5f9', flexShrink: 0 }}>
        {!isCompact && (
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 10,
              padding: '10px 14px',
              marginBottom: 8,
            }}
          >
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: '0.04em',
                color: '#64748b',
                marginBottom: 2,
              }}
            >
              HỌC KỲ HIỆN HÀNH
            </div>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#0f172a' }}>
              Học kỳ 1 · 2026 – 2027
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="app-nav-item"
          title={isCompact ? 'Đăng xuất' : undefined}
          aria-label="Đăng xuất"
          style={{
            justifyContent: isCompact ? 'center' : 'flex-start',
            padding: isCompact ? '10px 0' : '10px 14px',
            color: '#475569',
            marginBottom: 0,
          }}
        >
          <span className="app-nav-icon">
            <LogoutOutlined />
          </span>
          {!isCompact && <span>Đăng xuất</span>}
        </button>
      </div>
    </div>
  );

  return (
    <Layout style={{ minHeight: '100vh', background: '#f8fafc' }}>
      {!isMobile && (
        <Sider
          width={250}
          collapsedWidth={74}
          collapsed={collapsed}
          theme="light"
          className="app-sider"
          style={{
            position: 'sticky',
            top: 0,
            height: '100vh',
            zIndex: 20,
          }}
        >
          {renderSidebarContent(collapsed)}
        </Sider>
      )}

      <Drawer
        placement="left"
        open={isMobile && mobileOpen}
        onClose={() => setMobileOpen(false)}
        size="min(280px, 100vw)"
        title="Điều hướng"
        styles={{ body: { padding: 0 } }}
        closable
      >
        {renderSidebarContent(false)}
      </Drawer>

      <Layout style={{ background: '#f8fafc', minWidth: 0 }}>
        <Header
          style={{
            height: 64,
            lineHeight: '64px',
            background: '#ffffff',
            borderBottom: '1px solid #e2e8f0',
            padding: isMobile ? '0 16px' : '0 28px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'sticky',
            top: 0,
            zIndex: 15,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
            <button
              type="button"
              onClick={() => (isMobile ? setMobileOpen(true) : setCollapsed((prev) => !prev))}
              aria-label="Mở hoặc thu gọn thanh điều hướng"
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                border: '1px solid transparent',
                background: 'transparent',
                color: '#334155',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <MenuOutlined style={{ fontSize: 16 }} />
            </button>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 13,
                color: '#64748b',
                overflow: 'hidden',
                whiteSpace: 'nowrap',
              }}
            >
              <span className="app-header-section">{roleInfo.section}</span>
              <span className="app-header-section" style={{ color: '#cbd5e1' }}>/</span>
              <span
                style={{
                  color: '#334155',
                  fontWeight: 500,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {breadcrumbTitle}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
            <span className={`app-pill app-header-role ${roleInfo.pillClass}`}>{roleInfo.label}</span>

            <Dropdown menu={{ items: userDropdownItems }} trigger={['click']} placement="bottomRight">
              <button
                type="button"
                aria-label={`Tài khoản ${user?.full_name || 'Người dùng'}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 10,
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  padding: '4px 6px',
                  borderRadius: 8,
                  fontFamily: 'inherit',
                }}
              >
                <span
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: '50%',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontSize: 13,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {getInitials(user?.full_name)}
                </span>
                {!isMobile && (
                  <span title={user?.full_name} style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {user?.full_name || 'Người dùng'}
                  </span>
                )}
              </button>
            </Dropdown>
          </div>
        </Header>

        <Content
          style={{
            padding: isMobile ? '18px 16px' : '24px 28px',
            maxWidth: 1440,
            width: '100%',
            margin: '0 auto',
          }}
        >
          <Outlet />
        </Content>

        <Footer
          style={{
            background: 'transparent',
            textAlign: 'center',
            padding: '12px 24px 20px',
            fontSize: 11,
            color: '#64748b',
          }}
        >
          Hệ thống Thi Trắc nghiệm Trực tuyến ©2026
        </Footer>
      </Layout>
    </Layout>
  );
}
