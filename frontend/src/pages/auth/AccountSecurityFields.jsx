import { Form, Input } from 'antd';
import { EyeInvisibleOutlined, EyeOutlined, LockOutlined } from '@ant-design/icons';

export function VisiblePassword({ withIcons = false, ...props }) {
  if (withIcons) {
    return (
      <Input.Password
        {...props}
        prefix={<LockOutlined aria-hidden="true" />}
        iconRender={visible => visible ? <EyeInvisibleOutlined aria-hidden="true" /> : <EyeOutlined aria-hidden="true" />}
      />
    );
  }
  return <Input.Password {...props} iconRender={visible => <span className="password-visibility">{visible ? 'Ẩn' : 'Hiện'}</span>} />;
}

export function PasswordHint({ name = 'password', minimum = 6 }) {
  const value = Form.useWatch(name) || '';
  const checks = [value.length >= minimum, /[a-z]/i.test(value), /[0-9]/.test(value), /[^\p{L}\p{N}]/u.test(value)];
  const strength = value ? checks.filter(Boolean).length : 0;
  return <div className="password-hint">
    <div className="password-bars" aria-hidden="true">{[1, 2, 3, 4].map(level => <span key={level} className={level <= strength ? 'is-filled' : undefined} />)}</div>
    <span>Độ mạnh <strong>{!value ? 'Chưa nhập' : ['Yếu', 'Yếu', 'Trung bình', 'Tốt', 'Mạnh'][strength]}</strong> · Tối thiểu {minimum} ký tự.</span>
  </div>;
}


export function EmailField({ name = 'email', label = 'Địa chỉ email', placeholder, extraRules = [], readOnly = false }) {
  return (
    <Form.Item
      name={name}
      label={label}
      rules={[
        { required: true, message: 'Vui lòng nhập địa chỉ email.' },
        { type: 'email', message: 'Địa chỉ email không đúng định dạng.' },
        { max: 150, message: 'Địa chỉ email tối đa 150 ký tự.' },
        ...extraRules,
      ]}
    >
      <Input
        type="email"
        autoComplete="email"
        inputMode="email"
        maxLength={150}
        placeholder={placeholder}
        readOnly={readOnly}
      />
    </Form.Item>
  );
}

export function CodeField({ name = 'code', label = 'Mã xác minh (6 chữ số)', autoFocus = false }) {
  return (
    <Form.Item
      name={name}
      label={label}
      trigger="onInput"
      validateTrigger="onInput"
      getValueFromEvent={(digits) => digits.join('')}
      getValueProps={() => ({})}
      rules={[
        { required: true, message: 'Vui lòng nhập mã xác minh.' },
        { pattern: /^[0-9]{6}$/, message: 'Mã xác minh phải gồm đúng 6 chữ số.' },
      ]}
    >
      <Input.OTP
        className="otp-code-input"
        length={6}
        formatter={value => value.replace(/\D/g, '')}
        autoComplete="one-time-code"
        inputMode="numeric"
        autoFocus={autoFocus}
        aria-label="Mã xác minh gồm sáu chữ số"
      />
    </Form.Item>
  );
}

export function NewPasswordFields({ name = 'password', newLabel = 'Mật khẩu mới', confirmLabel = 'Xác nhận mật khẩu mới' }) {
  return (
    <>
      <Form.Item
        name={name}
        label={newLabel}
        rules={[
          { required: true, message: 'Vui lòng nhập mật khẩu mới.' },
          { min: 6, max: 100, message: 'Mật khẩu phải từ 6 đến 100 ký tự.' },
        ]}
      >
        <VisiblePassword autoComplete="new-password" />
      </Form.Item>
      <PasswordHint name={name} />
      <Form.Item
        name={`${name}_confirmation`}
        label={confirmLabel}
        dependencies={[name]}
        rules={[
          { required: true, message: 'Vui lòng nhập lại mật khẩu mới.' },
          ({ getFieldValue }) => ({
            validator: (_, value) => (!value || value === getFieldValue(name)
              ? Promise.resolve()
              : Promise.reject(new Error('Xác nhận mật khẩu không khớp.'))),
          }),
        ]}
      >
        <VisiblePassword autoComplete="new-password" />
      </Form.Item>
    </>
  );
}
