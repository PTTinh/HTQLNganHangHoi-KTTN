import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Form, Input, Button, Typography, Alert, Space, Divider, message } from 'antd';
import { UserOutlined, LockOutlined, LoginOutlined } from '@ant-design/icons';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';

const { Title, Text } = Typography;

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const { login } = useAuthStore();
  const navigate = useNavigate();
  const [form] = Form.useForm();

  const handleLogin = async (values) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.post('/auth/login', values);
      const { user, access_token } = res.data;
      login(user, access_token);
      message.success(`Xin chào ${user.full_name}!`);

      if (user.role === 'admin') {
        navigate('/admin/dashboard');
      } else if (user.role === 'teacher') {
        navigate('/teacher/classrooms');
      } else {
        navigate('/student/classrooms');
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (email) => {
    form.setFieldsValue({
      email,
      password: 'password',
    });
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #1890ff 0%, #001529 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
      }}
    >
      <Card
        style={{
          width: 440,
          boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
          borderRadius: 12,
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <Title level={3} style={{ color: '#1677ff', margin: 0 }}>
            HỆ THỐNG THI TRẮC NGHIỆM
          </Title>
          <Text type="secondary">Quản lý ngân hàng câu hỏi và tổ chức thi trực tuyến</Text>
        </div>

        {errorMsg && (
          <Alert
            message={errorMsg}
            type="error"
            showIcon
            style={{ marginBottom: 16 }}
          />
        )}

        <Form form={form} layout="vertical" onFinish={handleLogin}>
          <Form.Item
            name="email"
            label="Địa chỉ Email"
            rules={[
              { required: true, message: 'Vui lòng nhập email!' },
              { type: 'email', message: 'Email không đúng định dạng!' },
            ]}
          >
            <Input prefix={<UserOutlined />} placeholder="Ví dụ: teacher@demo.vn" size="large" />
          </Form.Item>

          <Form.Item
            name="password"
            label="Mật khẩu"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu!' }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="Nhập mật khẩu" size="large" />
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            size="large"
            icon={<LoginOutlined />}
            loading={loading}
            block
            style={{ marginTop: 8 }}
          >
            Đăng nhập hệ thống
          </Button>
        </Form>

        <Divider plain><Text type="secondary" style={{ fontSize: 13 }}>Đăng nhập nhanh (Tài khoản mẫu)</Text></Divider>

        <Space direction="vertical" style={{ width: '100%' }}>
          <Button
            onClick={() => fillDemo('admin@demo.vn')}
            block
            size="small"
            style={{ borderColor: '#ff4d4f', color: '#cf1322' }}
          >
            Quản trị viên (admin@demo.vn)
          </Button>
          <Button
            onClick={() => fillDemo('teacher@demo.vn')}
            block
            size="small"
            style={{ borderColor: '#1677ff', color: '#0958d9' }}
          >
            Giáo viên (teacher@demo.vn)
          </Button>
          <Button
            onClick={() => fillDemo('student1@demo.vn')}
            block
            size="small"
            style={{ borderColor: '#52c41a', color: '#389e0d' }}
          >
            Học sinh (student1@demo.vn)
          </Button>
        </Space>
      </Card>
    </div>
  );
}

