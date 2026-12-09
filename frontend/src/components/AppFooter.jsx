import { useState } from 'react';
import { Link } from 'react-router-dom';
import SystemPolicyModal from './SystemPolicyModal';
import { BRAND_NAME } from './BrandLogo';
import { useAuthStore } from '../stores/authStore';

const policies = [
  ['guide', 'Hướng dẫn sử dụng'],
  ['rules', 'Quy chế phòng thi trực tuyến'],
  ['privacy', 'Chính sách bảo mật'],
  ['terms', 'Điều khoản sử dụng'],
  ['demo', 'Giới thiệu sản phẩm'],
];

const ROLE_LINKS = {
  admin: [
    { label: 'Tổng quan hệ thống', path: '/admin/dashboard' },
    { label: 'Quản lý người dùng', path: '/admin/users' },
    { label: 'Danh mục môn học', path: '/admin/subjects' },
    { label: 'Kiểm duyệt & Cấu hình', path: '/admin/system' },
  ],
  teacher: [
    { label: 'Tổng quan giảng dạy', path: '/teacher/dashboard' },
    { label: 'Lớp học & Sổ điểm', path: '/teacher/classrooms' },
    { label: 'Ngân hàng câu hỏi', path: '/teacher/questions' },
    { label: 'Bóc tách Word/PDF', path: '/teacher/imports' },
  ],
  student: [
    { label: 'Góc học tập', path: '/student/dashboard' },
    { label: 'Kỳ thi trực tuyến', path: '/student/exams' },
    { label: 'Tự ôn tập & Sổ tay câu sai', path: '/student/practice' },
    { label: 'Lớp học của tôi', path: '/student/classrooms' },
  ],
};

const roles = { admin: 'Quản trị viên', teacher: 'Giáo viên', student: 'Học sinh' };

export default function AppFooter({ compact = false }) {
  const role = useAuthStore((state) => state.user?.role);
  const [activeModal, setActiveModal] = useState(null);
  return (
    <footer className={compact ? 'account-footer' : 'site-footer'} aria-label="Thông tin cuối trang">
      {compact ? (
        <nav aria-label="Hỗ trợ tài khoản">
          {[['guide', 'Hướng dẫn'], ['privacy', 'Bảo mật'], ['terms', 'Điều khoản']].map(([key, label]) => (
            <button key={key} type="button" onClick={() => setActiveModal(key)}>{label}</button>
          ))}
        </nav>
      ) : (
        <div className="site-footer-inner">
          <div className="kttn-footer-grid">
            <section><h2>Liên hệ</h2><strong>Trường Đại học Nam Cần Thơ</strong>
              <div>Đồ án 2 · Phát triển bởi PTTinh</div>
              <div>Email <a href="mailto:phamtinh9099@gmail.com">phamtinh9099@gmail.com</a></div>
            </section>
            {ROLE_LINKS[role] && (
              <nav aria-label="Liên kết nhanh"><h2>Lối tắt · {roles[role]}</h2>
                {ROLE_LINKS[role].map(({ path, label }) => <Link key={path} to={path}>{label}</Link>)}
              </nav>
            )}
            <section><h2>Thông tin</h2>
              {policies.map(([key, label]) => <button key={key} type="button" onClick={() => setActiveModal(key)}>{label}</button>)}
            </section>
          </div>
          <div className="kttn-footer-credit">© 2026 {BRAND_NAME} · Đồ án 2</div>
        </div>
      )}
      <SystemPolicyModal policy={activeModal} onClose={() => setActiveModal(null)} />
    </footer>
  );
}
