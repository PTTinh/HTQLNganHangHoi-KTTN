import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Form, Input, Button, message, notification } from 'antd';
import {
  ArrowRightOutlined,
  FileTextOutlined,
  LockOutlined,
  MailOutlined,
  RiseOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import BrandLogo, { ExamCapSvg } from '../../components/BrandLogo';
import AppFooter from '../../components/AppFooter';
import workspaceIllustration from '../../assets/illustrations/workspace.svg';

const FEATURES = [
  {
    icon: <FileTextOutlined />,
    title: 'Bóc tách tự động đề thi từ file Word (.docx) & PDF',
    desc: 'Hỗ trợ công thức toán học, hình ảnh và nhận diện đáp án chuẩn xác',
  },
  {
    icon: <RiseOutlined />,
    title: 'Sinh đề tự động theo Ma trận nhận thức Bloom 4 cấp độ',
    desc: 'Phân bổ hợp lý Nhận biết, Thông hiểu, Vận dụng và Vận dụng cao',
  },
  {
    icon: <SafetyCertificateOutlined />,
    title: 'Giám sát phòng thi trực tiếp & Chống gian lận thời gian thực',
    desc: 'Đồng bộ đáp án liên tục, khóa toàn màn hình và cảnh báo vi phạm tức thì',
  },
];

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [notify, notificationHolder] = notification.useNotification();
  const { login } = useAuthStore();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [form] = Form.useForm();

  const handleLogin = async (values) => {
    setLoading(true);
    notify.destroy('login-feedback');
    try {
      const res = await api.post('/auth/login', values);
      const { user, access_token } = res.data;
      login(user, access_token);
      message.success(`Xin chào ${user.full_name}!`);

      if (user.role === 'admin') {
        navigate('/admin/dashboard');
      } else if (user.role === 'teacher') {
        navigate('/teacher/dashboard');
      } else {
        navigate('/student/dashboard');
      }
    } catch (err) {
      const data = err.response?.data;
      if (data?.code === 'EMAIL_VERIFICATION_REQUIRED') {
        navigate('/verify-email', {
          state: {
            email: values.email.trim().toLowerCase(),
            verificationProof: data.verification_proof,
            role: data.role,
            requiresPassword: !data.verification_proof,
          },
        });
        return;
      }
      const awaitingApproval = data?.code === 'TEACHER_APPROVAL_PENDING';
      notify[awaitingApproval ? 'info' : 'error']({
        key: 'login-feedback',
        role: awaitingApproval ? 'status' : 'alert',
        title: awaitingApproval ? 'Tài khoản đang chờ duyệt' : 'Không thể đăng nhập',
        description: err.response?.status < 500 && data?.message
          ? data.message
          : 'Không thể kết nối với hệ thống. Vui lòng thử lại.',
        placement: 'top',
        className: 'auth-login-notification',
        duration: 6,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page-layout">
      {notificationHolder}
      <div className="login-shell">
        <div className="login-hero">
          <img className="login-workspace" src={workspaceIllustration} alt="" aria-hidden="true" width="640" height="400" />
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              right: -60,
              top: -40,
              opacity: 0.06,
              color: '#93c5fd',
              pointerEvents: 'none',
            }}
          >
            <ExamCapSvg size={340} color="currentColor" accent="currentColor" />
          </div>

          <div style={{ position: 'relative', zIndex: 1 }}>
            <BrandLogo dark size="lg" />
          </div>

          <div className="login-hero-copy">
            <h1 className="login-hero-title">
              Hệ Thống Quản Lý
              <br />
              <span style={{ color: '#60a5fa' }}>Ngân Hàng Câu Hỏi &amp;</span>
              <br />
              Thi Trắc Nghiệm Trực Tuyến
            </h1>

            <div className="login-hero-features">
              {FEATURES.map((item) => (
                <div key={item.title} className="login-hero-feature">
                  <span className="login-hero-feature-icon">{item.icon}</span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: '#f8fafc', lineHeight: 1.4 }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: 12.5, color: '#94a3b8', marginTop: 2 }}>{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              position: 'relative',
              zIndex: 1,
              fontSize: 11.5,
              fontWeight: 600,
              letterSpacing: '0.18em',
              color: '#94a3b8',
            }}
          >
            HỌC · KIỂM TRA · PHÁT TRIỂN
          </div>
        </div>

        <div className="login-panel">
          <div className="login-form-card">
            <div className="login-mobile-brand">
              <BrandLogo size={38} />
            </div>

            <div style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--brand-primary)', marginBottom: 4 }}>
                  Chào mừng trở lại
                </div>
                <h2
                  style={{
                    margin: 0,
                    fontSize: 24,
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    letterSpacing: '-0.02em',
                  }}
                >
                  Đăng nhập hệ thống
                </h2>
                <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                  Nhập email và mật khẩu để truy cập hệ thống thi trực tuyến
                </p>
              </div>
            </div>

            <Form
              form={form}
              layout="vertical"
              initialValues={{ email: state?.email }}
              onFinish={handleLogin}
              requiredMark={false}
            >
              <Form.Item
                name="email"
                label={<span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Địa chỉ Email</span>}
                rules={[
                  { required: true, message: 'Vui lòng nhập địa chỉ email!' },
                  { type: 'email', message: 'Email không đúng định dạng!' },
                ]}
                style={{ marginBottom: 16 }}
              >
                <Input
                  prefix={<MailOutlined style={{ color: '#94a3b8' }} />}
                  placeholder="Ví dụ: nguyenvana@gmail.com"
                  size="large"
                  autoComplete="username"
                  inputMode="email"
                />
              </Form.Item>

              <Form.Item
                name="password"
                label={<span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Mật khẩu</span>}
                rules={[{ required: true, message: 'Vui lòng nhập mật khẩu!' }]}
                style={{ marginBottom: 22 }}
              >
                <Input.Password
                  prefix={<LockOutlined style={{ color: '#94a3b8' }} />}
                  placeholder="Nhập mật khẩu"
                  size="large"
                  autoComplete="current-password"
                />
              </Form.Item>

              <Button
                type="primary"
                htmlType="submit"
                size="large"
                loading={loading}
                block
                style={{ height: 44, fontSize: 14.5 }}
              >
                Đăng nhập hệ thống <ArrowRightOutlined style={{ fontSize: 12, marginLeft: 4 }} />
              </Button>
            </Form>

            <div className="auth-switch-row">
              <p><Link to="/forgot-password" className="auth-switch-link">Quên mật khẩu?</Link></p>
              <span>Chưa có tài khoản?</span>{' '}
              <Link to="/register" className="auth-switch-link">
                Đăng ký tài khoản mới
              </Link>
            </div>
          </div>
        </div>
      </div>

      <AppFooter />
    </div>
  );
}
