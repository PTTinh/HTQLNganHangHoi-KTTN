import { useLayoutEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Form, Input, Button, Checkbox, message, notification } from 'antd';
import { ArrowRightOutlined, MailOutlined } from '@ant-design/icons';
import { VisiblePassword } from './AccountSecurityFields';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import BrandLogo from '../../components/BrandLogo';
import ColorModeControl from '../../components/ColorModeControl';
import AppFooter from '../../components/AppFooter';
import { returnPath } from '../../utils/returnPath';
import RegisterForm from './RegisterForm';

function LoginForm({ from, initialEmail }) {
  const [loading, setLoading] = useState(false);
  const [notify, notificationHolder] = notification.useNotification();
  const { login } = useAuthStore();
  const navigate = useNavigate();
  const [form] = Form.useForm();

  const handleLogin = async (values) => {
    setLoading(true);
    notify.destroy('login-feedback');
    const { remember, ...credentials } = values;
    try {
      const res = await api.post('/auth/login', credentials);
      const { user, access_token } = res.data;
      login(user, access_token, remember);
      message.success(`Xin chào ${user.full_name}!`);

      navigate(returnPath(from, user.role), { replace: true });
    } catch (err) {
      const data = err.response?.data;
      if (data?.code === 'EMAIL_VERIFICATION_REQUIRED') {
        navigate('/verify-email', {
          state: {
            from,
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
    <>
      {notificationHolder}
      <Form className="auth-entry-form login-entry-form" form={form} layout="vertical" initialValues={{ email: initialEmail, remember: true }} onFinish={handleLogin} requiredMark={false}>
        <Form.Item name="email" label="Email" rules={[
          { required: true, message: 'Vui lòng nhập email.' },
          { type: 'email', message: 'Email không đúng định dạng.' },
        ]}>
          <Input prefix={<MailOutlined aria-hidden="true" />} placeholder="ban@example.com" autoComplete="username" inputMode="email" />
        </Form.Item>
        <div className="login-password-field">
          <Form.Item name="password" label="Mật khẩu" rules={[{ required: true, message: 'Vui lòng nhập mật khẩu.' }]}>
            <VisiblePassword withIcons autoComplete="current-password" />
          </Form.Item>
          <Link to="/forgot-password" className="login-forgot-link">Quên mật khẩu?</Link>
        </div>
        <div className="login-options">
          <Form.Item name="remember" valuePropName="checked" noStyle><Checkbox>Ghi nhớ đăng nhập</Checkbox></Form.Item>
        </div>
        <Button type="primary" htmlType="submit" icon={<ArrowRightOutlined aria-hidden="true" />} iconPlacement="end" loading={loading} block>
          Đăng nhập
        </Button>
      </Form>
    </>
  );
}

export default function LoginPage() {
  const { state, search } = useLocation();
  const params = new URLSearchParams(search);
  const from = params.get('from') || state?.from;
  const registering = params.get('mode') === 'register';
  const headingRef = useRef(null);
  const previousMode = useRef(registering);

  if (registering) params.delete('mode');
  else params.set('mode', 'register');

  useLayoutEffect(() => {
    if (previousMode.current !== registering) {
      const heading = headingRef.current;
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      previousMode.current = registering;
    }
  }, [registering]);

  return (
    <main className="auth-page-layout academic-login" data-auth-mode={registering ? 'register' : 'login'}>
      <div className="login-shell">
        <aside className="login-hero">
          <BrandLogo dark />
          <div className="login-hero-copy">
            <h2 className="login-hero-title">Tạo đề và luyện thi<br />trực tuyến</h2>
            <p>
              <span>Giáo viên soạn đề, tổ chức kiểm tra.</span>
              <span>Học sinh luyện tập, làm bài và xem kết quả.</span>
            </p>
          </div>
        </aside>
        <div className="login-panel">
          <section className="login-form-card" aria-labelledby="account-form-title">
            <div className="login-theme-control">
              <ColorModeControl iconOnly />
            </div>
            <div className="auth-form-pane" key={registering ? 'register' : 'login'}>
              <h1 id="account-form-title" ref={headingRef} tabIndex={-1}>
                {registering ? 'Tạo tài khoản' : 'Đăng nhập'}
              </h1>
              <p className="login-intro">
                {registering ? 'Tham gia lớp học và kỳ thi trực tuyến.' : 'Truy cập lớp học và kỳ thi của bạn.'}
              </p>
              {registering ? <RegisterForm from={from} /> : <LoginForm from={from} initialEmail={state?.email} />}
              <div className="auth-switch-row">
                {registering ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
                <Link
                  to={{ pathname: '/login', search: params.toString() }}
                  state={state}
                  preventScrollReset
                  viewTransition={typeof document.startViewTransition === 'function'}
                  className="auth-switch-link"
                >
                  {registering ? 'Đăng nhập ngay' : 'Đăng ký'}
                </Link>
              </div>
            </div>
          </section>
          <AppFooter compact />
        </div>
      </div>
    </main>
  );
}

export function RegisterRedirect() {
  const { search, hash, state } = useLocation();
  const params = new URLSearchParams(search);
  params.set('mode', 'register');
  return <Navigate to={{ pathname: '/login', search: params.toString(), hash }} replace state={state} />;
}
