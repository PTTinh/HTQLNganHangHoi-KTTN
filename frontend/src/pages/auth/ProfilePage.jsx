import React, { useState } from 'react';
import { Card, Form, Input, Button, Row, Col, message } from 'antd';
import {
  IdcardOutlined,
  LockOutlined,
  MailOutlined,
  SaveOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import PageHeader from '../../components/PageHeader';
import { getAvatarColor, getInitials } from '../../utils/ui';

const ROLE_BADGE = {
  admin: { label: 'Quản trị viên', cls: 'app-pill--red' },
  teacher: { label: 'Giáo viên', cls: 'app-pill--blue' },
  student: { label: 'Học sinh', cls: 'app-pill--green' },
};

export default function ProfilePage() {
  const { user, updateUser } = useAuthStore();
  const [profileLoading, setProfileLoading] = useState(false);
  const [passLoading, setPassLoading] = useState(false);
  const [profileForm] = Form.useForm();
  const [passForm] = Form.useForm();

  const roleBadge = ROLE_BADGE[user?.role] || {
    label: user?.role || 'Người dùng',
    cls: 'app-pill--slate',
  };

  const handleUpdateProfile = async (values) => {
    setProfileLoading(true);
    try {
      const res = await api.put('/auth/profile', { full_name: values.full_name.trim() });
      updateUser(res.data.user);
      message.success('Cập nhật thông tin tài khoản thành công!');
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể cập nhật thông tin.');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleChangePassword = async (values) => {
    setPassLoading(true);
    try {
      await api.put('/auth/password', values);
      message.success('Đổi mật khẩu thành công!');
      passForm.resetFields();
    } catch (err) {
      message.error(err.response?.data?.message || 'Đổi mật khẩu thất bại.');
    } finally {
      setPassLoading(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Hồ sơ cá nhân"
        subtitle="Quản lý thông tin tài khoản và bảo mật mật khẩu của bạn."
        extra={
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={profileLoading}
            onClick={() => profileForm.submit()}
          >
            Lưu thay đổi
          </Button>
        }
      />

      <Row gutter={[20, 20]}>
        <Col xs={24} lg={12}>
          <Card className="app-card" variant="borderless" styles={{ body: { padding: 24 } }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="kpi-icon kpi-icon--blue" style={{ width: 42, height: 42, fontSize: 18 }}>
                  <UserOutlined />
                </span>
                <div>
                  <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                    Thông tin tài khoản
                  </h2>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    Thông tin định danh trên hệ thống
                  </div>
                </div>
              </div>

              <span
                className="user-avatar-chip"
                style={{
                  width: 42,
                  height: 42,
                  fontSize: 14,
                  background: getAvatarColor(user?.email || user?.full_name),
                }}
              >
                {getInitials(user?.full_name)}
              </span>
            </div>

            <Form
              form={profileForm}
              layout="vertical"
              requiredMark={false}
              initialValues={{
                full_name: user?.full_name,
              }}
              onFinish={handleUpdateProfile}
            >
              <Form.Item label={<span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Email đăng nhập</span>}>
                <Input
                  prefix={<MailOutlined style={{ color: '#94a3b8' }} />}
                  value={user?.email}
                  disabled
                  style={{ background: '#f8fafc', color: 'var(--text-secondary)' }}
                />
              </Form.Item>

              <Row gutter={[14, 0]}>
                <Col xs={24} sm={12}>
                  <Form.Item label={<span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Vai trò</span>}>
                    <div style={{ paddingTop: 4 }}>
                      <span className={`app-pill ${roleBadge.cls}`}>
                        <span className="app-pill-dot" />
                        {roleBadge.label}
                      </span>
                    </div>
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item label={<span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Mã học sinh / định danh</span>}>
                    <Input
                      prefix={<IdcardOutlined style={{ color: '#94a3b8' }} />}
                      value={user?.student_code || '—'}
                      disabled
                      style={{ background: '#f8fafc', color: 'var(--text-secondary)' }}
                    />
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item
                name="full_name"
                label={<span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Họ và tên</span>}
                rules={[
                  { required: true, message: 'Vui lòng nhập họ và tên!' },
                  { whitespace: true, message: 'Họ và tên không được để trống!' },
                ]}
                style={{ marginBottom: 22 }}
              >
                <Input prefix={<UserOutlined style={{ color: '#94a3b8' }} />} placeholder="Nhập họ và tên" />
              </Form.Item>

              <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={profileLoading}>
                Lưu thay đổi
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card className="app-card" variant="borderless" styles={{ body: { padding: 24 } }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
              <span className="kpi-icon kpi-icon--red" style={{ width: 42, height: 42, fontSize: 18 }}>
                <LockOutlined />
              </span>
              <div>
                <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  Đổi mật khẩu
                </h2>
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  Cập nhật mật khẩu định kỳ để bảo vệ tài khoản
                </div>
              </div>
            </div>

            <Form
              form={passForm}
              layout="vertical"
              requiredMark={false}
              onFinish={handleChangePassword}
            >
              <Form.Item
                name="current_password"
                label={<span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Mật khẩu hiện tại</span>}
                rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại!' }]}
              >
                <Input.Password prefix={<LockOutlined style={{ color: '#94a3b8' }} />} placeholder="Nhập mật khẩu hiện tại" />
              </Form.Item>

              <Form.Item
                name="new_password"
                label={<span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Mật khẩu mới</span>}
                rules={[
                  { required: true, message: 'Vui lòng nhập mật khẩu mới!' },
                  { min: 6, message: 'Mật khẩu phải có ít nhất 6 ký tự!' },
                ]}
              >
                <Input.Password prefix={<SafetyCertificateOutlined style={{ color: '#94a3b8' }} />} placeholder="Tối thiểu 6 ký tự" />
              </Form.Item>

              <Form.Item
                name="new_password_confirmation"
                label={<span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Xác nhận mật khẩu mới</span>}
                dependencies={['new_password']}
                rules={[
                  { required: true, message: 'Vui lòng xác nhận lại mật khẩu!' },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue('new_password') === value) {
                        return Promise.resolve();
                      }
                      return Promise.reject(new Error('Mật khẩu xác nhận không khớp!'));
                    },
                  }),
                ]}
                style={{ marginBottom: 16 }}
              >
                <Input.Password prefix={<SafetyCertificateOutlined style={{ color: '#94a3b8' }} />} placeholder="Nhập lại mật khẩu mới" />
              </Form.Item>

              <div className="soft-banner soft-banner--blue" style={{ marginBottom: 20, padding: '10px 14px', fontSize: 12.5 }}>
                <span>Hãy sử dụng mật khẩu mạnh kết hợp chữ hoa, chữ thường và chữ số để bảo vệ tài khoản.</span>
              </div>

              <Button type="primary" htmlType="submit" danger icon={<LockOutlined />} loading={passLoading}>
                Đổi mật khẩu
              </Button>
            </Form>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
