import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Form, Input, Button, Checkbox, Radio, message } from 'antd';
import { ArrowRightOutlined, IdcardOutlined, MailOutlined, UserOutlined } from '@ant-design/icons';
import api from '../../api/client';
import SystemPolicyModal from '../../components/SystemPolicyModal';
import { PasswordHint, VisiblePassword } from './AccountSecurityFields';
import { showAccountFormError } from './accountFormErrors';

export default function RegisterForm({ from }) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingEmailClaim, setPendingEmailClaim] = useState('');
  const [activePolicy, setActivePolicy] = useState(null);
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const termsAccepted = Form.useWatch('terms_accepted', form) === true;
  const isTeacher = Form.useWatch('role', form) === 'teacher';

  const handleRegister = async (values) => {
    setLoading(true);
    setErrorMsg('');
    setPendingEmailClaim('');
    try {
      const payload = {
        full_name: values.full_name,
        email: values.email,
        role: values.role,
        student_code: values.role === 'student' ? values.student_code?.trim() || null : null,
        password: values.password,
        password_confirmation: values.password_confirmation,
        terms_accepted: values.terms_accepted,
      };
      const res = await api.post('/auth/register', payload);
      message.success(res.data.message);
      navigate('/verify-email', {
        replace: true,
        state: { email: res.data.email, role: res.data.role, verificationProof: res.data.verification_proof, from },
      });
    } catch (err) {
      const responseData = err.response?.data;
      if (responseData?.code === 'PENDING_REGISTRATION_EXISTS') {
        setPendingEmailClaim(responseData.email || values.email);
      }
      setErrorMsg(showAccountFormError(form, err, 'Không thể đăng ký tài khoản. Vui lòng thử lại.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {errorMsg && <Alert className="auth-registration-feedback" type="error" showIcon title={errorMsg} />}
      {pendingEmailClaim && (
        <Alert
          className="auth-registration-feedback"
          type="info"
          showIcon
          title="Email đang chờ xác minh"
          description={<Link to="/verify-email" state={{ email: pendingEmailClaim, claim: true, from }}>Khôi phục đăng ký chờ</Link>}
        />
      )}

      <Form
        className="auth-entry-form registration-form"
        form={form}
        layout="vertical"
        initialValues={{ role: 'student', terms_accepted: false }}
        onFinish={handleRegister}
        requiredMark={false}
      >
        <Form.Item name="role" label="Vai trò đăng ký"
          extra={isTeacher ? 'Sau khi xác minh email, quản trị viên sẽ duyệt đăng ký Giáo viên.' : undefined}
        >
          <Radio.Group className="auth-role-picker" options={[
            { label: <span className="account-role-copy"><strong>Học viên</strong><small>Làm bài thi, ôn tập</small></span>, value: 'student' },
            { label: <span className="account-role-copy"><strong>Giáo viên</strong><small>Soạn đề, quản lý lớp</small></span>, value: 'teacher' },
          ]} />
        </Form.Item>
        <Form.Item
          name="full_name"
          label="Họ và tên"
          rules={[
            { required: true, message: 'Vui lòng nhập họ và tên!' },
            { min: 2, message: 'Họ và tên tối thiểu 2 ký tự!' },
            { max: 100, message: 'Họ và tên tối đa 100 ký tự!' },
          ]}
        >
          <Input
            prefix={<UserOutlined aria-hidden="true" />}
            placeholder="Nguyễn Văn A"
            autoComplete="name"
          />
        </Form.Item>

        <Form.Item
          name="email"
          label="Email"
          rules={[
            { required: true, message: 'Vui lòng nhập địa chỉ email!' },
            { type: 'email', message: 'Email không đúng định dạng!' },
          ]}
        >
          <Input
            prefix={<MailOutlined aria-hidden="true" />}
            placeholder="ban@vidu.vn"
            autoComplete="email"
            inputMode="email"
          />
        </Form.Item>

        {!isTeacher && <Form.Item
          name="student_code"
          preserve={false}
          label={
            <span>
              Mã học sinh / sinh viên <span className="registration-optional">(không bắt buộc)</span>
            </span>
          }
          rules={[{ max: 50, message: 'Mã học sinh / sinh viên tối đa 50 ký tự!' }]}
        >
          <Input
            prefix={<IdcardOutlined aria-hidden="true" />}
            placeholder="Ví dụ: SV2026001"
          />
        </Form.Item>}

        <div className="registration-password">
          <Form.Item
            name="password"
            label="Mật khẩu"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu!' },
              { min: 6, message: 'Mật khẩu phải có ít nhất 6 ký tự!' },
            ]}
          >
            <VisiblePassword
              withIcons
              autoComplete="new-password"
            />
          </Form.Item>
          <PasswordHint />
        </div>
        <Form.Item
          name="password_confirmation"
          label="Xác nhận mật khẩu"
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
        >
          <VisiblePassword
            placeholder="Nhập lại"
            withIcons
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
          icon={<ArrowRightOutlined aria-hidden="true" />}
          iconPlacement="end"
          loading={loading}
          disabled={!termsAccepted}
          block
        >
          Đăng ký
        </Button>
      </Form>
      <SystemPolicyModal policy={activePolicy} onClose={() => setActivePolicy(null)} />
    </>
  );
}
