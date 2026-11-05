import React, { useState } from 'react';
import { Card, Form, Input, Button, Typography, Row, Col, Divider, message, Tag } from 'antd';
import { UserOutlined, LockOutlined, SaveOutlined } from '@ant-design/icons';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';

const { Title } = Typography;

export default function ProfilePage() {
  const { user, updateUser } = useAuthStore();
  const [profileLoading, setProfileLoading] = useState(false);
  const [passLoading, setPassLoading] = useState(false);
  const [passForm] = Form.useForm();

  const handleUpdateProfile = async (values) => {
    setProfileLoading(true);
    try {
      const res = await api.put('/auth/profile', values);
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
      <Title level={3}>Hồ sơ cá nhân</Title>
      <Divider />

      <Row gutter={[24, 24]}>
        <Col xs={24} md={12}>
          <Card title="Thông tin tài khoản" bordered={false}>
            <Form
              layout="vertical"
              initialValues={{
                full_name: user?.full_name,
                email: user?.email,
                student_code: user?.student_code,
              }}
              onFinish={handleUpdateProfile}
            >
              <Form.Item label="Email đăng nhập">
                <Input value={user?.email} disabled />
              </Form.Item>

              <Form.Item label="Vai trò">
                <Tag color={user?.role === 'admin' ? 'red' : user?.role === 'teacher' ? 'blue' : 'green'}>
                  {user?.role?.toUpperCase()}
                </Tag>
              </Form.Item>

              {user?.student_code && (
                <Form.Item label="Mã sinh viên / Học sinh">
                  <Input value={user?.student_code} disabled />
                </Form.Item>
              )}

              <Form.Item
                name="full_name"
                label="Họ và tên"
                rules={[{ required: true, message: 'Vui lòng nhập họ và tên!' }]}
              >
                <Input prefix={<UserOutlined />} />
              </Form.Item>

              <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={profileLoading}>
                Lưu thay đổi
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} md={12}>
          <Card title="Đổi mật khẩu" bordered={false}>
            <Form form={passForm} layout="vertical" onFinish={handleChangePassword}>
              <Form.Item
                name="current_password"
                label="Mật khẩu hiện tại"
                rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại!' }]}
              >
                <Input.Password prefix={<LockOutlined />} />
              </Form.Item>

              <Form.Item
                name="new_password"
                label="Mật khẩu mới"
                rules={[
                  { required: true, message: 'Vui lòng nhập mật khẩu mới!' },
                  { min: 6, message: 'Mật khẩu phải có ít nhất 6 ký tự!' },
                ]}
              >
                <Input.Password prefix={<LockOutlined />} />
              </Form.Item>

              <Form.Item
                name="new_password_confirmation"
                label="Xác nhận mật khẩu mới"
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
              >
                <Input.Password prefix={<LockOutlined />} />
              </Form.Item>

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
