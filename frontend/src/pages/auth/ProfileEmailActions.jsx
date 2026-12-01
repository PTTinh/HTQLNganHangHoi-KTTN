import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Form, Input, Modal, Space, message } from 'antd';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import { CodeField, EmailField } from './AccountSecurityFields';

export default function ProfileEmailActions() {
  const { user, updateUser, logout } = useAuthStore();
  const navigate = useNavigate();
  const [step, setStep] = useState(null);
  const [newEmail, setNewEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const open = (nextStep) => {
    setFeedback(null);
    setStep(nextStep);
  };

  const run = async (action) => {
    setBusy(true);
    setFeedback(null);
    try {
      await action();
    } catch (error) {
      const data = error.response?.data;
      setFeedback({ type: 'error', text: Object.values(data?.errors || {})[0]?.[0] || data?.message || 'Không thể hoàn tất yêu cầu. Vui lòng thử lại.' });
    } finally {
      setBusy(false);
    }
  };

  const sendVerification = () => run(async () => {
    const { data } = await api.post('/auth/email/verification/send');
    setFeedback({ type: 'success', text: data.message });
  });

  const submit = (values) => run(async () => {
    if (step === 'verify') {
      await api.post('/auth/email/verification/confirm', { email: user.email, code: values.code });
      const { data } = await api.get('/auth/me');
      updateUser(data.user);
      open(null);
      message.success('Email đã được xác minh.');
      return;
    }
    if (step === 'request') {
      await api.post('/auth/email/change/request', values);
      setNewEmail(values.new_email.trim().toLowerCase());
      open('confirm');
      return;
    }
    await api.post('/auth/email/change/confirm', { new_email: newEmail, code: values.code });
    logout();
    message.success('Đã đổi email. Vui lòng đăng nhập bằng địa chỉ mới.');
    navigate('/login', { replace: true });
  });

  return (
    <>
      <Space wrap className="profile-email-actions">
        <span className={`app-pill ${user?.email_verified_at ? 'app-pill--green' : 'app-pill--slate'}`}>
          {user?.email_verified_at ? 'Đã xác minh' : 'Chưa xác minh'}
        </span>
        {!user?.email_verified_at && <Button type="link" onClick={() => open('verify')}>Xác minh email</Button>}
        <Button type="link" onClick={() => open('request')}>Đổi email</Button>
      </Space>
      <Modal
        title={step === 'verify' ? 'Xác minh email hiện tại' : 'Đổi email đăng nhập'}
        open={Boolean(step)}
        onCancel={() => open(null)}
        closable={!busy}
        mask={{ closable: !busy }}
        keyboard={!busy}
        footer={null}
        destroyOnHidden
      >
        {step && (
          <>
            {step === 'verify' && <p>Gửi mã 6 số đến <strong>{user?.email}</strong> để xác minh địa chỉ này.</p>}
            {step === 'confirm' && <p>Nhập mã đã gửi đến <strong>{newEmail}</strong>. Sau khi đổi địa chỉ, bạn cần đăng nhập lại.</p>}
            {feedback && <Alert type={feedback.type} title={feedback.text} showIcon className="account-feedback" />}
            <Form key={step} layout="vertical" requiredMark={false} onFinish={submit} disabled={busy}
              initialValues={step === 'request' ? { new_email: newEmail } : undefined}>
              {step === 'request' ? (
                <>
                  <EmailField name="new_email" label="Địa chỉ email mới" />
                  <Form.Item name="current_password" label="Mật khẩu hiện tại"
                    rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại.' }]}>
                    <Input.Password autoComplete="current-password" />
                  </Form.Item>
                </>
              ) : <CodeField />}
              <Space wrap>
                {step === 'verify' && <Button onClick={sendVerification}>Gửi mã</Button>}
                {step === 'confirm' && <Button onClick={() => open('request')}>Đổi địa chỉ hoặc gửi lại mã</Button>}
                <Button type="primary" htmlType="submit">
                  {step === 'request' ? 'Gửi mã đến email mới' : 'Xác nhận mã'}
                </Button>
              </Space>
            </Form>
          </>
        )}
      </Modal>
    </>
  );
}
