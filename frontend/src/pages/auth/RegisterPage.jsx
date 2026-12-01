import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Form, Input, Button, Checkbox, Radio, message } from 'antd';
import {
  ArrowRightOutlined,
  ExclamationCircleOutlined,
  FileTextOutlined,
  IdcardOutlined,
  LockOutlined,
  MailOutlined,
  ReadOutlined,
  RiseOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import BrandLogo, { ExamCapSvg } from '../../components/BrandLogo';
import AppFooter from '../../components/AppFooter';
import SystemPolicyModal from '../../components/SystemPolicyModal';
import workspaceIllustration from '../../assets/illustrations/workspace.svg';
import NoticeBanner from '../../components/ui/NoticeBanner';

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

export default function RegisterPage() {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingEmailClaim, setPendingEmailClaim] = useState('');
  const [activePolicy, setActivePolicy] = useState(null);
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const selectedRole = Form.useWatch('role', form) || 'student';
  const termsAccepted = Form.useWatch('terms_accepted', form) === true;

  const handleRegister = async (values) => {
    setLoading(true);
    setErrorMsg('');
    setPendingEmailClaim('');
    try {
      const payload = {
        full_name: values.full_name,
        email: values.email,
        role: values.role || 'student',
        student_code: values.role === 'teacher' ? null : values.student_code?.trim() || null,
        password: values.password,
        password_confirmation: values.password_confirmation,
        terms_accepted: values.terms_accepted,
      };
      const res = await api.post('/auth/register', payload);
      message.success(res.data.message);
      navigate('/verify-email', { replace: true, state: { email: res.data.email } });
    } catch (err) {
      const responseData = err.response?.data;
      if (responseData?.code === 'PENDING_REGISTRATION_EXISTS') {
        setPendingEmailClaim(responseData.email || values.email);
      }
      const serverErrors = responseData?.errors;
      if (serverErrors && typeof serverErrors === 'object') {
        const firstKey = Object.keys(serverErrors)[0];
        const firstMsg = serverErrors[firstKey]?.[0];
        setErrorMsg(firstMsg || responseData?.message || 'Thông tin đăng ký chưa hợp lệ.');

        const fieldErrors = Object.entries(serverErrors)
          .filter(([name]) =>
            ['full_name', 'email', 'role', 'student_code', 'password', 'password_confirmation', 'terms_accepted'].includes(name),
          )
          .map(([name, messages]) => ({
            name,
            errors: Array.isArray(messages) ? messages : [String(messages)],
          }));
        if (fieldErrors.length > 0) {
          form.setFields(fieldErrors);
        }
      } else {
        setErrorMsg(err.response?.data?.message || 'Không thể đăng ký tài khoản. Vui lòng thử lại.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page-layout">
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

            <div style={{ marginBottom: 18 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--brand-primary)', marginBottom: 4 }}>
                Tạo tài khoản mới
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
                Đăng ký tài khoản
              </h2>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-muted)' }}>
                Chọn vai trò Học sinh hoặc Giáo viên để bắt đầu sử dụng hệ thống
              </p>
            </div>

            {errorMsg && (
              <div style={{ marginBottom: 16 }}>
                <NoticeBanner
                  tone="red"
                  icon={<ExclamationCircleOutlined />}
                  title={errorMsg}
                  action={
                    pendingEmailClaim ? (
                      <Link
                        to="/verify-email"
                        state={{ email: pendingEmailClaim, claim: true }}
                        className="auth-switch-link"
                        style={{ whiteSpace: 'nowrap' }}
                      >
                        Xác minh &amp; tiếp quản ngay
                      </Link>
                    ) : null
                  }
                />
              </div>
            )}

            <Form
              form={form}
              layout="vertical"
              initialValues={{ role: 'student', terms_accepted: false }}
              onFinish={handleRegister}
              requiredMark={false}
            >
              <Form.Item
                name="role"
                label={<span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Vai trò tài khoản</span>}
                rules={[{ required: true, message: 'Vui lòng chọn vai trò!' }]}
                style={{ marginBottom: 14 }}
              >
                <Radio.Group className="auth-role-picker">
                  <Radio.Button value="student">
                    <span className="auth-role-label"><ReadOutlined aria-hidden="true" /> <span>Học sinh / Sinh viên</span></span>
                  </Radio.Button>
                  <Radio.Button value="teacher">
                    <span className="auth-role-label"><TeamOutlined aria-hidden="true" /> <span>Giáo viên</span></span>
                  </Radio.Button>
                </Radio.Group>
              </Form.Item>

              <Form.Item
                name="full_name"
                label={<span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Họ và tên</span>}
                rules={[
                  { required: true, message: 'Vui lòng nhập họ và tên!' },
                  { min: 2, message: 'Họ và tên tối thiểu 2 ký tự!' },
                  { max: 100, message: 'Họ và tên tối đa 100 ký tự!' },
                ]}
                style={{ marginBottom: 14 }}
              >
                <Input
                  prefix={<UserOutlined style={{ color: '#94a3b8' }} />}
                  placeholder="Nguyễn Văn A"
                  size="large"
                  autoComplete="name"
                />
              </Form.Item>

              <Form.Item
                name="email"
                label={<span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Địa chỉ Email</span>}
                rules={[
                  { required: true, message: 'Vui lòng nhập địa chỉ email!' },
                  { type: 'email', message: 'Email không đúng định dạng!' },
                ]}
                style={{ marginBottom: 14 }}
              >
                <Input
                  prefix={<MailOutlined style={{ color: '#94a3b8' }} />}
                  placeholder="nguyenvana@gmail.com"
                  size="large"
                  autoComplete="email"
                  inputMode="email"
                />
              </Form.Item>

              {selectedRole === 'student' && (
                <Form.Item
                  name="student_code"
                  label={
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                      Mã học sinh / sinh viên <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(không bắt buộc)</span>
                    </span>
                  }
                  rules={[{ max: 50, message: 'Mã học sinh / sinh viên tối đa 50 ký tự!' }]}
                  style={{ marginBottom: 14 }}
                >
                  <Input
                    prefix={<IdcardOutlined style={{ color: '#94a3b8' }} />}
                    placeholder="Ví dụ: SV2026001"
                    size="large"
                  />
                </Form.Item>
              )}

              <Form.Item
                name="password"
                label={<span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Mật khẩu</span>}
                rules={[
                  { required: true, message: 'Vui lòng nhập mật khẩu!' },
                  { min: 6, message: 'Mật khẩu phải có ít nhất 6 ký tự!' },
                ]}
                style={{ marginBottom: 14 }}
              >
                <Input.Password
                  prefix={<LockOutlined style={{ color: '#94a3b8' }} />}
                  placeholder="Tối thiểu 6 ký tự"
                  size="large"
                  autoComplete="new-password"
                />
              </Form.Item>

              <Form.Item
                name="password_confirmation"
                label={<span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Xác nhận mật khẩu</span>}
                dependencies={['password']}
                rules={[
                  { required: true, message: 'Vui lòng nhập lại mật khẩu!' },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue('password') === value) {
                        return Promise.resolve();
                      }
                      return Promise.reject(new Error('Mật khẩu xác nhận không khớp!'));
                    },
                  }),
                ]}
                style={{ marginBottom: 20 }}
              >
                <Input.Password
                  prefix={<LockOutlined style={{ color: '#94a3b8' }} />}
                  placeholder="Nhập lại mật khẩu"
                  size="large"
                  autoComplete="new-password"
                />
              </Form.Item>

              <div className="auth-registration-policies">
                <div className="auth-policy-links">
                  <button type="button" className="auth-switch-link" onClick={() => setActivePolicy('terms')}>
                    Điều khoản sử dụng
                  </button>
                  <button type="button" className="auth-switch-link" onClick={() => setActivePolicy('privacy')}>
                    Thông báo quyền riêng tư
                  </button>
                </div>
                <Form.Item
                  name="terms_accepted"
                  valuePropName="checked"
                  rules={[{
                    validator: (_, accepted) => accepted === true
                      ? Promise.resolve()
                      : Promise.reject(new Error('Vui lòng đồng ý với Điều khoản sử dụng để đăng ký.')),
                  }]}
                  validateTrigger={[]}
                  className="auth-terms-field"
                >
                  <Checkbox>Tôi đồng ý với Điều khoản sử dụng</Checkbox>
                </Form.Item>
              </div>

              <Button
                type="primary"
                htmlType="submit"
                size="large"
                loading={loading}
                disabled={!termsAccepted}
                block
                style={{ height: 44, fontSize: 14.5 }}
              >
                Đăng ký tài khoản <ArrowRightOutlined style={{ fontSize: 12, marginLeft: 4 }} />
              </Button>
            </Form>

            <div className="auth-switch-row">
              <span>Đã có tài khoản?</span>{' '}
              <Link to="/login" className="auth-switch-link">
                Đăng nhập ngay
              </Link>
            </div>
          </div>
        </div>
      </div>

      <AppFooter />
      <SystemPolicyModal policy={activePolicy} onClose={() => setActivePolicy(null)} />
    </div>
  );
}
