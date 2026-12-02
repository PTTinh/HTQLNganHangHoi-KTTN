import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, Button, Form, Input, Popconfirm, message } from 'antd';
import {
  CalendarOutlined,
  CheckCircleFilled,
  ExclamationCircleFilled,
  IdcardOutlined,
  LaptopOutlined,
  LockOutlined,
  MailOutlined,
  RightOutlined,
  SafetyCertificateOutlined,
  SafetyOutlined,
  UserOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import PageHeader from '../../components/PageHeader';
import InitialsAvatar from '../../components/ui/InitialsAvatar';
import { NewPasswordFields } from './AccountSecurityFields';
import ProfileEmailActions from './ProfileEmailActions';
import { showAccountFormError } from './accountFormErrors';

const ROLE_META = {
  admin: { label: 'Quản trị viên', cls: 'app-pill--red' },
  teacher: { label: 'Giáo viên', cls: 'app-pill--blue' },
  student: { label: 'Học sinh / Sinh viên', cls: 'app-pill--green' },
};

const TABS = [
  { key: 'profile', label: 'Thông tin cá nhân', icon: <UserOutlined /> },
  { key: 'email', label: 'Email & Xác minh', icon: <MailOutlined /> },
  { key: 'security', label: 'Mật khẩu & Bảo mật', icon: <SafetyOutlined /> },
];

function getPasswordStrength(password = '') {
  if (!password) return { score: 0, label: 'Chưa nhập mật khẩu', cls: '' };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;
  if (score <= 1) return { score: 1, label: 'Yếu — nên dùng từ 8 ký tự kèm chữ hoa và số', cls: 'is-weak' };
  if (score === 2) return { score: 2, label: 'Trung bình — nên kết hợp thêm chữ hoa hoặc ký tự đặc biệt', cls: 'is-fair' };
  if (score === 3) return { score: 3, label: 'Khá mạnh', cls: 'is-good' };
  return { score: 4, label: 'Rất mạnh', cls: 'is-strong' };
}

export default function ProfilePage() {
  const { user, updateUser } = useAuthStore();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');

  const [activeTab, setActiveTab] = useState(() => (
    ['profile', 'email', 'security'].includes(initialTab) ? initialTab : 'profile'
  ));
  const [focusVerifyRequested, setFocusVerifyRequested] = useState(false);

  const [profileLoading, setProfileLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState(null);
  const [passwordSavedMsg, setPasswordSavedMsg] = useState('');
  const [revokeLoading, setRevokeLoading] = useState(false);

  const [profileForm] = Form.useForm();
  const [passwordForm] = Form.useForm();

  const fullNameInput = Form.useWatch('full_name', profileForm);
  const newPasswordInput = Form.useWatch('new_password', passwordForm);

  useEffect(() => {
    let cancelled = false;
    const syncProfile = async () => {
      try {
        const { data } = await api.get('/auth/me');
        if (!cancelled && data?.user) {
          updateUser(data.user);
          profileForm.setFieldValue('full_name', data.user.full_name);
        }
      } catch {
        // Global interceptor handles 401; retain cached profile during temporary errors.
      }
    };
    void syncProfile();
    return () => {
      cancelled = true;
    };
  }, [profileForm, updateUser]);

  const roleMeta = ROLE_META[user?.role] || { label: 'Người dùng', cls: 'app-pill--slate' };
  const verified = Boolean(user?.email_verified_at);
  const passwordStrength = getPasswordStrength(newPasswordInput);
  const joinedLabel = user?.created_at ? dayjs(user.created_at).format('DD/MM/YYYY') : '—';
  const activeSessionsCount = Math.max(1, Number(user?.active_sessions_count || 1));
  const profileDirty = Boolean(fullNameInput?.trim() && fullNameInput.trim() !== (user?.full_name || ''));

  const handleTabChange = (nextTab, requestVerifyFocus = false) => {
    setActiveTab(nextTab);
    setFocusVerifyRequested(requestVerifyFocus);
  };

  const updateProfile = async ({ full_name }) => {
    setProfileLoading(true);
    try {
      const { data } = await api.put('/auth/profile', { full_name: full_name.trim() });
      updateUser(data.user);
      profileForm.setFieldValue('full_name', data.user.full_name);
      message.success(data.message);
    } catch (error) {
      const feedback = showAccountFormError(profileForm, error, 'Không thể cập nhật thông tin.');
      if (feedback) message.error(feedback);
    } finally {
      setProfileLoading(false);
    }
  };

  const resetProfileForm = () => {
    profileForm.setFieldsValue({ full_name: user?.full_name || '' });
  };

  const changePassword = async (values) => {
    setPasswordLoading(true);
    setPasswordError(null);
    setPasswordSavedMsg('');
    try {
      const { data } = await api.put('/auth/password', values);
      passwordForm.resetFields();
      setPasswordSavedMsg(data.message || 'Đổi mật khẩu thành công.');
      message.success(data.message);
      const meRes = await api.get('/auth/me').catch(() => null);
      if (meRes?.data?.user) updateUser(meRes.data.user);
    } catch (error) {
      setPasswordError(showAccountFormError(passwordForm, error, 'Không thể đổi mật khẩu.'));
    } finally {
      setPasswordLoading(false);
    }
  };

  const revokeOtherSessions = async () => {
    setRevokeLoading(true);
    try {
      const { data } = await api.post('/auth/sessions/revoke-others');
      updateUser({ active_sessions_count: data.active_sessions_count ?? 1 });
      message.success(data.message);
    } catch (error) {
      message.error(error.response?.data?.message || 'Không thể đăng xuất các thiết bị khác.');
    } finally {
      setRevokeLoading(false);
    }
  };

  return (
    <div className="profile-page">
      <PageHeader
        title="Hồ sơ cá nhân"
        subtitle="Quản lý thông tin định danh, xác minh email và thiết lập bảo mật tài khoản."
      />

      {/* Identity Banner Card */}
      <section className="profile-hero" aria-label="Tổng quan tài khoản">
        <div className="profile-hero-cover" aria-hidden="true" />
        <div className="profile-hero-body">
          <div className="profile-hero-main">
            <div className="profile-hero-identity">
              <div className="profile-hero-avatar">
                <InitialsAvatar name={user?.full_name} seed={user?.id} />
              </div>
              <div className="profile-hero-text">
                <div className="profile-hero-name-row">
                  <h2 className="profile-hero-name">{user?.full_name}</h2>
                  <span className={`app-pill ${roleMeta.cls}`}>{roleMeta.label}</span>
                  <span className={`app-pill ${verified ? 'app-pill--green' : 'app-pill--amber'}`}>
                    {verified ? <CheckCircleFilled /> : <ExclamationCircleFilled />}
                    <span>{verified ? 'Email đã xác minh' : 'Email chưa xác minh'}</span>
                  </span>
                </div>
                <p className="profile-hero-email">
                  <MailOutlined style={{ color: 'var(--text-muted)' }} />
                  <span>{user?.email}</span>
                </p>
              </div>
            </div>
          </div>

          <div className="profile-hero-stats">
            <div className="profile-stat-item">
              <span className="profile-stat-label">
                {user?.role === 'student' ? 'Mã học sinh / sinh viên' : 'Phân quyền'}
              </span>
              <span className="profile-stat-value">
                {user?.role === 'student' ? (
                  user?.student_code ? (
                    <>
                      <IdcardOutlined style={{ color: 'var(--brand-primary)' }} />
                      <span>{user.student_code}</span>
                      <span className={`app-pill ${user.student_code_verified ? 'app-pill--green' : 'app-pill--amber'}`}>
                        {user.student_code_verified ? 'Đã đối chiếu' : 'Chờ xác thực'}
                      </span>
                    </>
                  ) : (
                    <span>Chưa cập nhật</span>
                  )
                ) : (
                  <span>{roleMeta.label}</span>
                )}
              </span>
            </div>

            <div className="profile-stat-item">
              <span className="profile-stat-label">Trạng thái tài khoản</span>
              <span className="profile-stat-value">
                <span className="app-pill app-pill--green">
                  <span className="app-pill-dot" />
                  <span>{user?.status === 'locked' ? 'Tạm khóa' : 'Đang hoạt động'}</span>
                </span>
              </span>
            </div>

            <div className="profile-stat-item">
              <span className="profile-stat-label">Ngày tham gia</span>
              <span className="profile-stat-value">
                <CalendarOutlined style={{ color: 'var(--text-muted)' }} />
                <span>{joinedLabel}</span>
              </span>
            </div>

            <div className="profile-stat-item">
              <span className="profile-stat-label">Phiên đăng nhập</span>
              <span className="profile-stat-value">
                <LaptopOutlined style={{ color: 'var(--text-muted)' }} />
                <span>{activeSessionsCount} thiết bị</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {!verified && (
        <div className="profile-alert-banner" role="status">
          <div className="profile-alert-banner-content">
            <span className="profile-alert-banner-icon" aria-hidden="true">
              <ExclamationCircleFilled />
            </span>
            <div>
              <p className="profile-alert-banner-title">Email đăng nhập chưa được xác minh</p>
              <p className="profile-alert-banner-desc">
                Xác minh email giúp bảo vệ tài khoản và mở khóa tính năng tự động gửi liên kết đặt lại mật khẩu khi quên.
              </p>
            </div>
          </div>
          <Button type="primary" onClick={() => handleTabChange('email', true)}>
            Xác minh email ngay
          </Button>
        </div>
      )}

      {/* 2-Column Account Settings Workspace */}
      <div className="profile-workspace">
        <aside>
          <nav className="profile-nav" aria-label="Danh mục cài đặt tài khoản" role="tablist">
            <div className="profile-nav-group-label">Cài đặt tài khoản</div>
            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`profile-nav-item ${isActive ? 'is-active' : ''}`}
                  onClick={() => handleTabChange(tab.key, false)}
                >
                  <span className="profile-nav-item-label">
                    {tab.icon}
                    <span>{tab.label}</span>
                  </span>
                  {tab.key === 'email' && !verified ? (
                    <span className="profile-nav-dot" aria-label="Chưa xác minh" />
                  ) : (
                    isActive && <RightOutlined style={{ fontSize: 11 }} aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="profile-content" role="tabpanel">
          {activeTab === 'profile' && (
            <>
              <section className="profile-setting-card" aria-labelledby="profile-basic-title">
                <div className="profile-setting-card-head">
                  <div className="profile-setting-card-title-wrap">
                    <span className="profile-setting-icon" aria-hidden="true">
                      <UserOutlined />
                    </span>
                    <div>
                      <h2 id="profile-basic-title" className="profile-setting-card-title">
                        Thông tin hiển thị
                      </h2>
                      <p className="profile-setting-card-subtitle">
                        Tên hiển thị của bạn trên bảng điểm, lớp học và báo cáo bài thi.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="profile-setting-card-body">
                  <Form
                    form={profileForm}
                    layout="vertical"
                    requiredMark={false}
                    initialValues={{ full_name: user?.full_name }}
                    onFinish={updateProfile}
                    disabled={profileLoading}
                  >
                    <Form.Item
                      name="full_name"
                      label="Họ và tên"
                      rules={[
                        { required: true, whitespace: true, message: 'Vui lòng nhập họ và tên.' },
                        { max: 100, message: 'Họ và tên tối đa 100 ký tự.' },
                      ]}
                    >
                      <Input autoComplete="name" placeholder="Nhập họ và tên đầy đủ" />
                    </Form.Item>

                    <div className="profile-card-footer">
                      <p className="profile-card-footer-hint">
                        Tối đa 100 ký tự, nên dùng họ tên thật để giảng viên dễ đối chiếu.
                      </p>
                      <div className="profile-form-actions">
                        <Button onClick={resetProfileForm} disabled={!profileDirty || profileLoading}>
                          Hủy thay đổi
                        </Button>
                        <Button
                          type="primary"
                          htmlType="submit"
                          loading={profileLoading}
                          disabled={!profileDirty}
                        >
                          Lưu thay đổi
                        </Button>
                      </div>
                    </div>
                  </Form>
                </div>
              </section>

              <section className="profile-setting-card" aria-labelledby="profile-identity-title">
                <div className="profile-setting-card-head">
                  <div className="profile-setting-card-title-wrap">
                    <span className="profile-setting-icon" aria-hidden="true">
                      <IdcardOutlined />
                    </span>
                    <div>
                      <h2 id="profile-identity-title" className="profile-setting-card-title">
                        Thông tin định danh tài khoản
                      </h2>
                      <p className="profile-setting-card-subtitle">
                        Thông số quản trị và xác thực gắn với tài khoản của bạn.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="profile-setting-card-body">
                  <dl className="profile-meta-list">
                    <div className="profile-meta-row">
                      <dt>Email đăng nhập</dt>
                      <dd>
                        <span>{user?.email}</span>
                        <span className={`app-pill ${verified ? 'app-pill--green' : 'app-pill--amber'}`}>
                          {verified ? 'Đã xác minh' : 'Chưa xác minh'}
                        </span>
                        <Button type="link" size="small" style={{ paddingInline: 4 }} onClick={() => handleTabChange('email', !verified)}>
                          {verified ? 'Quản lý email' : 'Xác minh ngay'}
                        </Button>
                      </dd>
                    </div>

                    <div className="profile-meta-row">
                      <dt>Vai trò hệ thống</dt>
                      <dd>
                        <span className={`app-pill ${roleMeta.cls}`}>{roleMeta.label}</span>
                      </dd>
                    </div>

                    {user?.role === 'student' && (
                      <div className="profile-meta-row">
                        <dt>Mã học sinh / sinh viên</dt>
                        <dd>
                          {user?.student_code ? (
                            <>
                              <span>{user.student_code}</span>
                              <span className={`app-pill ${user.student_code_verified ? 'app-pill--green' : 'app-pill--amber'}`}>
                                {user.student_code_verified ? 'Đã được nhà trường / admin xác thực' : 'Chờ quản trị xác thực'}
                              </span>
                            </>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                              Chưa gán mã sinh viên
                            </span>
                          )}
                        </dd>
                      </div>
                    )}

                    <div className="profile-meta-row">
                      <dt>Trạng thái tài khoản</dt>
                      <dd>
                        <span className="app-pill app-pill--green">
                          <span className="app-pill-dot" />
                          <span>{user?.status === 'locked' ? 'Bị khóa' : 'Đang hoạt động'}</span>
                        </span>
                      </dd>
                    </div>

                    <div className="profile-meta-row">
                      <dt>Ngày tham gia</dt>
                      <dd>{joinedLabel}</dd>
                    </div>
                  </dl>
                </div>
              </section>
            </>
          )}

          {activeTab === 'email' && (
            <ProfileEmailActions autoFocusVerify={focusVerifyRequested} />
          )}

          {activeTab === 'security' && (
            <>
              <section className="profile-setting-card" aria-labelledby="security-checklist-title">
                <div className="profile-setting-card-head">
                  <div className="profile-setting-card-title-wrap">
                    <span className="profile-setting-icon" aria-hidden="true">
                      <SafetyCertificateOutlined />
                    </span>
                    <div>
                      <h2 id="security-checklist-title" className="profile-setting-card-title">
                        Tổng quan mức độ an toàn
                      </h2>
                      <p className="profile-setting-card-subtitle">
                        Kiểm tra nhanh các yếu tố bảo vệ quyền truy cập tài khoản.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="profile-setting-card-body">
                  <div className="profile-checklist">
                    <div className="profile-checklist-item">
                      <div className="profile-checklist-left">
                        <span className={`profile-checklist-icon ${verified ? 'is-ok' : 'is-warn'}`}>
                          {verified ? <CheckCircleFilled /> : <ExclamationCircleFilled />}
                        </span>
                        <div>
                          <p className="profile-checklist-title">Xác minh email đăng nhập</p>
                          <p className="profile-checklist-desc">
                            {verified
                              ? 'Email đã được xác minh, đủ điều kiện nhận liên kết khôi phục mật khẩu.'
                              : 'Cần xác minh email để tự nhận liên kết đặt lại mật khẩu khi quên.'}
                          </p>
                        </div>
                      </div>
                      {!verified && (
                        <Button size="small" type="primary" onClick={() => handleTabChange('email', true)}>
                          Xác minh ngay
                        </Button>
                      )}
                    </div>

                    <div className="profile-checklist-item">
                      <div className="profile-checklist-left">
                        <span className="profile-checklist-icon is-ok">
                          <CheckCircleFilled />
                        </span>
                        <div>
                          <p className="profile-checklist-title">Bảo vệ bằng mật khẩu</p>
                          <p className="profile-checklist-desc">
                            Nên dùng mật khẩu riêng tối thiểu 8 ký tự gồm chữ hoa, chữ thường và chữ số.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="profile-checklist-item">
                      <div className="profile-checklist-left">
                        <span className="profile-checklist-icon is-ok">
                          <CheckCircleFilled />
                        </span>
                        <div>
                          <p className="profile-checklist-title">Phiên truy cập đang hoạt động</p>
                          <p className="profile-checklist-desc">
                            Hiện có <strong>{activeSessionsCount}</strong> thiết bị hoặc trình duyệt đang giữ token đăng nhập.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <section className="profile-setting-card" aria-labelledby="security-password-title">
                <div className="profile-setting-card-head">
                  <div className="profile-setting-card-title-wrap">
                    <span className="profile-setting-icon" aria-hidden="true">
                      <LockOutlined />
                    </span>
                    <div>
                      <h2 id="security-password-title" className="profile-setting-card-title">
                        Đổi mật khẩu
                      </h2>
                      <p className="profile-setting-card-subtitle">
                        Sau khi đổi mật khẩu, mọi phiên trên thiết bị khác sẽ tự động bị đăng xuất.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="profile-setting-card-body">
                  {passwordError && (
                    <Alert type="error" title={passwordError} showIcon className="account-feedback" />
                  )}
                  {passwordSavedMsg && (
                    <Alert type="success" title={passwordSavedMsg} showIcon className="account-feedback" />
                  )}

                  <Form
                    form={passwordForm}
                    layout="vertical"
                    requiredMark={false}
                    onFinish={changePassword}
                    disabled={passwordLoading}
                  >
                    <Form.Item
                      name="current_password"
                      label="Mật khẩu hiện tại"
                      rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại.' }]}
                    >
                      <Input.Password autoComplete="current-password" placeholder="Nhập mật khẩu đang sử dụng" />
                    </Form.Item>

                    <NewPasswordFields name="new_password" />

                    {newPasswordInput && (
                      <div className="password-strength" aria-live="polite">
                        <div className="password-strength-bars" aria-hidden="true">
                          {[1, 2, 3, 4].map((level) => (
                            <span
                              key={level}
                              className={`password-strength-bar ${passwordStrength.score >= level ? passwordStrength.cls : ''}`}
                            />
                          ))}
                        </div>
                        <div className="password-strength-meta">
                          <span>Độ mạnh: <strong>{passwordStrength.label}</strong></span>
                        </div>
                      </div>
                    )}

                    <div className="profile-card-footer">
                      <p className="profile-card-footer-hint">
                        Phiên đăng nhập hiện tại trên trình duyệt này vẫn được giữ nguyên.
                      </p>
                      <div className="profile-form-actions">
                        <Button type="primary" htmlType="submit" loading={passwordLoading}>
                          Lưu mật khẩu mới
                        </Button>
                      </div>
                    </div>
                  </Form>
                </div>
              </section>

              <section className="profile-setting-card" aria-labelledby="security-sessions-title">
                <div className="profile-setting-card-head">
                  <div className="profile-setting-card-title-wrap">
                    <span className="profile-setting-icon" aria-hidden="true">
                      <LaptopOutlined />
                    </span>
                    <div>
                      <h2 id="security-sessions-title" className="profile-setting-card-title">
                        Phiên đăng nhập trên các thiết bị
                      </h2>
                      <p className="profile-setting-card-subtitle">
                        Thu hồi quyền truy cập từ xa nếu bạn từng đăng nhập trên máy tính công cộng hoặc thiết bị khác.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="profile-setting-card-body">
                  <div className="profile-session-box">
                    <div className="profile-session-info">
                      <span className="profile-session-icon" aria-hidden="true">
                        <LaptopOutlined />
                      </span>
                      <div>
                        <p className="profile-checklist-title">
                          Đang có {activeSessionsCount} phiên hoạt động
                        </p>
                        <p className="profile-checklist-desc">
                          Phiên hiện tại đang được sử dụng. Hành động thu hồi chỉ đăng xuất các thiết bị/tab khác.
                        </p>
                      </div>
                    </div>

                    <Popconfirm
                      title="Đăng xuất khỏi tất cả thiết bị khác?"
                      description="Các thiết bị khác sẽ cần đăng nhập lại; phiên hiện tại của bạn vẫn giữ nguyên."
                      okText="Đăng xuất thiết bị khác"
                      cancelText="Hủy"
                      onConfirm={revokeOtherSessions}
                      disabled={activeSessionsCount <= 1 || revokeLoading}
                    >
                      <Button danger disabled={activeSessionsCount <= 1} loading={revokeLoading}>
                        {activeSessionsCount <= 1 ? 'Chỉ có phiên hiện tại' : 'Đăng xuất các thiết bị khác'}
                      </Button>
                    </Popconfirm>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
