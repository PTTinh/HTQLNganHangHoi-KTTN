import React, { useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Layout, Dropdown, Drawer, message } from 'antd';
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
  DownOutlined,
  CloseOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../stores/authStore';
import api from '../api/client';
import BrandLogo, { ExamCapSvg } from '../components/BrandLogo';
import AppFooter from '../components/AppFooter';
import booksIllustration from '../assets/illustrations/books.svg';

const { Header, Sider, Content, Footer } = Layout;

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
  if (parts.length >= 2) {
    return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
  }
  return parts[0]?.[0]?.toUpperCase() || 'U';
}

function useIsDrawerViewport() {
  const [isDrawer, setIsDrawer] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 1023px)').matches : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(max-width: 1023px)');
    const handleChange = (e) => setIsDrawer(e.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  return isDrawer;
}

export default function AppLayout() {
  const { user, token, updateUser, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useIsDrawerViewport();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    api
      .get('/auth/me')
      .then((res) => {
        if (!cancelled && res.data?.user) {
          updateUser(res.data.user);
        }
      })
      .catch(() => {
        // 401 and ACCOUNT_LOCKED 403 are handled by the Axios response interceptor.
      });
    return () => {
      cancelled = true;
    };
  }, [token, updateUser]);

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
          label: 'GIẢNG DẠY',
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
        label: 'HỌC TẬP',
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
      label: 'Hồ sơ cá nhân & Đổi mật khẩu',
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
      {!isCompact && (
        <div className="app-sider-watermark" aria-hidden="true">
          <ExamCapSvg size={150} color="currentColor" accent="currentColor" />
        </div>
      )}

      <div className="app-sider-brand-wrap" style={{ display: 'flex', alignItems: 'center' }}>
        <button
          type="button"
          aria-label="Về trang tổng quan"
          onClick={() => handleNavClick(`/${role}/dashboard`)}
          className="app-sider-brand"
          style={{ justifyContent: isCompact ? 'center' : 'flex-start', padding: isCompact ? '0 12px' : '0 18px' }}
        >
          <BrandLogo dark collapsed={isCompact} showTagline={!isCompact} />
        </button>
        {isMobile && (
          <button
            type="button"
            aria-label="Đóng thanh điều hướng"
            onClick={() => setMobileOpen(false)}
            style={{
              background: 'transparent',
              border: 0,
              color: '#cbd5e1',
              padding: '0 16px',
              height: 68,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
            }}
          >
            <CloseOutlined />
          </button>
        )}
      </div>

      <nav className="app-sider-nav" aria-label="Điều hướng chính">
        {navGroups.map((group, idx) => (
          <div key={group.label || idx} style={{ marginBottom: 8 }}>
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
                    padding: isCompact ? '11px 0' : '10px 14px',
                  }}
                >
                  <span className="app-nav-icon">{item.icon}</span>
                  {!isCompact && <span className="app-nav-label">{item.label}</span>}
                </button>
              );
            })}
          </div>
        ))}
        <button type="button" onClick={() => handleNavClick('/profile')}
          className={`app-nav-item ${location.pathname === '/profile' ? 'is-active' : ''}`}
          aria-label="Hồ sơ cá nhân" aria-current={location.pathname === '/profile' ? 'page' : undefined}
          title={isCompact ? 'Hồ sơ cá nhân' : undefined}
          style={{ justifyContent: isCompact ? 'center' : 'flex-start' }}>
          <span className="app-nav-icon"><UserOutlined /></span>
          {!isCompact && <span className="app-nav-label">Hồ sơ cá nhân</span>}
        </button>
      </nav>

      <div className="app-sider-footer">
        {!isCompact && (
          <div className="app-sider-learning" aria-hidden="true">
            <img src={booksIllustration} alt="" width="200" height="150" />
            <p>Tri thức hôm nay.<br /><strong>Tương lai ngày mai.</strong></p>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="app-nav-item app-sider-logout"
          title={isCompact ? 'Đăng xuất' : undefined}
          aria-label="Đăng xuất"
          style={{
            justifyContent: isCompact ? 'center' : 'flex-start',
            padding: isCompact ? '10px 0' : '10px 14px',
          }}
        >
          <span className="app-nav-icon">
            <LogoutOutlined />
          </span>
          {!isCompact && <span>Đăng xuất</span>}
        </button>

        {!isCompact && <div className="app-sider-motto">HỌC · KIỂM TRA · PHÁT TRIỂN</div>}
      </div>
    </div>
  );

  return (
    <Layout className="app-shell">
      <a className="skip-link" href="#main-content">Chuyển đến nội dung chính</a>
      {!isMobile && (
        <Sider
          width={232}
          collapsedWidth={76}
          collapsed={collapsed}
          theme="dark"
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
        size="min(280px, 88vw)"
        className="app-sider-drawer"
        closable={false}
      >
        {renderSidebarContent(false)}
      </Drawer>

      <Layout style={{ background: 'var(--bg-canvas)', minWidth: 0 }}>
        <Header className="app-header">
          <div className="app-header-left">
            <button
              type="button"
              onClick={() => (isMobile ? setMobileOpen(true) : setCollapsed((prev) => !prev))}
              aria-label="Mở hoặc thu gọn thanh điều hướng"
              aria-expanded={isMobile ? mobileOpen : !collapsed}
              className="app-header-toggle"
            >
              <MenuOutlined style={{ fontSize: 16 }} />
            </button>

            <div className="app-header-crumb">
              <span className="app-header-crumb-section">{roleInfo.section}</span>
              <span className="app-header-crumb-sep">/</span>
              <span className="app-header-crumb-current">{breadcrumbTitle}</span>
            </div>
          </div>

          <div className="app-header-right">
            <span className={`app-pill app-header-role ${roleInfo.pillClass}`}>{roleInfo.label}</span>

            <Dropdown menu={{ items: userDropdownItems }} trigger={['click']} placement="bottomRight">
              <button
                type="button"
                aria-label={`Tài khoản ${user?.full_name || 'Người dùng'}`}
                className="app-user-btn"
              >
                <span className="app-user-avatar">{getInitials(user?.full_name)}</span>
                <div className="app-user-meta">
                  <span title={user?.full_name} className="app-user-name">
                    {user?.full_name || 'Người dùng'}
                  </span>
                  <span className="app-user-role-sub">{roleInfo.label}</span>
                </div>
                <DownOutlined style={{ fontSize: 11, color: '#64748b' }} />
              </button>
            </Dropdown>
          </div>
        </Header>

        <Content className="app-content" id="main-content" role="main" tabIndex={-1}>
          <Outlet />
        </Content>

        <Footer className="app-footer-wrap">
          <AppFooter />
        </Footer>
      </Layout>
    </Layout>
  );
}
