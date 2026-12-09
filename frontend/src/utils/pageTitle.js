const ROUTE_TITLES = {
  '/login': 'Đăng nhập',
  '/register': 'Tạo tài khoản',
  '/forgot-password': 'Quên mật khẩu',
  '/reset-password': 'Đặt lại mật khẩu',
  '/verify-email': 'Xác minh email',
  '/': 'Trang chủ',
  '/profile': 'Hồ sơ cá nhân',
  '/admin/dashboard': 'Tổng quan quản trị',
  '/admin/users': 'Quản lý người dùng',
  '/admin/subjects': 'Danh mục môn học',
  '/admin/system': 'Kiểm duyệt và cấu hình',
  '/teacher/dashboard': 'Tổng quan giảng dạy',
  '/teacher/classrooms': 'Lớp học & Sổ điểm',
  '/teacher/questions': 'Ngân hàng câu hỏi',
  '/teacher/imports': 'Bóc tách Word/PDF',
  '/teacher/exams': 'Quản lý đề thi',
  '/teacher/exams/create': 'Tạo kỳ thi',
  '/student/dashboard': 'Góc học tập',
  '/student/exams': 'Kỳ thi trực tuyến',
  '/student/practice': 'Tự ôn tập & Sổ câu sai',
  '/student/classrooms': 'Lớp học của tôi',
};

export function getPageTitle(pathname, search = '') {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/login' && new URLSearchParams(search).get('mode') === 'register') return 'Tạo tài khoản';
  if (ROUTE_TITLES[path]) return ROUTE_TITLES[path];
  if (/^\/teacher\/exams\/[^/]+\/edit$/.test(path)) return 'Chỉnh sửa kỳ thi';
  if (/^\/teacher\/exams\/[^/]+\/report$/.test(path)) return 'Báo cáo kỳ thi';
  if (/^\/student\/exam-result\/[^/]+$/.test(path)) return 'Kết quả bài thi';
  if (/^\/student\/exam-room\/[^/]+$/.test(path)) return 'Phòng thi';
  if (/^\/student\/practice-room\/[^/]+$/.test(path)) return 'Phòng luyện tập';
  return 'Không tìm thấy trang';
}
