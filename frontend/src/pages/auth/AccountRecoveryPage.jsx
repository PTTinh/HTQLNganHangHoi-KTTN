import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Button, Checkbox, Form, Input, message } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import api from '../../api/client';
import BrandLogo from '../../components/BrandLogo';
import { CodeField, EmailField, NewPasswordFields } from './AccountSecurityFields';
import { showAccountFormError } from './accountFormErrors';

const TITLES = {
  verify: 'Xác minh email',
  forgot: 'Quên mật khẩu',
  reset: 'Đặt lại mật khẩu',
};

export default function AccountRecoveryPage({ mode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [pending, setPending] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [cooldown, setCooldown] = useState(0);
  const [updateRegistration, setUpdateRegistration] = useState(true);
  const email = location.state?.email;
  const teacherRegistration = location.state?.role === 'teacher';
  const verificationProof = email ? location.state?.verificationProof : null;
  const claimMode = !verificationProof && location.state?.claim === true;
  const requiresVerificationPassword = !verificationProof && (claimMode || location.state?.requiresPassword === true);
  const canVerify = Boolean(verificationProof || requiresVerificationPassword);
  const resetParams = new URLSearchParams(location.hash.slice(1));
  const resetToken = resetParams.get('token');
  const resetEmail = resetParams.get('email');
  const validLink = Boolean(resetToken && resetEmail);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setTimeout(() => {
      setCooldown((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const run = async (action, values) => {
    setPending(action);
    setFeedback(null);

    try {
      const { data } = await api.post('/auth/' + action, values);
      if (action === 'email/verification/confirm' || action === 'reset-password') {
        message.success(data?.message || (teacherRegistration
          ? 'Đã xác minh email. Tài khoản Giáo viên đang chờ quản trị viên duyệt.'
          : 'Xác minh email thành công.'));
        navigate('/login', { replace: true, state: { email: values.email } });
      } else if (action === 'forgot-password') {
        setCooldown(60);
        setFeedback({
          type: 'info',
          text: data.message,
          detail: 'Liên kết chỉ được gửi nếu email đã được xác minh (hiệu lực 30 phút). Hãy kiểm tra cả mục thư rác (Spam), hoặc liên hệ Quản trị viên nếu tài khoản chưa xác minh email.',
        });
      } else {
        setCooldown(60);
        setFeedback({ type: 'info', text: data.message, detail: 'Hãy kiểm tra cả mục thư rác (Spam).' });
      }
    } catch (error) {
      if (error.response?.status === 429) setCooldown(60);
      const text = showAccountFormError(form, error);
      if (text) setFeedback({ type: 'error', text });
    } finally {
      setPending('');
    }
  };

  const submit = (values) => {
    if (mode === 'verify') {
      const verification = { email: values.email, code: values.code };
      if (verificationProof) {
        return run('email/verification/confirm', { ...verification, verification_proof: verificationProof });
      }

      return run('email/verification/confirm', {
        ...verification,
        password: values.password,
        password_confirmation: values.password_confirmation,
        ...(claimMode && updateRegistration && {
          full_name: values.full_name,
          student_code: values.student_code?.trim() || null,
        }),
      });
    }
    if (mode === 'forgot') return run('forgot-password', values);
    return run('reset-password', { ...values, email: resetEmail, token: resetToken });
  };

  const resend = async () => {
    if (cooldown > 0) return;
    try {
      const values = await form.validateFields(['email']);
      await run('email/verification/resend', values);
    } catch {
      // Ant Design displays errors for the email field.
    }
  };

  return (
    <main className="auth-page-layout account-recovery">
      <div className="login-panel">
        <section className="login-form-card" aria-labelledby="account-recovery-title">
          <BrandLogo size={34} />
          <h1 id="account-recovery-title">{mode === 'verify' && claimMode ? 'Khôi phục đăng ký chờ' : TITLES[mode]}</h1>
          {mode === 'verify' && (
            <p className="account-recovery-intro">
              {requiresVerificationPassword
                ? 'Nhập mã 6 số đã gửi đến email và đặt mật khẩu mới.'
                : canVerify
                  ? 'Nhập mã 6 số đã gửi đến email của bạn.'
                  : 'Đăng nhập bằng mật khẩu đã tạo để tiếp tục xác minh email.'}
              {(teacherRegistration || claimMode) && ' Tài khoản Giáo viên cần được quản trị viên duyệt trước khi đăng nhập.'}
            </p>
          )}
          {mode === 'forgot' && (
            <p className="account-recovery-intro">
              Nhập email đã xác minh để nhận liên kết đặt lại mật khẩu (hiệu lực 30 phút). Nếu tài khoản chưa xác minh email, vui lòng liên hệ Quản trị viên để được cấp liên kết đặt lại.
            </p>
          )}
          {mode === 'reset' && validLink && (
            <p className="account-recovery-intro">
              Đặt mật khẩu mới cho <strong>{resetEmail}</strong>.
            </p>
          )}
          {feedback && (
            <Alert
              type={feedback.type}
              title={feedback.text}
              description={feedback.detail}
              showIcon
              className="account-feedback"
            />
          )}

          {mode === 'reset' && !validLink && (
            <Alert
              type="error"
              title="Liên kết đặt lại mật khẩu không hợp lệ."
              description={<Link to="/forgot-password">Yêu cầu liên kết mới</Link>}
              showIcon
            />
          )}
          {(mode === 'forgot' || (mode === 'reset' && validLink) || (mode === 'verify' && canVerify)) && (
            <Form
              form={form}
              layout="vertical"
              initialValues={{ email }}
              onFinish={submit}
              requiredMark={false}
              disabled={Boolean(pending)}
            >
              {mode !== 'reset' && <EmailField readOnly={Boolean(verificationProof)} />}
              {mode === 'verify' && <CodeField autoFocus={Boolean(verificationProof)} />}
              {mode === 'verify' && claimMode && (
                <div className="account-claim-option">
                  <Checkbox checked={updateRegistration} onChange={(e) => setUpdateRegistration(e.target.checked)}>
                    Cập nhật thông tin đăng ký
                  </Checkbox>
                </div>
              )}
              {mode === 'verify' && claimMode && updateRegistration && (
                <>
                  <Form.Item
                    name="full_name"
                    label="Họ và tên"
                    rules={[
                      { required: true, message: 'Vui lòng nhập họ và tên!' },
                      { min: 2, message: 'Họ và tên tối thiểu 2 ký tự!' },
                    ]}
                  >
                    <Input placeholder="Nguyễn Văn A" autoComplete="name" />
                  </Form.Item>
                  <Form.Item name="student_code" label="Mã học viên (không bắt buộc, chỉ dành cho Học viên)">
                    <Input placeholder="Ví dụ: SV2026001" />
                  </Form.Item>
                </>
              )}
              {(mode === 'reset' || requiresVerificationPassword) && <NewPasswordFields />}
              <div className="account-recovery-actions">
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={Boolean(pending && pending !== 'email/verification/resend')}
                  disabled={mode === 'forgot' && cooldown > 0}
                >
                  {mode === 'verify'
                    ? 'Xác minh email'
                    : mode === 'forgot'
                      ? (cooldown > 0 ? `Gửi lại sau ${cooldown}s` : 'Gửi liên kết đặt lại')
                      : 'Lưu mật khẩu mới'}
                </Button>
                {mode === 'verify' && (
                  <Button
                    onClick={resend}
                    loading={pending === 'email/verification/resend'}
                    disabled={cooldown > 0}
                  >
                    {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : 'Gửi lại mã'}
                  </Button>
                )}
              </div>
            </Form>
          )}
          <div className="account-recovery-links">
            <Link to="/login" state={mode === 'verify' ? { email } : undefined} className="auth-switch-link">
              <ArrowLeftOutlined aria-hidden="true" /> Đăng nhập
            </Link>
            {mode === 'verify' && !canVerify && (
              <Link to="/verify-email" state={{ email, claim: true }} className="auth-switch-link">Khôi phục đăng ký chờ</Link>
            )}
            {mode === 'reset' && validLink && (
              <Link to="/forgot-password" className="auth-switch-link">Yêu cầu liên kết mới</Link>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
