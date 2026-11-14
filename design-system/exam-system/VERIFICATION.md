# Kiểm tra và ảnh giao diện

Thực hiện ngày 14/11/2026. Tham chiếu: 19 thumbnail Canva; chuẩn hóa sidebar navy cho cả ba vai trò, giữ Ant Design và minh họa SVG cục bộ. Skill UI/UX Pro Max được lưu trong `.agents/skills/ui-ux-pro-max/` cùng giấy phép upstream; có thể dùng tiếp ở các phiên sau.

## Kết quả

- `npm run lint`: đạt (46 tệp nguồn, 0 cảnh báo, 0 lỗi).
- `npm run build`: đạt (`3.606` module). Vite còn cảnh báo chunk JavaScript lớn hơn 500 kB; ứng dụng hiện tải các route trong cùng bundle.
- `composer test` (trong `backend/` trên CSDL kiểm thử `doan2_exam_test`): đạt `90/90` bài kiểm thử (`670` assertions), bao gồm cả các ca hồi quy bóc tách ảnh đầu dòng tiêu đề câu hỏi, ngữ cảnh dùng chung và bảng đáp án DOCX.
- `git diff --check`: đạt.
- Chrome/Playwright: đăng nhập thật bằng ba tài khoản demo; kiểm tra 15 route ở 1366 × 768, 1024 × 768 và 390 × 768, tổng 45 lượt xem. Không có lỗi JavaScript, đăng nhập thất bại hoặc tràn ngang document. Bảng rộng cuộn bên trong vùng bảng.
- Mở panel thành viên lớp học và form tạo câu hỏi trên dữ liệu thật; chụp thêm báo cáo kỳ thi ở cả ba kích thước.
- Phòng thi dùng fixture chỉ trong trình duyệt, chặn mọi request của attempt kiểm thử: chọn đáp án gửi `sync-answers`, đánh dấu cập nhật trạng thái, mở palette trên mobile. Không tạo attempt thật. Kết quả fixture với `can_view_details=false` không render đáp án.
- Đối chiếu diff: toàn bộ phần mã trước JSX chính của `ExamRoomPage` giữ nguyên, gồm timer, đồng bộ, nháp, vi phạm và nộp bài. `router`, `authStore`, Axios client và `MathContent` không đổi; backend không đổi.
- Đã rà focus/skip link, nhãn điều khiển mới, trạng thái có chữ, vùng chạm trên mobile, placeholder dễ đọc và reduced motion theo checklist skill. Đây không phải chứng nhận accessibility toàn bộ ứng dụng.

## Ảnh theo màn hình Canva

Ảnh desktop chụp rộng 1366px, chiều cao mở rộng theo nội dung thực tế. Số liệu lấy từ dữ liệu demo đang có, nên khác số liệu minh họa Canva. Ảnh phòng thi và kết quả có hậu tố `fixture` để phân biệt với dữ liệu thật.

| Canva | Trang | Ảnh |
| --- | --- | --- |
| 1 | Đăng nhập | [Desktop](previews/login-1366.png), [Mobile](previews/login-390.png) |
| 2 | Hồ sơ | [Xem ảnh](previews/profile-1366.png) |
| 3 | Tổng quan admin | [Xem ảnh](previews/admin-dashboard-1366.png) |
| 4 | Người dùng | [Xem ảnh](previews/admin-users-1366.png) |
| 5 | Môn học | [Xem ảnh](previews/admin-subjects-1366.png) |
| 6 | Kiểm duyệt | [Xem ảnh](previews/admin-system-1366.png) |
| 7 | Tổng quan giáo viên | [Xem ảnh](previews/teacher-dashboard-1366.png) |
| 8 | Lớp học | [Danh sách](previews/teacher-classrooms-1366.png), [Panel](previews/teacher-classroom-panel-1366.png) |
| 9 | Ngân hàng câu hỏi | [Danh sách](previews/teacher-questions-1366.png), [Panel](previews/teacher-question-panel-1366.png) |
| 10 | Tải tài liệu | [Xem ảnh](previews/teacher-imports-1366.png) |
| 11 | Rà soát bóc tách | Đã nâng cấp thành giao diện Split-Screen đồng bộ hai chiều thời gian thực (`ExamReviewCard` + trình soạn thảo CodeMirror 6 `ExamTextEditor` + `Drawer` xem file `.docx`/`.pdf` gốc). |
| 12 | Đề thi & kỳ thi | [Xem ảnh](previews/teacher-exams-1366.png) |
| 13 | Tạo kỳ thi | [Xem ảnh](previews/teacher-exams-create-1366.png) |
| 14 | Báo cáo | [Xem ảnh](previews/teacher-report-1366.png) |
| 15 | Góc học tập | [Xem ảnh](previews/student-dashboard-1366.png) |
| 16 | Lớp học học sinh | [Xem ảnh](previews/student-classrooms-1366.png) |
| 17 | Kỳ thi trực tuyến | [Xem ảnh](previews/student-exams-1366.png) |
| 18 | Tự ôn tập | [Xem ảnh](previews/student-practice-1366.png) |
| 19 | Phòng thi | [Desktop](previews/student-exam-room-fixture-1366.png), [Mobile](previews/student-exam-room-fixture-390.png) |
| Bổ sung | Kết quả, khóa đáp án | [Xem ảnh](previews/student-result-policy-fixture-1366.png) |

## Giới hạn kiểm tra

Chưa chạy trọn luồng ghi dữ liệu thật: tạo câu hỏi, import DOCX/PDF và xác nhận, phát hành kỳ thi, làm bài rồi nộp bài. Chưa kiểm tra timeout/vi phạm với server thật. Không chạy PHP tests vì không đổi backend và bộ test có thể reset database kiểm thử. Không bổ sung thông báo, tài liệu, camera hay trang hỗ trợ khi backend chưa có chức năng tương ứng.
