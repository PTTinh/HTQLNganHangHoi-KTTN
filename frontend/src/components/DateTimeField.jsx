import { DatePicker } from 'antd';
import dayjs from 'dayjs';
import 'dayjs/locale/vi';

// Keep form/API values as ISO strings, including the timezone, while displaying local time.
export default function DateTimeField({ value, onChange, ...props }) {
  return (
    <DatePicker
      {...props}
      value={value ? dayjs(value).locale('vi') : null}
      onChange={(date) => onChange?.(date ? date.toISOString() : null)}
      showTime={{ format: 'HH:mm' }}
      format="DD/MM/YYYY HH:mm"
      placeholder="Chọn ngày và giờ"
      inputReadOnly
      style={{ width: '100%' }}
    />
  );
}
