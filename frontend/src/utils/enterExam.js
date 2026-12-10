import { Modal } from 'antd';
import { requestAppFullscreen } from './fullscreen';

export function examRulesText(exam) {
  const threshold = exam.violation_policy === 'proctor_review'
    ? 'Giám thị sẽ xem xét khi đủ ' + exam.max_cheat_warnings + ' cảnh báo. Bạn tiếp tục làm trong khi chờ.'
    : 'Hệ thống tự kết thúc lượt khi đủ ' + exam.max_cheat_warnings + ' cảnh báo.';
  return 'Rời tab, thoát toàn màn hình hoặc sao chép, cắt, dán trong vùng đề được tính cảnh báo. Mất tiêu điểm và thu nhỏ cửa sổ chỉ để giám thị tham khảo. Đề mang dấu mã lượt và được che khi rời trang. ' + threshold;
}

export function enterExamWithRules(exam, navigate) {
  const roomPath = '/student/exam-room/' + exam.id;
  if (exam.max_cheat_warnings == null || exam.violation_policy == null) {
    navigate(roomPath);
    return;
  }

  Modal.confirm({
    title: 'Quy chế phòng thi', content: examRulesText(exam),
    okText: 'Đã hiểu, vào phòng thi', cancelText: 'Quay lại',
    onOk: () => {
      void requestAppFullscreen();
      navigate(roomPath, { state: { examTitle: exam.title, rulesExamId: String(exam.id) } });
    },
  });
}
