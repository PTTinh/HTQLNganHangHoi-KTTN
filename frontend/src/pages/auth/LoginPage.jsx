import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Form, Input, Button, message } from 'antd';
import {
  ArrowRightOutlined,
  ExclamationCircleOutlined,
  FileTextOutlined,
  LockOutlined,
  MailOutlined,
  ReadOutlined,
  RiseOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import BrandLogo, { ExamCapSvg } from '../../components/BrandLogo';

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

const DEMO_ACCOUNTS = [
  {
    email: 'admin@demo.vn',
    label: 'Quản trị viên (admin@demo.vn)',
    icon: <SettingOutlined />,
  },
  {
    email: 'teacher@demo.vn',
    label: 'Giáo viên (teacher@demo.vn)',
    icon: <TeamOutlined />,
  },
  {
    email: 'student1@demo.vn',
    label: 'Học sinh (student1@demo.vn)',
    icon: <ReadOutlined />,
  },
];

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
        navigate('/teacher/dashboard');
      } else {
        navigate('/student/dashboard');
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Email hoặc mật khẩu chưa chính xác.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (email) => {
    setErrorMsg('');
    form.setFieldsValue({
      email,
      password: 'password',
    });
  };

  return (
    <div className="login-shell">
      <div className="login-hero login-dot-grid">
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

        <div style={{ position: 'relative', zIndex: 1, margin: 'auto 0', paddingBlock: 28 }}>
          <h1
            style={{
              fontSize: 38,
              fontWeight: 700,
              lineHeight: 1.24,
              letterSpacing: '-0.025em',
              margin: '0 0 28px',
              color: '#ffffff',
            }}
          >
            Hệ Thống Quản Lý
            <br />
            <span style={{ color: '#60a5fa' }}>Ngân Hàng Câu Hỏi &amp;</span>
            <br />
            Thi Trắc Nghiệm Trực Tuyến
          </h1>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 520 }}>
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
                Vui lòng nhập tài khoản trường cấp để tiếp tục
              </p>
            </div>
          </div>

          {errorMsg && (
            <div role="alert" className="soft-banner soft-banner--red" style={{ marginBottom: 18, padding: '10px 14px' }}>
              <div className="soft-banner-content">
                <ExclamationCircleOutlined />
                <span style={{ fontSize: 13 }}>{errorMsg}</span>
              </div>
            </div>
          )}

          <Form
            form={form}
            layout="vertical"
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
                placeholder="Ví dụ: teacher@demo.vn"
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

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              margin: '22px 0 14px',
              color: 'var(--text-muted)',
              fontSize: 12,
              fontWeight: 500,
            }}
          >
            <span style={{ flex: 1, height: 1, background: 'var(--border-color)' }} />
            <span>Đăng nhập nhanh (Tài khoản mẫu)</span>
            <span style={{ flex: 1, height: 1, background: 'var(--border-color)' }} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => fillDemo(acc.email)}
                className="login-demo-btn"
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ color: 'var(--brand-primary)', fontSize: 15 }}>{acc.icon}</span>
                  <span>{acc.label}</span>
                </span>
                <ArrowRightOutlined style={{ fontSize: 11, color: '#94a3b8' }} />
              </button>
            ))}
          </div>

          <div style={{ marginTop: 18, fontSize: 11.5, color: 'var(--text-muted)', textAlign: 'center' }}>
            Exam System · Tài khoản được cấp bởi đơn vị đào tạo của bạn
          </div>
        </div>
      </div>
    </div>
  );
}
