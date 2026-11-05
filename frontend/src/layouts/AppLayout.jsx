import React, { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Button, Avatar, Dropdown, Space, Tag, Typography } from 'antd';
import {
  DashboardOutlined,
  UserOutlined,
  BookOutlined,
  TeamOutlined,
  FileWordOutlined,
  FormOutlined,
  LogoutOutlined,
  CheckCircleOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SafetyCertificateOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../stores/authStore';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const roleLabels = {
    admin: { label: 'Quản trị viên', color: 'red' },
    teacher: { label: 'Giáo viên', color: 'blue' },
    student: { label: 'Học sinh', color: 'green' },
  };

  const userRole = user?.role || 'student';
  const roleInfo = roleLabels[userRole] || { label: userRole, color: 'default' };

  let menuItems = [];

  if (userRole === 'admin') {
    menuItems = [
      {
        type: 'group',
        label: collapsed ? null : 'QUẢN TRỊ HỆ THỐNG',
        children: [
          { key: '/admin/dashboard', icon: <DashboardOutlined />, label: 'Tổng quan hệ thống' },
          { key: '/admin/users', icon: <UserOutlined />, label: 'Quản lý Người dùng' },
          { key: '/admin/subjects', icon: <BookOutlined />, label: 'Danh mục Môn học' },
          { key: '/admin/system', icon: <SafetyCertificateOutlined />, label: 'Kiểm duyệt & Cấu hình' },
        ],
      },
      {
        type: 'group',
        label: collapsed ? null : 'GIÁM SÁT ĐÀO TẠO & KHO CHUNG',
        children: [
          { key: '/teacher/classrooms', icon: <TeamOutlined />, label: 'Lớp học toàn trường' },
          { key: '/teacher/questions', icon: <BookOutlined />, label: 'Ngân hàng câu hỏi chung' },
          { key: '/teacher/imports', icon: <FileWordOutlined />, label: 'Bóc tách Word/PDF' },
          { key: '/teacher/exams', icon: <FormOutlined />, label: 'Giám sát Kỳ thi' },
        ],
      },
    ];
  } else if (userRole === 'teacher') {
    menuItems = [
      { key: '/teacher/dashboard', icon: <DashboardOutlined />, label: 'Tổng quan giảng dạy' },
      { key: '/teacher/classrooms', icon: <TeamOutlined />, label: 'Lớp học & Sổ điểm' },
      { key: '/teacher/questions', icon: <BookOutlined />, label: 'Ngân hàng câu hỏi' },
      { key: '/teacher/imports', icon: <FileWordOutlined />, label: 'Bóc tách Word/PDF' },
      { key: '/teacher/exams', icon: <FormOutlined />, label: 'Quản lý Đề thi' },
    ];
  } else {
    menuItems = [
      { key: '/student/dashboard', icon: <DashboardOutlined />, label: 'Góc học tập' },
      { key: '/student/exams', icon: <CheckCircleOutlined />, label: 'Kỳ thi trực tuyến' },
      { key: '/student/practice', icon: <ThunderboltOutlined />, label: 'Tự ôn tập & Sổ câu sai' },
      { key: '/student/classrooms', icon: <TeamOutlined />, label: 'Lớp học của tôi' },
    ];
  }

  const userMenuItems = [
    {
      key: 'profile',
      label: 'Hồ sơ cá nhân',
      icon: <UserOutlined />,
      onClick: () => navigate('/profile'),
    },
    {
      type: 'divider',
    },
    {
      key: 'logout',
      label: 'Đăng xuất',
      icon: <LogoutOutlined />,
      danger: true,
      onClick: handleLogout,
    },
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        theme="light"
        style={{
          boxShadow: '0 2px 8px #f0f1f2',
          zIndex: 10,
        }}
      >
        <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 16px', borderBottom: '1px solid #f0f0f0' }}>
          <Space orientation="horizontal" align="center">
            <FormOutlined style={{ fontSize: 24, color: '#1677ff' }} />
            {!collapsed && (
              <span style={{ fontWeight: 'bold', fontSize: 16, color: '#1677ff', whiteSpace: 'nowrap' }}>
                Azota-Moodle
              </span>
            )}
          </Space>
        </div>

        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ borderRight: 0, marginTop: 8 }}
        />
      </Sider>

      <Layout>
        <Header
          style={{
            padding: '0 24px',
            background: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #f0f0f0',
          }}
        >
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
            style={{ fontSize: '16px', width: 64, height: 64 }}
          />

          <Space size="middle">
            <Tag color={roleInfo.color}>{roleInfo.label}</Tag>
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
              <Space style={{ cursor: 'pointer' }}>
                <Avatar style={{ backgroundColor: '#1677ff' }} icon={<UserOutlined />} />
                <Text strong>{user?.full_name}</Text>
              </Space>
            </Dropdown>
          </Space>
        </Header>

        <Content style={{ margin: '24px 24px 0', overflow: 'initial' }}>
          <div style={{ padding: 24, background: '#fff', borderRadius: 8, minHeight: 500 }}>
            <Outlet />
          </div>
        </Content>

        <Layout.Footer style={{ textAlign: 'center', color: '#8c8c8c' }}>
          Hệ thống Quản lý Ngân hàng Câu hỏi & Tổ chức Thi Trắc nghiệm Trực tuyến ©2026 (Azota + Moodle Model)
        </Layout.Footer>
      </Layout>
    </Layout>
  );
}

