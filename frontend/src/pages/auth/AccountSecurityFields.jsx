import { Form, Input } from 'antd';

export function EmailField({ name = 'email', label = 'Địa chỉ email' }) {
  return (
    <Form.Item name={name} label={label} rules={[
      { required: true, message: 'Vui lòng nhập địa chỉ email.' },
      { type: 'email', message: 'Địa chỉ email không đúng định dạng.' },
      { max: 150, message: 'Địa chỉ email tối đa 150 ký tự.' },
    ]}>
      <Input type="email" autoComplete="email" inputMode="email" maxLength={150} />
    </Form.Item>
  );
}

export function CodeField() {
  return (
    <Form.Item name="code" label="Mã xác minh" rules={[
      { required: true, message: 'Vui lòng nhập mã xác minh.' },
      { pattern: /^[0-9]{6}$/, message: 'Mã xác minh gồm 6 chữ số.' },
    ]}>
      <Input inputMode="numeric" autoComplete="one-time-code" maxLength={6} />
    </Form.Item>
  );
}
