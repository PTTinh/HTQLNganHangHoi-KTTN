import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Button, Checkbox, Form, Input, Radio, Space, message } from 'antd';
import api from '../../api/client';
import BrandLogo from '../../components/BrandLogo';
import { CodeField, EmailField } from './AccountSecurityFields';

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
  const [claimMode, setClaimMode] = useState(() => Boolean(location.state?.claim));
  const selectedRole = Form.useWatch('role', form) || 'student';
  const resetParams = new URLSearchParams(location.hash.slice(1));
  const resetToken = resetParams.get('token');
  const resetEmail = resetParams.get('email');
  const validLink = Boolean(resetToken && resetEmail);

  const run = async (action, values) => {
    setPending(action);
    setFeedback(null);

    try {
      const { data } = await api.post('/auth/' + action, values);
      if (action === 'email/verification/confirm' || action === 'reset-password') {
        message.success(data?.message || 'Xác minh email thành công. Vui lòng đăng nhập.');
        navigate('/login', { replace: true });
      } else {
        setFeedback({ type: 'success', text: data.message });
      }
    } catch (error) {
      const data = error.response?.data;
      const fieldErrors = Object.entries(data?.errors || {})
        .filter(([name]) => form.getFieldInstance(name))
        .map(([name, errors]) => ({ name, errors }));
      if (fieldErrors.length) {
        form.setFields(fieldErrors);
        form.scrollToField(fieldErrors[0].name, { focus: true });
      } else {
        setFeedback({ type: 'error', text: Object.values(data?.errors || {})[0]?.[0] || data?.message || 'Không thể hoàn tất yêu cầu. Vui lòng thử lại.' });
      }
    } finally {
      setPending('');
    }
  };

  const submit = (values) => {
    if (mode === 'verify') {
      return run('email/verification/confirm', {
        email: values.email,
        code: values.code,
        password: values.password,
        password_confirmation: values.password_confirmation,
        ...(claimMode && {
          full_name: values.full_name,
          role: values.role || 'student',
          student_code: values.role === 'teacher' ? null : values.student_code?.trim() || null,
        }),
      });
    }
    if (mode === 'forgot') return run('forgot-password', values);
    return run('reset-password', { ...values, email: resetEmail, token: resetToken });
  };

  const resend = async () => {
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
          <BrandLogo size={38} />
          <h1 id="account-recovery-title">{TITLES[mode]}</h1>
          {mode === 'verify' && <p>Nhập mã 6 số gửi đến email và đặt mật khẩu để hoàn tất xác minh.</p>}
          {mode === 'forgot' && <p>Nhập địa chỉ email đã xác minh để nhận liên kết đặt lại mật khẩu.</p>}
          {feedback && <Alert type={feedback.type} title={feedback.text} showIcon className="account-feedback" />}

          {mode === 'reset' && !validLink ? (
            <Alert
              type="error"
              title="Liên kết đặt lại mật khẩu không hợp lệ."
              description={<Link to="/forgot-password">Yêu cầu liên kết mới</Link>}
              showIcon
            />
          ) : (
            <Form
              form={form}
              layout="vertical"
              initialValues={{ email: location.state?.email, role: 'student' }}
              onFinish={submit}
              requiredMark={false}
              disabled={Boolean(pending)}
            >
              {mode !== 'reset' && <EmailField />}
              {mode === 'verify' && <CodeField />}
              {mode === 'verify' && (
                <div style={{ marginBottom: 14 }}>
                  <Checkbox checked={claimMode} onChange={(e) => setClaimMode(e.target.checked)}>
                    Cập nhật họ tên, vai trò và MSSV của đăng ký chờ
                  </Checkbox>
                </div>
              )}
              {mode === 'verify' && claimMode && (
                <>
                  <Form.Item
                    name="role"
                    label="Vai trò tài khoản"
                    rules={[{ required: true, message: 'Vui lòng chọn vai trò!' }]}
                  >
                    <Radio.Group className="auth-role-picker">
                      <Radio.Button value="student">Học sinh / Sinh viên</Radio.Button>
                      <Radio.Button value="teacher">Giáo viên</Radio.Button>
                    </Radio.Group>
                  </Form.Item>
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
                  {selectedRole === 'student' && (
                    <Form.Item name="student_code" label="Mã học sinh / sinh viên (không bắt buộc)">
                      <Input placeholder="Ví dụ: SV2026001" />
                    </Form.Item>
                  )}
                </>
              )}
              {(mode === 'reset' || mode === 'verify') && (
                <>
                  <Form.Item name="password" label="Mật khẩu mới" rules={[
                    { required: true, message: 'Vui lòng nhập mật khẩu mới.' },
                    { min: 6, max: 100, message: 'Mật khẩu phải từ 6 đến 100 ký tự.' },
                  ]}>
                    <Input.Password autoComplete="new-password" />
                  </Form.Item>
                  <Form.Item name="password_confirmation" label="Xác nhận mật khẩu mới"
                    dependencies={['password']} rules={[
                      { required: true, message: 'Vui lòng nhập lại mật khẩu mới.' },
                      ({ getFieldValue }) => ({
                        validator: (_, value) => !value || value === getFieldValue('password')
                          ? Promise.resolve()
                          : Promise.reject(new Error('Xác nhận mật khẩu không khớp.')),
                      }),
                    ]}>
                    <Input.Password autoComplete="new-password" />
                  </Form.Item>
                </>
              )}
              <Space direction="vertical" className="account-action-stack">
                <Button type="primary" block htmlType="submit" loading={Boolean(pending && pending !== 'email/verification/resend')}>
                  {mode === 'verify' ? (claimMode ? 'Xác minh & tiếp quản tài khoản' : 'Xác minh email') : mode === 'forgot' ? 'Gửi liên kết đặt lại' : 'Lưu mật khẩu mới'}
                </Button>
                {mode === 'verify' && <Button block onClick={resend} loading={pending === 'email/verification/resend'}>Gửi lại mã</Button>}
              </Space>
            </Form>
          )}
          <div className="auth-switch-row">
            <Link to="/login" className="auth-switch-link">Quay lại đăng nhập</Link>
            {mode === 'reset' && validLink && (
              <> · <Link to="/forgot-password" className="auth-switch-link">Yêu cầu liên kết mới</Link></>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
