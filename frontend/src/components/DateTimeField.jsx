import { DatePicker, Input } from 'antd';
import dayjs from 'dayjs';
import 'dayjs/locale/vi';
import useMediaQuery from '../hooks/useMediaQuery';

// Keep form/API values as ISO strings, including the timezone, while displaying local time.
export default function DateTimeField({ value, onChange, ...props }) {
  const useNativePicker = useMediaQuery('(width < 768px)');
  const localDate = value ? dayjs(value).locale('vi') : null;

  if (useNativePicker) {
    return (
      <Input
        {...props}
        type="datetime-local"
        value={localDate?.isValid() ? localDate.format('YYYY-MM-DDTHH:mm') : ''}
        onChange={(event) => {
          const selected = event.target.value;
          onChange?.(selected ? dayjs(selected).toISOString() : null);
        }}
        allowClear={{ label: 'Xóa ngày và giờ', tabIndex: 0 }}
      />
    );
  }

  return (
    <DatePicker
      {...props}
      value={localDate}
      onChange={(date) => onChange?.(date ? date.toISOString() : null)}
      showTime={{ format: 'HH:mm' }}
      format="DD/MM/YYYY HH:mm"
      placeholder="Chọn ngày và giờ"
      inputReadOnly
      popupAlign={{ offset: [0, 0], overflow: { adjustX: 1, adjustY: 1, shiftX: true, shiftY: true } }}
      styles={{ popup: { root: { paddingBlock: 4 } } }}
      style={{ width: '100%' }}
    />
  );
}
