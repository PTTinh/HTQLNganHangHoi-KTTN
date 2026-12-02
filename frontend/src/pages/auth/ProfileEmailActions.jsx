import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Form, Input, Steps, message } from 'antd';
import {
  CheckCircleFilled,
  ExclamationCircleFilled,
  MailOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import { CodeField, EmailField } from './AccountSecurityFields';
import { showAccountFormError } from './accountFormErrors';

export default function ProfileEmailActions({ autoFocusVerify = false }) {
  const { user, updateUser, logout } = useAuthStore();
  const navigate = useNavigate();

  const [verifyForm] = Form.useForm();
  const [requestForm] = Form.useForm();
  const [confirmForm] = Form.useForm();

  const [verifyPending, setVerifyPending] = useState('');
  const [verifyFeedback, setVerifyFeedback] = useState(null);
  const [verifyCooldown, setVerifyCooldown] = useState(0);

  const [changeStep, setChangeStep] = useState('request');
  const [targetEmail, setTargetEmail] = useState('');
  const [changeDraft, setChangeDraft] = useState(null);
  const [changePending, setChangePending] = useState('');
  const [changeFeedback, setChangeFeedback] = useState(null);
  const [changeCooldown, setChangeCooldown] = useState(0);

  const verified = Boolean(user?.email_verified_at);
  const verifiedAtLabel = user?.email_verified_at
    ? dayjs(user.email_verified_at).format('DD/MM/YYYY HH:mm')
    : null;

  useEffect(() => {
    if (verifyCooldown <= 0) return undefined;
    const timer = window.setTimeout(() => {
      setVerifyCooldown((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [verifyCooldown]);

  useEffect(() => {
    if (changeCooldown <= 0) return undefined;
    const timer = window.setTimeout(() => {
      setChangeCooldown((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [changeCooldown]);

  const sendVerification = async () => {
    setVerifyPending('send');
    setVerifyFeedback(null);
    try {
      const { data } = await api.post('/auth/email/verification/send');
      if (data?.already_verified) {
        const meRes = await api.get('/auth/me');
        if (meRes.data?.user) updateUser(meRes.data.user);
        message.success(data.message || 'Email tài khoản này đã được xác minh.');
        return;
      }
      setVerifyCooldown(60);
      setVerifyFeedback({
        type: 'info',
        text: `Đã gửi mã xác minh gồm 6 chữ số đến ${user?.email}.`,
        detail: 'Mã có hiệu lực trong 10 phút. Vui lòng kiểm tra cả mục thư rác (Spam).',
      });
    } catch (error) {
      if (error.response?.status === 429) setVerifyCooldown(60);
      const text = showAccountFormError(verifyForm, error, 'Không thể gửi mã xác minh lúc này.');
      if (text) setVerifyFeedback({ type: 'error', text });
    } finally {
      setVerifyPending('');
    }
  };

  const confirmVerification = async (values) => {
    setVerifyPending('confirm');
    setVerifyFeedback(null);
    try {
      const cleanedCode = String(values.code || '').replace(/\D/g, '');
      await api.post('/auth/email/verification/confirm', {
        email: user.email,
        code: cleanedCode,
      });
      const { data } = await api.get('/auth/me');
      if (data?.user) updateUser(data.user);
      verifyForm.resetFields();
      message.success('Email đã được xác minh thành công.');
    } catch (error) {
      const text = showAccountFormError(verifyForm, error, 'Không thể xác minh mã lúc này.');
      if (text) setVerifyFeedback({ type: 'error', text });
    } finally {
      setVerifyPending('');
    }
  };

  const requestEmailChange = async (values) => {
    const normalizedNewEmail = values.new_email.trim().toLowerCase();
    setChangePending('request');
    setChangeFeedback(null);
    try {
      await api.post('/auth/email/change/request', {
        new_email: normalizedNewEmail,
        current_password: values.current_password,
      });
      setTargetEmail(normalizedNewEmail);
      setChangeDraft({
        new_email: normalizedNewEmail,
        current_password: values.current_password,
      });
      setChangeStep('confirm');
      setChangeCooldown(60);
      confirmForm.resetFields();
      setChangeFeedback({
        type: 'info',
        text: `Đã gửi mã xác nhận 6 chữ số đến ${normalizedNewEmail}.`,
        detail: 'Mã có hiệu lực trong 10 phút. Vui lòng kiểm tra hộp thư đến và mục thư rác.',
      });
    } catch (error) {
      if (error.response?.status === 429) setChangeCooldown(60);
      const text = showAccountFormError(requestForm, error, 'Không thể gửi yêu cầu đổi email.');
      if (text) setChangeFeedback({ type: 'error', text });
    } finally {
      setChangePending('');
    }
  };

  const resendEmailChangeCode = async () => {
    if (!changeDraft) return;
    setChangePending('resend');
    setChangeFeedback(null);
    try {
      await api.post('/auth/email/change/request', changeDraft);
      setChangeCooldown(60);
      setChangeFeedback({
        type: 'info',
        text: `Đã gửi lại mã xác nhận đến ${changeDraft.new_email}.`,
        detail: 'Vui lòng dùng mã mới nhất vừa nhận được.',
      });
    } catch (error) {
      if (error.response?.status === 429) setChangeCooldown(60);
      const text = showAccountFormError(confirmForm, error, 'Không thể gửi lại mã lúc này.');
      if (text) setChangeFeedback({ type: 'error', text });
    } finally {
      setChangePending('');
    }
  };

  const confirmEmailChange = async (values) => {
    setChangePending('confirm');
    setChangeFeedback(null);
    try {
      const cleanedCode = String(values.code || '').replace(/\D/g, '');
      await api.post('/auth/email/change/confirm', {
        new_email: targetEmail,
        code: cleanedCode,
      });
      setChangeDraft(null);
      logout();
      message.success('Đã đổi email thành công. Vui lòng đăng nhập lại bằng địa chỉ email mới.');
      navigate('/login', { replace: true });
    } catch (error) {
      const text = showAccountFormError(confirmForm, error, 'Không thể xác nhận đổi email.');
      if (text) setChangeFeedback({ type: 'error', text });
    } finally {
      setChangePending('');
    }
  };

  const editTargetEmail = () => {
    setChangeFeedback(null);
    setChangeDraft(null);
    setChangeStep('request');
    requestForm.setFieldsValue({ new_email: targetEmail, current_password: '' });
  };

  return (
    <>
      <section className="profile-setting-card" aria-labelledby="email-verify-card-title">
        <div className="profile-setting-card-head">
          <div className="profile-setting-card-title-wrap">
            <span className="profile-setting-icon" aria-hidden="true">
              <MailOutlined />
            </span>
            <div>
              <h2 id="email-verify-card-title" className="profile-setting-card-title">
                Email đăng nhập &amp; Xác minh
              </h2>
              <p className="profile-setting-card-subtitle">
                Dùng để đăng nhập, nhận thông báo bảo mật và khôi phục mật khẩu khi quên.
              </p>
            </div>
          </div>
          <span className={`app-pill ${verified ? 'app-pill--green' : 'app-pill--amber'}`}>
            {verified ? <CheckCircleFilled /> : <ExclamationCircleFilled />}
            <span>{verified ? 'Đã xác minh' : 'Chưa xác minh'}</span>
          </span>
        </div>

        <div className="profile-setting-card-body">
          <div className="profile-email-current-box">
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 2 }}>
                Email hiện tại
              </div>
              <div className="profile-email-address">{user?.email}</div>
            </div>
            {verified && verifiedAtLabel && (
              <span style={{ fontSize: 12.5, color: 'var(--success)', fontWeight: 600 }}>
                Xác minh lúc {verifiedAtLabel}
              </span>
            )}
          </div>

          {verified ? (
            <Alert
              type="success"
              showIcon
              title="Địa chỉ email của bạn đã được xác minh."
              description="Bạn có thể dùng chức năng Quên mật khẩu để tự động nhận liên kết đặt lại mật khẩu bất cứ lúc nào."
            />
          ) : (
            <div className="profile-verify-panel">
              <h3 className="profile-verify-panel-title">
                <SafetyCertificateOutlined style={{ color: 'var(--brand-primary)', marginRight: 6 }} />
                Xác minh địa chỉ email
              </h3>
              <p className="profile-verify-panel-desc">
                Bấm <strong>Gửi mã xác minh</strong> để nhận mã 6 chữ số qua email, sau đó nhập mã vào ô bên dưới để hoàn tất.
              </p>

              {verifyFeedback && (
                <Alert
                  type={verifyFeedback.type}
                  title={verifyFeedback.text}
                  description={verifyFeedback.detail}
                  showIcon
                  className="account-feedback"
                />
              )}

              <Form
                form={verifyForm}
                layout="vertical"
                requiredMark={false}
                onFinish={confirmVerification}
                disabled={Boolean(verifyPending)}
              >
                <CodeField label="Mã xác minh gửi qua email" autoFocus={autoFocusVerify} />
                <div className="profile-form-actions" style={{ marginLeft: 0 }}>
                  <Button
                    type="primary"
                    htmlType="submit"
                    loading={verifyPending === 'confirm'}
                  >
                    Xác nhận mã
                  </Button>
                  <Button
                    icon={<ReloadOutlined />}
                    onClick={sendVerification}
                    loading={verifyPending === 'send'}
                    disabled={verifyCooldown > 0}
                  >
                    {verifyCooldown > 0 ? `Gửi lại sau ${verifyCooldown}s` : 'Gửi mã xác minh'}
                  </Button>
                </div>
              </Form>
            </div>
          )}
        </div>
      </section>

      <section className="profile-setting-card" aria-labelledby="email-change-card-title">
        <div className="profile-setting-card-head">
          <div className="profile-setting-card-title-wrap">
            <span className="profile-setting-icon" aria-hidden="true">
              <SwapOutlined />
            </span>
            <div>
              <h2 id="email-change-card-title" className="profile-setting-card-title">
                Đổi địa chỉ email đăng nhập
              </h2>
              <p className="profile-setting-card-subtitle">
                Yêu cầu xác nhận mật khẩu hiện tại và mã 6 số gửi tới email mới.
              </p>
            </div>
          </div>
        </div>

        <div className="profile-setting-card-body">
          <Steps
            size="small"
            className="profile-steps"
            current={changeStep === 'confirm' ? 1 : 0}
            items={[
              { title: 'Nhập email mới & mật khẩu' },
              { title: 'Xác nhận mã từ email mới' },
            ]}
          />

          {changeFeedback && (
            <Alert
              type={changeFeedback.type}
              title={changeFeedback.text}
              description={changeFeedback.detail}
              showIcon
              className="account-feedback"
            />
          )}

          {changeStep === 'request' ? (
            <Form
              form={requestForm}
              layout="vertical"
              requiredMark={false}
              onFinish={requestEmailChange}
              disabled={Boolean(changePending)}
            >
              <EmailField
                name="new_email"
                label="Địa chỉ email mới"
                placeholder="nhapemailmoi@domain.com"
                extraRules={[
                  {
                    validator: (_, value) => {
                      const normalized = typeof value === 'string' ? value.trim().toLowerCase() : '';
                      const current = (user?.email || '').trim().toLowerCase();
                      if (normalized && current && normalized === current) {
                        return Promise.reject(new Error('Địa chỉ email mới phải khác email hiện tại.'));
                      }
                      return Promise.resolve();
                    },
                  },
                ]}
              />
              <Form.Item
                name="current_password"
                label="Mật khẩu hiện tại để xác thực"
                rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại.' }]}
              >
                <Input.Password
                  autoComplete="current-password"
                  placeholder="Nhập mật khẩu hiện tại của bạn"
                />
              </Form.Item>

              <div className="profile-card-footer">
                <p className="profile-card-footer-hint">
                  Sau khi đổi email thành công, tất cả phiên đăng nhập sẽ đăng xuất để bảo vệ tài khoản.
                </p>
                <div className="profile-form-actions">
                  <Button type="primary" htmlType="submit" loading={changePending === 'request'}>
                    Gửi mã xác nhận
                  </Button>
                </div>
              </div>
            </Form>
          ) : (
            <Form
              form={confirmForm}
              layout="vertical"
              requiredMark={false}
              onFinish={confirmEmailChange}
              disabled={Boolean(changePending)}
            >
              <CodeField label={`Mã xác nhận gửi tới ${targetEmail}`} autoFocus />
              <div className="profile-card-footer">
                <div className="profile-form-actions" style={{ marginLeft: 0, width: '100%', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <Button onClick={editTargetEmail}>Sửa email mới</Button>
                    <Button
                      icon={<ReloadOutlined />}
                      onClick={resendEmailChangeCode}
                      loading={changePending === 'resend'}
                      disabled={changeCooldown > 0 || !changeDraft}
                    >
                      {changeCooldown > 0 ? `Gửi lại sau ${changeCooldown}s` : 'Gửi lại mã'}
                    </Button>
                  </div>
                  <Button type="primary" htmlType="submit" loading={changePending === 'confirm'}>
                    Xác nhận đổi email
                  </Button>
                </div>
              </div>
            </Form>
          )}
        </div>
      </section>
    </>
  );
}
