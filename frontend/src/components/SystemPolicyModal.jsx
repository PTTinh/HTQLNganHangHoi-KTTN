import { Button, Modal } from 'antd';

const POLICY_MODALS = {
  guide: {
    title: 'Hướng dẫn sử dụng hệ thống',
    items: [
      {
        heading: 'Đối với Học sinh / Sinh viên',
        body: 'Đăng nhập hoặc đăng ký tài khoản Học sinh, tham gia lớp học bằng mã lớp do giáo viên cung cấp, sau đó vào mục Kỳ thi trực tuyến hoặc nhập Mã phòng thi để bắt đầu làm bài. Kết quả và lời giải chi tiết được hiển thị theo cấu hình của từng kỳ thi.',
      },
      {
        heading: 'Đối với Giáo viên',
        body: 'Quản lý lớp học, tạo ngân hàng câu hỏi thủ công hoặc bóc tách tự động từ file Word (.docx) / PDF có công thức toán học. Thiết lập đề thi cố định hoặc sinh đề tự động theo Ma trận Bloom 4 cấp độ và theo dõi báo cáo giám sát phòng thi.',
      },
      {
        heading: 'Lưu ý thiết bị di động',
        body: 'Trên điện thoại Android hỗ trợ toàn màn hình, hệ thống tự động kích hoạt chế độ tập trung khi vào phòng thi. Tránh chuyển sang ứng dụng khác trong lúc làm bài.',
      },
    ],
  },
  rules: {
    title: 'Quy chế phòng thi trực tuyến',
    items: [
      {
        heading: 'Thời gian & Lưu bài tự động',
        body: 'Đồng hồ đếm ngược được đồng bộ trực tiếp với máy chủ. Đáp án của thí sinh được tự động sao lưu định kỳ và nộp bài tự động khi hết giờ.',
      },
      {
        heading: 'Giám sát chống gian lận',
        body: 'Rời tab thi, thoát toàn màn hình hoặc sao chép, cắt, dán trong vùng đề được tính cảnh báo. Khi đủ ngưỡng cảnh báo, hệ thống tự kết thúc lượt thi hoặc chuyển cho giám thị xem xét, tùy quy chế của kỳ thi. Nếu chờ giám thị xem xét, bạn vẫn có thể tiếp tục làm bài.',
      },
      {
        heading: 'Bảo mật đề thi',
        body: 'Đề thi có thể được bảo vệ bằng mật khẩu phòng thi, đảo thứ tự câu hỏi và đảo thứ tự đáp án cho từng thí sinh.',
      },
    ],
  },
  privacy: {
    title: 'Thông báo quyền riêng tư',
    items: [
      {
        heading: 'Dữ liệu sử dụng trong bản Demo',
        body: 'Hệ thống dùng họ tên, email, vai trò và mã học sinh hoặc sinh viên (nếu có) để quản lý tài khoản và lớp học. Đáp án đã lưu, kết quả và sự kiện giám sát như chuyển tab hoặc thoát toàn màn hình được ghi nhận để vận hành kỳ thi, chấm điểm và lập báo cáo.',
      },
      {
        heading: 'Quyền truy cập và lưu trữ trên thiết bị',
        body: 'Giáo viên có thể xem thông tin học sinh và kết quả thuộc lớp hoặc kỳ thi mình quản lý. Quản trị viên có thể quản lý thông tin tài khoản. Mật khẩu được lưu dưới dạng băm. Trình duyệt lưu thông tin phiên đăng nhập và có thể lưu bản nháp đáp án trong lúc làm bài.',
      },
      {
        heading: 'Liên hệ về dữ liệu',
        body: 'Gửi câu hỏi hoặc yêu cầu liên quan đến dữ liệu tài khoản qua email phamtinh9099@gmail.com. Khi trải nghiệm bản Demo, hãy dùng mật khẩu riêng và tránh nhập dữ liệu nhạy cảm của mình hoặc của người khác.',
      },
    ],
  },
  terms: {
    title: 'Điều khoản sử dụng',
    items: [
      {
        heading: 'Mục đích sử dụng',
        body: 'Exam System là bản Demo phục vụ học tập và trình diễn chức năng quản lý ngân hàng câu hỏi, tổ chức thi trực tuyến. Dữ liệu và kết quả thử nghiệm chỉ dùng để tham khảo trong phạm vi bản Demo.',
      },
      {
        heading: 'Tài khoản và bảo mật',
        body: 'Cung cấp thông tin đăng ký chính xác, giữ kín mật khẩu và dùng tài khoản của mình. Không mạo danh người khác hoặc truy cập dữ liệu ngoài phạm vi được cấp quyền.',
      },
      {
        heading: 'Quy chế thi trực tuyến',
        body: 'Tuân thủ hướng dẫn của giáo viên và quy chế của từng kỳ thi. Không làm bài hộ, trao đổi đáp án hoặc sử dụng tài liệu và công cụ trái quy định. Hệ thống có thể ghi nhận hành vi rời tab hoặc thoát toàn màn hình tùy cấu hình kỳ thi.',
      },
      {
        heading: 'Trách nhiệm nội dung',
        body: 'Chỉ tải lên tài liệu mà bạn có quyền sử dụng và chia sẻ. Tôn trọng bản quyền, thông tin cá nhân và giữ nội dung phù hợp với môi trường giáo dục.',
      },
      {
        heading: 'Tính sẵn sàng dữ liệu',
        body: 'Dữ liệu thử nghiệm có thể thay đổi hoặc bị đặt lại khi bảo trì. Nếu cần hỗ trợ, hãy gửi email đến phamtinh9099@gmail.com.',
      },
    ],
  },
  demo: {
    title: 'Thông tin về sản phẩm Demo',
    items: [
      {
        heading: 'Giới thiệu đồ án',
        body: 'Đây là sản phẩm Demo thuộc Đồ án 2 do tác giả PTTinh phát triển tại Trường Đại học Nam Cần Thơ, minh họa quy trình quản lý ngân hàng câu hỏi và tổ chức thi trắc nghiệm trực tuyến.',
      },
      {
        heading: 'Các tính năng nổi bật',
        body: 'Bóc tách câu hỏi từ Word/PDF giữ nguyên công thức KaTeX và hình ảnh, trình soạn thảo hai chiều trực quan, sinh đề theo ma trận nhận thức Bloom, phòng thi toàn màn hình chống gian lận và sổ tay ôn tập câu sai.',
      },
      {
        heading: 'Liên hệ & Góp ý',
        body: 'Mọi góp ý chuyên môn hoặc phản hồi lỗi giao diện trong quá trình trải nghiệm bản Demo xin gửi về email: phamtinh9099@gmail.com.',
      },
    ],
  },
};

export default function SystemPolicyModal({ policy, onClose }) {
  const modalContent = POLICY_MODALS[policy];

  return (
    <Modal
      rootClassName="system-policy-modal"
      destroyOnHidden
      title={modalContent?.title}
      open={Boolean(modalContent)}
      onCancel={onClose}
      footer={[
        <Button key="close" type="primary" onClick={onClose}>
          Đã hiểu
        </Button>,
      ]}
      width={620}
    >
      {modalContent && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 4 }}>
          <div className="soft-banner soft-banner--amber" style={{ fontSize: 13, padding: '10px 14px' }}>
            <span>
              <strong>Thông báo bản Demo:</strong> Nội dung dưới đây áp dụng cho môi trường thử nghiệm của Đồ án 2 (PTTinh — Trường Đại học Nam Cần Thơ).
            </span>
          </div>
          {modalContent.items.map((section) => (
            <div
              key={section.heading}
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-color)',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)', marginBottom: 4 }}>
                {section.heading}
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                {section.body}
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
