import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Form, Input, Button, Grid, message } from 'antd';
import { ArrowRightOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';

const { useBreakpoint } = Grid;

const FEATURES = [
  {
    num: '01',
    title: 'Bóc tách đề thi tự động',
    desc: 'Từ file Word (.docx) & PDF',
  },
  {
    num: '02',
    title: 'Sinh đề theo ma trận Bloom',
    desc: '4 cấp độ nhận thức, linh hoạt và chính xác',
  },
  {
    num: '03',
    title: 'Giám sát phòng thi trực tiếp',
    desc: 'Chống gian lận thời gian thực',
  },
];

const DEMO_ACCOUNTS = [
  {
    email: 'admin@demo.vn',
    label: 'Quản trị viên · admin@demo.vn',
    bg: '#fef2f2',
    border: '#fecaca',
    color: '#dc2626',
  },
  {
    email: 'teacher@demo.vn',
    label: 'Giáo viên · teacher@demo.vn',
    bg: '#eff6ff',
    border: '#bfdbfe',
    color: '#2563eb',
  },
  {
    email: 'student1@demo.vn',
    label: 'Học sinh · student1@demo.vn',
    bg: '#f0fdf4',
    border: '#bbf7d0',
    color: '#16a34a',
  },
];

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const { login } = useAuthStore();
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const screens = useBreakpoint();
  const showBrandPanel = !!screens.lg;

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
      setErrorMsg(
        err.response?.data?.message || 'Email hoặc mật khẩu chưa chính xác.'
      );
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
    <div style={{ minHeight: '100vh', display: 'flex', background: '#f8fafc' }}>
      {showBrandPanel && (
        <div
          className="login-dot-grid"
          style={{
            width: '45%',
            minWidth: 460,
            maxWidth: 640,
            backgroundColor: '#0f172a',
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '44px 48px 36px',
            color: '#ffffff',
            flexShrink: 0,
          }}
        >
          {/* Subtle decorative radial arc */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: -120,
              left: -140,
              width: 680,
              height: 680,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(29, 78, 216, 0.25) 0%, rgba(19, 38, 77, 0.6) 60%, transparent 72%)',
              border: '1px solid rgba(148, 163, 184, 0.22)',
              pointerEvents: 'none',
            }}
          />

          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              <span
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 4,
                  border: '1.5px solid #cbd5e1',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: 1, background: '#cbd5e1' }} />
              </span>
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  color: '#f8fafc',
                }}
              >
                THI TRẮC NGHIỆM
              </span>
            </div>
          </div>

          <div style={{ position: 'relative', zIndex: 1, margin: 'auto 0' }}>
            <h1
              style={{
                fontSize: 38,
                fontWeight: 700,
                lineHeight: 1.22,
                letterSpacing: '-0.025em',
                margin: '0 0 18px',
                color: '#ffffff',
              }}
            >
              Ngân hàng tri thức.
              <br />
              Vững bước tương lai.
            </h1>

            <p
              style={{
                fontSize: 16,
                lineHeight: 1.55,
                color: '#cbd5e1',
                margin: '0 0 36px',
                maxWidth: 440,
              }}
            >
              Hệ Thống Quản Lý Ngân Hàng Câu Hỏi &amp; Thi Trắc Nghiệm Trực Tuyến
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {FEATURES.map((item) => (
                <div
                  key={item.num}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 16,
                    padding: '15px 18px',
                    borderRadius: 12,
                    background: 'rgba(30, 41, 59, 0.82)',
                    border: '1px solid #334155',
                    backdropFilter: 'blur(6px)',
                  }}
                >
                  <span
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: '#3b82f6',
                      minWidth: 22,
                    }}
                  >
                    {item.num}
                  </span>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#f8fafc', marginBottom: 2 }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: 12, color: '#94a3b8' }}>{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              position: 'relative',
              zIndex: 1,
              fontSize: 11,
              letterSpacing: '0.06em',
              color: '#64748b',
            }}
          >
            NỀN TẢNG THI TRỰC TUYẾN · ©2026
          </div>
        </div>
      )}

      <div
        style={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '28px 20px',
          background: '#f8fafc',
        }}
      >
        <div
          className="login-form-card"
          style={{
            width: '100%',
            maxWidth: 432,
            background: '#ffffff',
            borderRadius: 14,
            border: '1px solid #e2e8f0',
            boxShadow: '0 10px 30px -12px rgba(15, 23, 42, 0.1)',
            padding: '34px 32px 30px',
          }}
        >
          <div style={{ marginBottom: 22 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#2563eb', marginBottom: 4 }}>
              Chào mừng trở lại
            </div>
            <h2
              style={{
                margin: 0,
                fontSize: 24,
                fontWeight: 700,
                color: '#0f172a',
                letterSpacing: '-0.02em',
              }}
            >
              Đăng nhập hệ thống
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: 12, color: '#64748b' }}>
              Vui lòng nhập tài khoản trường cấp để tiếp tục
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 14px',
                borderRadius: 8,
                background: '#fee2e2',
                border: '1px solid #fca5a5',
                color: '#dc2626',
                fontSize: 12,
                fontWeight: 500,
                marginBottom: 18,
              }}
            >
              <ExclamationCircleOutlined />
              <span>{errorMsg}</span>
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
              label={<span style={{ fontSize: 12, fontWeight: 600, color: '#334155' }}>Địa chỉ Email</span>}
              rules={[
                { required: true, message: 'Vui lòng nhập email!' },
                { type: 'email', message: 'Email không đúng định dạng!' },
              ]}
              style={{ marginBottom: 16 }}
            >
              <Input placeholder="Ví dụ: teacher@demo.vn" size="large" autoComplete="username" inputMode="email" />
            </Form.Item>

            <Form.Item
              name="password"
              label={<span style={{ fontSize: 12, fontWeight: 600, color: '#334155' }}>Mật khẩu</span>}
              rules={[{ required: true, message: 'Vui lòng nhập mật khẩu!' }]}
              style={{ marginBottom: 22 }}
            >
              <Input.Password placeholder="Nhập mật khẩu" size="large" autoComplete="current-password" />
            </Form.Item>

            <Button
              type="primary"
              htmlType="submit"
              size="large"
              loading={loading}
              block
              style={{ height: 44, fontSize: 14, fontWeight: 600 }}
            >
              Đăng nhập hệ thống <ArrowRightOutlined style={{ fontSize: 12, marginLeft: 4 }} />
            </Button>
          </Form>

          <div
            style={{
              textAlign: 'center',
              fontSize: 11,
              color: '#64748b',
              margin: '20px 0 12px',
            }}
          >
            Đăng nhập nhanh (Tài khoản mẫu)
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => fillDemo(acc.email)}
                style={{
                  width: '100%',
                  height: 38,
                  borderRadius: 8,
                  background: acc.bg,
                  border: `1px solid ${acc.border}`,
                  color: acc.color,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  transition: 'filter 0.15s ease',
                }}
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginTop: 18, fontSize: 11, color: '#64748b', textAlign: 'center' }}>
          Tài khoản được cấp bởi đơn vị đào tạo của bạn
        </div>
      </div>
    </div>
  );
}
