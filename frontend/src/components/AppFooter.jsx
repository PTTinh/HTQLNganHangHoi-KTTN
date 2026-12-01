import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  FileProtectOutlined,
  InfoCircleOutlined,
  MailOutlined,
  QuestionCircleOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from '@ant-design/icons';
import BrandLogo from './BrandLogo';
import SystemPolicyModal from './SystemPolicyModal';
import { useAuthStore } from '../stores/authStore';

const PUBLIC_FEATURES = [
  { label: 'Ngân hàng câu hỏi & Bóc tách Word/PDF', modalKey: 'guide' },
  { label: 'Sinh đề theo Ma trận Bloom 4 cấp độ', modalKey: 'demo' },
  { label: 'Phòng thi trực tuyến & Chống gian lận', modalKey: 'rules' },
  { label: 'Tự ôn tập & Sổ tay câu sai thông minh', modalKey: 'guide' },
];

const ROLE_LINKS = {
  admin: [
    { label: 'Tổng quan hệ thống', path: '/admin/dashboard' },
    { label: 'Quản lý Người dùng', path: '/admin/users' },
    { label: 'Danh mục Môn học', path: '/admin/subjects' },
    { label: 'Kiểm duyệt & Cấu hình', path: '/admin/system' },
  ],
  teacher: [
    { label: 'Tổng quan giảng dạy', path: '/teacher/dashboard' },
    { label: 'Lớp học & Sổ điểm', path: '/teacher/classrooms' },
    { label: 'Ngân hàng câu hỏi', path: '/teacher/questions' },
    { label: 'Quản lý Đề thi', path: '/teacher/exams' },
  ],
  student: [
    { label: 'Góc học tập', path: '/student/dashboard' },
    { label: 'Kỳ thi trực tuyến', path: '/student/exams' },
    { label: 'Tự ôn tập & Sổ câu sai', path: '/student/practice' },
    { label: 'Lớp học của tôi', path: '/student/classrooms' },
  ],
};

