import React, { useState } from 'react';
import { Card, Form, Input, Button, Row, Col, message } from 'antd';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import PageHeader from '../../components/PageHeader';

const ROLE_BADGE = {
  admin: { label: 'QUẢN TRỊ VIÊN', cls: 'app-pill--red' },
  teacher: { label: 'GIÁO VIÊN', cls: 'app-pill--blue' },
  student: { label: 'HỌC SINH', cls: 'app-pill--green' },
};

export default function ProfilePage() {
  const { user, updateUser } = useAuthStore();
  const [profileLoading, setProfileLoading] = useState(false);
  const [passLoading, setPassLoading] = useState(false);
  const [profileForm] = Form.useForm();
  const [passForm] = Form.useForm();

  const roleBadge = ROLE_BADGE[user?.role] || {
    label: user?.role?.toUpperCase() || 'NGƯỜI DÙNG',
    cls: 'app-pill--slate',
  };

  const handleUpdateProfile = async (values) => {
    setProfileLoading(true);
    try {
      const res = await api.put('/auth/profile', { full_name: values.full_name });
      updateUser(res.data.user);
      message.success('Cập nhật thông tin thành công!');
    } catch (err) {
      message.error(err.response?.data?.message || 'Có lỗi xảy ra.');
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
        subtitle="Cập nhật thông tin tài khoản và bảo mật của bạn."
        extra={
          <Button
            type="primary"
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
            <h2 style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', margin: '0 0 18px' }}>
              Thông tin tài khoản
            </h2>

            <Form
              form={profileForm}
              layout="vertical"
              requiredMark={false}
              initialValues={{
                full_name: user?.full_name,
              }}
              onFinish={handleUpdateProfile}
            >
              <Form.Item label={<span style={{ fontSize: 12, fontWeight: 500, color: '#334155' }}>Email đăng nhập</span>}>
                <Input
                  value={user?.email}
                  disabled
                  style={{ background: '#f1f5f9', color: '#475569' }}
                />
              </Form.Item>

              <Form.Item label={<span style={{ fontSize: 12, fontWeight: 500, color: '#334155' }}>Vai trò</span>}>
                <div>
                  <span className={`app-pill ${roleBadge.cls}`}>{roleBadge.label}</span>
                </div>
              </Form.Item>

              <Form.Item label={<span style={{ fontSize: 12, fontWeight: 500, color: '#334155' }}>Mã sinh viên / Học sinh</span>}>
                <Input
                  value={user?.student_code || '—'}
                  disabled
                  style={{ background: '#f1f5f9', color: '#475569' }}
                />
              </Form.Item>

              <Form.Item
                name="full_name"
                label={<span style={{ fontSize: 12, fontWeight: 500, color: '#334155' }}>Họ và tên</span>}
                rules={[{ required: true, message: 'Vui lòng nhập họ và tên!' }]}
                style={{ marginBottom: 22 }}
              >
                <Input placeholder="Nhập họ và tên" />
              </Form.Item>

              <Button type="primary" htmlType="submit" loading={profileLoading}>
                Lưu thay đổi
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card className="app-card" variant="borderless" styles={{ body: { padding: 24 } }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', margin: '0 0 18px' }}>
              Đổi mật khẩu
            </h2>

            <Form
              form={passForm}
              layout="vertical"
              requiredMark={false}
              onFinish={handleChangePassword}
            >
              <Form.Item
                name="current_password"
                label={<span style={{ fontSize: 12, fontWeight: 500, color: '#334155' }}>Mật khẩu hiện tại</span>}
                rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại!' }]}
              >
                <Input.Password placeholder="Nhập mật khẩu hiện tại" />
              </Form.Item>

              <Form.Item
                name="new_password"
                label={<span style={{ fontSize: 12, fontWeight: 500, color: '#334155' }}>Mật khẩu mới</span>}
                rules={[
                  { required: true, message: 'Vui lòng nhập mật khẩu mới!' },
                  { min: 6, message: 'Mật khẩu phải có ít nhất 6 ký tự!' },
                ]}
              >
                <Input.Password placeholder="Tối thiểu 6 ký tự" />
              </Form.Item>

              <Form.Item
                name="new_password_confirmation"
                label={<span style={{ fontSize: 12, fontWeight: 500, color: '#334155' }}>Xác nhận mật khẩu mới</span>}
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
                style={{ marginBottom: 14 }}
              >
                <Input.Password placeholder="Nhập lại mật khẩu mới" />
              </Form.Item>

              <p style={{ fontSize: 12, color: '#64748b', marginBottom: 20 }}>
                Hãy sử dụng mật khẩu mạnh để bảo vệ tài khoản.
              </p>

              <Button type="primary" htmlType="submit" danger loading={passLoading}>
                Đổi mật khẩu
              </Button>
            </Form>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
