import { Form, Input } from 'antd';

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
      normalize={(value) => (typeof value === 'string' ? value.replace(/\D/g, '').slice(0, 6) : '')}
      rules={[
        { required: true, message: 'Vui lòng nhập mã xác minh.' },
        { pattern: /^[0-9]{6}$/, message: 'Mã xác minh phải gồm đúng 6 chữ số.' },
      ]}
    >
      <Input
        className="otp-code-input"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="000000"
        autoFocus={autoFocus}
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
        <Input.Password autoComplete="new-password" placeholder="Tối thiểu 6 ký tự" />
      </Form.Item>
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
        <Input.Password autoComplete="new-password" placeholder="Nhập lại mật khẩu mới" />
      </Form.Item>
    </>
  );
}