export default function AppFooter() {
  const { user, isAuthenticated } = useAuthStore();
  const navigate = useNavigate();
  const [activeModal, setActiveModal] = useState(null);

  const quickLinks = useMemo(() => {
    if (isAuthenticated && user?.role && ROLE_LINKS[user.role]) {
      return ROLE_LINKS[user.role];
    }
    return null;
  }, [isAuthenticated, user?.role]);

  return (
    <footer className="site-footer" aria-label="Thông tin cuối trang">
      <div className="site-footer-inner">
        <div className="site-footer-demo-banner" role="note">
          <span className="app-pill app-pill--amber site-footer-demo-badge">
            <InfoCircleOutlined />
            SẢN PHẨM DEMO
          </span>
          <p className="site-footer-demo-text">
            <strong>Lưu ý:</strong> Đây là <strong>sản phẩm Demo</strong> phục vụ mục đích học tập, nghiên cứu và trình diễn tính năng (Đồ án 2 — Trường Đại học Nam Cần Thơ). Các dữ liệu mẫu, đề thi và kết quả trên hệ thống chỉ mang tính chất minh họa, không sử dụng cho kỳ thi chính thức.
          </p>
        </div>

        <div className="site-footer-grid">
          <div className="site-footer-col">
            <div style={{ marginBottom: 12 }}>
              <BrandLogo size="md" />
            </div>
            <p className="site-footer-desc">
              Nền tảng quản lý ngân hàng câu hỏi, bóc tách đề thi Word/PDF tự động, sinh đề theo ma trận Bloom và tổ chức thi trắc nghiệm trực tuyến có giám sát.
            </p>
            <div className="site-footer-highlight">
              <SafetyCertificateOutlined style={{ color: 'var(--brand-primary)', flexShrink: 0, marginTop: 2 }} />
              <span>Hỗ trợ hiển thị công thức Toán học KaTeX &amp; giám sát phòng thi thời gian thực.</span>
            </div>
          </div>

          <div className="site-footer-col">
            <h3 className="site-footer-heading">
              {quickLinks ? 'Điều hướng nhanh' : 'Tính năng nổi bật'}
            </h3>
            <ul className="site-footer-list">
              {quickLinks
                ? quickLinks.map((item) => (
                    <li key={item.path}>
                      <button
                        type="button"
                        className="site-footer-link"
                        onClick={() => navigate(item.path)}
                      >
                        <CheckCircleOutlined className="site-footer-link-icon" />
                        <span>{item.label}</span>
                      </button>
                    </li>
                  ))
                : PUBLIC_FEATURES.map((item) => (
                    <li key={item.label}>
                      <button
                        type="button"
                        className="site-footer-link"
                        onClick={() => setActiveModal(item.modalKey)}
                      >
                        <BookOutlined className="site-footer-link-icon" />
                        <span>{item.label}</span>
                      </button>
                    </li>
                  ))}
            </ul>
          </div>

          <div className="site-footer-col">
            <h3 className="site-footer-heading">Hỗ trợ &amp; Chính sách</h3>
            <ul className="site-footer-list">
              <li>
                <button type="button" className="site-footer-link" onClick={() => setActiveModal('guide')}>
                  <QuestionCircleOutlined className="site-footer-link-icon" />
                  <span>Hướng dẫn sử dụng</span>
                </button>
              </li>
              <li>
                <button type="button" className="site-footer-link" onClick={() => setActiveModal('rules')}>
                  <SafetyCertificateOutlined className="site-footer-link-icon" />
                  <span>Quy chế phòng thi trực tuyến</span>
                </button>
              </li>
              <li>
                <button type="button" className="site-footer-link" onClick={() => setActiveModal('privacy')}>
                  <FileProtectOutlined className="site-footer-link-icon" />
                  <span>Chính sách bảo mật (Demo)</span>
                </button>
              </li>
              <li>
                <button type="button" className="site-footer-link" onClick={() => setActiveModal('terms')}>
                  <FileProtectOutlined className="site-footer-link-icon" />
                  <span>Điều khoản sử dụng (Demo)</span>
                </button>
              </li>
              <li>
                <button type="button" className="site-footer-link" onClick={() => setActiveModal('demo')}>
                  <InfoCircleOutlined className="site-footer-link-icon" />
                  <span>Giới thiệu sản phẩm Demo</span>
                </button>
              </li>
            </ul>
          </div>

          <div className="site-footer-col">
            <h3 className="site-footer-heading">Thông tin liên hệ</h3>
            <ul className="site-footer-contact">
              <li>
                <UserOutlined className="site-footer-contact-icon" />
                <span>
                  <strong>Tác giả:</strong> PTTinh
                </span>
              </li>
              <li>
                <MailOutlined className="site-footer-contact-icon" />
                <span>
                  <strong>Email:</strong>{' '}
                  <a href="mailto:phamtinh9099@gmail.com" className="site-footer-email">
                    phamtinh9099@gmail.com
                  </a>
                </span>
              </li>
              <li>
                <ClockCircleOutlined className="site-footer-contact-icon" />
                <span>
                  <strong>Phiên bản:</strong> Demo Đồ án 2 · 2026
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="site-footer-bottom">
          <div>
            © 2026 <strong>Exam System</strong> · Phát triển bởi <strong>PTTinh</strong> — Trường Đại học Nam Cần Thơ · Sản phẩm Demo học tập.
          </div>
          <div className="site-footer-bottom-links">
            <button type="button" className="site-footer-inline-link" onClick={() => setActiveModal('privacy')}>
              Bảo mật
            </button>
            <span aria-hidden="true">·</span>
            <button type="button" className="site-footer-inline-link" onClick={() => setActiveModal('terms')}>
              Điều khoản
            </button>
            <span aria-hidden="true">·</span>
            <button type="button" className="site-footer-inline-link" onClick={() => setActiveModal('rules')}>
              Quy chế thi
            </button>
            <span aria-hidden="true">·</span>
            <button type="button" className="site-footer-inline-link" onClick={() => setActiveModal('demo')}>
              Về bản Demo
            </button>
          </div>
        </div>
      </div>

      <SystemPolicyModal policy={activeModal} onClose={() => setActiveModal(null)} />
    </footer>
  );
}
