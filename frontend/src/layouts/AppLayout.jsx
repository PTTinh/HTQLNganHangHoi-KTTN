import React, { useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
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
  PlusOutlined,
  BarChartOutlined,
  UserOutlined,
  LogoutOutlined,
  DownOutlined,
  CloseOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../stores/authStore';
import api from '../api/client';
import BrandLogo, { BRAND_NAME } from '../components/BrandLogo';
import ColorModeControl from '../components/ColorModeControl';
import AppFooter from '../components/AppFooter';
import { getPageTitle } from '../utils/pageTitle';

const { Header, Sider, Content } = Layout;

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
          label: '',
          items: [
            { key: '/admin/dashboard', label: 'Tổng quan hệ thống', icon: <AppstoreOutlined /> },
            { key: '/admin/users', label: 'Quản lý người dùng', icon: <TeamOutlined /> },
            { key: '/admin/subjects', label: 'Danh mục môn học', icon: <ReadOutlined /> },
            { key: '/admin/system', label: 'Kiểm duyệt & Cấu hình', icon: <SettingOutlined /> },
          ],
        },
        {
          label: 'ĐÀO TẠO & KHO CHUNG',
          items: [
            { key: '/teacher/classrooms', label: 'Lớp học toàn trường', icon: <TeamOutlined /> },
            { key: '/teacher/questions', label: 'Ngân hàng câu hỏi', icon: <BookOutlined /> },
            { key: '/teacher/imports', label: 'Bóc tách Word/PDF', icon: <FileTextOutlined /> },
            { key: '/teacher/exams', label: 'Danh sách kỳ thi', icon: <SafetyCertificateOutlined /> },
          ],
        },
      ];
    }

    if (role === 'teacher') {
      return [
        {
          label: '',
          items: [
            { key: '/teacher/dashboard', label: 'Tổng quan giảng dạy', icon: <AppstoreOutlined /> },
            { key: '/teacher/classrooms', label: 'Lớp học & Sổ điểm', icon: <TeamOutlined /> },
            { key: '/teacher/questions', label: 'Ngân hàng câu hỏi', icon: <BookOutlined /> },
            { key: '/teacher/imports', label: 'Bóc tách Word/PDF', icon: <FileTextOutlined /> },
          ],
        },
        {
          label: 'KỲ THI',
          items: [
            { key: '/teacher/exams', label: 'Quản lý đề thi', icon: <FileDoneOutlined /> },
            { key: '/teacher/exams/create', label: 'Tạo kỳ thi', icon: <PlusOutlined /> },
            { key: '/teacher/exams?tab=reports', label: 'Báo cáo & Giám sát', icon: <BarChartOutlined /> },
          ],
        },
      ];
    }

    return [
      {
        label: '',
        items: [
          { key: '/student/dashboard', label: 'Góc học tập', icon: <AppstoreOutlined /> },
          { key: '/student/exams', label: 'Kỳ thi trực tuyến', icon: <FileDoneOutlined /> },
          { key: '/student/practice', label: 'Tự ôn tập & Sổ tay câu sai', icon: <BookOutlined /> },
          { key: '/student/classrooms', label: 'Lớp học của tôi', icon: <TeamOutlined /> },
        ],
      },
    ];
  }, [role]);

  const isActivePath = (key) => {
    if (key === '/teacher/exams?tab=reports') return location.search === '?tab=reports' || location.pathname.endsWith('/report');
    if (key === '/teacher/exams' && location.pathname === key) return location.search !== '?tab=reports';
    if (key === '/teacher/exams' && location.pathname.endsWith('/edit')) return true;
    if (key === '/student/exams' && location.pathname.startsWith('/student/exam-result/')) return true;
    return location.pathname === key;
  };

  const breadcrumbTitle = getPageTitle(location.pathname);
  const compactAdminHeader = isMobile && ['/admin/users', '/admin/subjects', '/admin/system'].includes(location.pathname.replace(/\/$/, ''));
  const parentPath = /^\/teacher\/exams\/(create|.+\/(edit|report))$/.test(location.pathname)
    ? '/teacher/exams'
    : location.pathname.startsWith('/student/exam-result/') ? '/student/exams' : null;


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

  const closeNavigation = () => setMobileOpen(false);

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

      <div className="app-sider-brand-wrap" style={{ display: 'flex', alignItems: 'center' }}>
        <Link
          to={`/${role}/dashboard`}
          aria-label={`${BRAND_NAME} · Trang tổng quan`}
          onClick={closeNavigation}
          className="app-sider-brand"
          style={{ justifyContent: isCompact ? 'center' : 'flex-start', padding: isCompact ? '0 12px' : '0 18px' }}
        >
          <BrandLogo dark collapsed={isCompact} role={roleInfo.label} />
        </Link>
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
                <Link
                  key={item.key}
                  to={item.key}
                  onClick={closeNavigation}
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
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="app-sider-footer">
        <Link to="/profile" onClick={closeNavigation}
          className={`app-nav-item ${location.pathname === '/profile' ? 'is-active' : ''}`}
          aria-label="Hồ sơ cá nhân" aria-current={location.pathname === '/profile' ? 'page' : undefined}
          title={isCompact ? 'Hồ sơ cá nhân' : undefined}
          style={{ justifyContent: isCompact ? 'center' : 'flex-start' }}>
          <span className="app-nav-icon"><UserOutlined /></span>
          {!isCompact && <span className="app-nav-label">Hồ sơ cá nhân</span>}
        </Link>
      </div>
    </div>
  );

  return (
    <Layout className="app-shell">
      <a className="skip-link" href="#main-content">Chuyển đến nội dung chính</a>
      {!isMobile && (
        <Sider
          width={260}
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
        <Header className={`app-header${compactAdminHeader ? ' admin-compact-header' : ''}`}>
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
              <Link className="app-header-crumb-section" to={`/${role}/dashboard`}>Trang chủ</Link>
              {parentPath && <><span className="app-header-crumb-sep">/</span><Link className="app-header-crumb-section" to={parentPath}>{getPageTitle(parentPath)}</Link></>}
              <span className="app-header-crumb-sep">/</span>
              <span className="app-header-crumb-current">{breadcrumbTitle}</span>
            </div>
          </div>

          <div className="app-header-right">
            <ColorModeControl iconOnly={compactAdminHeader} />

            <Dropdown menu={{ items: userDropdownItems }} trigger={['click']} placement="bottomRight">
              <button
                type="button"
                aria-label={`${user?.full_name || 'Người dùng'}, ${roleInfo.label} – Mở tài khoản`}
                className="app-user-btn"
              >
                <span aria-hidden="true" className="app-user-avatar">{getInitials(user?.full_name)}</span>
                <div className="app-user-meta">
                  <span title={user?.full_name} className="app-user-name">
                    {user?.full_name || 'Người dùng'}
                  </span>
                </div>
                <DownOutlined style={{ fontSize: 11, color: 'var(--text-muted)' }} />
              </button>
            </Dropdown>
          </div>
        </Header>

        <Content className="app-content" id="main-content" role="main" tabIndex={-1}>
          <Outlet />
        </Content>

        <AppFooter />
      </Layout>
    </Layout>
  );
}
