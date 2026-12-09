import { Link } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';

export default function NotFound() {
  const { token, user } = useAuthStore();
  const signedIn = Boolean(token && user);
  return <main className="missing-page">
    <h1>Không tìm thấy trang</h1>
    <p>Liên kết này không dẫn đến màn hình nào trong hệ thống.</p>
    <Link to={signedIn ? '/' : '/login'}>{signedIn ? 'Về trang tổng quan' : 'Về đăng nhập'}</Link>
  </main>;
}
