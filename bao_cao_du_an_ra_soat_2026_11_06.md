# BÁO CÁO ĐỒ ÁN 2

## Hệ thống quản lý ngân hàng câu hỏi và tổ chức thi trắc nghiệm trực tuyến

**Bản biên soạn theo mã nguồn và đối chiếu tài liệu UML — ngày 06/11/2026**

| Thông tin | Nội dung |
| --- | --- |
| Phạm vi | Backend Laravel, frontend React, migrations, mô hình dữ liệu, nghiệp vụ, kiểm thử và tài liệu hiện có |
| Nguồn quy tắc UML | *Ngôn ngữ mô hình hóa UML*, ThS. Đặng Mạnh Huy, tệp `C:/Users/phamt/Downloads/UML.pdf`, 185 trang |
| Cách đánh số trang tham chiếu | Trang vật lý trong PDF, bắt đầu từ 1 |
| Cơ sở mô tả | Mã trong working tree tại thời điểm rà soát, bao gồm thay đổi cục bộ chưa commit |
| Cập nhật khắc phục | 09/11/2026 & 14/11/2026; giữ tên tệp theo mốc rà soát 06/11/2026, cập nhật đồng bộ sau khi nâng cấp UI/UX, trình soạn thảo đề thi 2 chiều và bộ bóc tách tài liệu |
| Sản phẩm | Báo cáo Markdown, bản Word có hình (`bao_cao_du_an_ra_soat_2026_11_06.docx`, `docs/bao_cao_do_an_2/BAO_CAO_DO_AN_2_PHAM_TRONG_TINH.docx`) và bộ tài liệu Design System (`design-system/exam-system/`) |
| Sinh viên, mã sinh viên, lớp, giảng viên hướng dẫn | Người thực hiện đồ án bổ sung trước khi nộp |

Tài liệu này là bản mới, không thay thế hoặc chỉnh sửa hai tài liệu thiết kế đang có. Các ví dụ định danh trong sơ đồ là dữ liệu giả. Không đưa mật khẩu, token, cấu hình `.env` hay tài liệu tải lên của người dùng vào báo cáo.

**Kết quả chính:** dự án có 3 vai trò, 26 nhóm Use Case, 18 bảng nghiệp vụ, 8 bảng hạ tầng được khai báo trong migrations, 104 mục route API và 19 thành phần trang giao diện (đã được thiết kế lại đồng bộ theo Design System `design-system/exam-system/`). Bộ kiểm thử hiện tại đạt **90 tests/670 assertions** (tăng từ 87 tests/651 assertions ở mốc 09/11/2026), gồm 18 test hồi quy nghiệp vụ và các test mới cho bộ bóc tách ảnh đầu tiêu đề câu hỏi, đoạn dẫn ngữ cảnh dùng chung và công thức OMML. Giao diện nhập đề (`ImportPage`) đã được nâng cấp thành màn hình Split-Screen đồng bộ hai chiều thời gian thực giữa danh sách thẻ câu hỏi tương tác (`ExamReviewCard`) và trình soạn thảo văn bản cấu trúc CodeMirror 6 (`ExamTextEditor`), kèm ngăn kéo (`Drawer`) xem file `.docx`/`.pdf` gốc. Đã chặn xem kết quả khi đang làm, tiêm phương án của câu khác và nhận đáp án gửi quá hạn; sửa câu hỏi giữ nguyên ID phương án đã dùng. Xác nhận import, thống kê nhiều lượt/ma trận, lọc sổ tay và ghi nhận vi phạm cũng đã được sửa theo phạm vi đợt này. Vì vậy, “có triển khai” trong báo cáo không đồng nghĩa đã sẵn sàng sử dụng cho kỳ thi chính thức.

### Mục lục

1. Tổng quan và phương pháp khảo sát.
2. Danh mục chức năng và phân quyền.
3. Đặc tả Use Case.
4. Mô hình UML và đối chiếu quy tắc trong UML.pdf.
5. Thiết kế cơ sở dữ liệu.
6. Kiến trúc và xử lý nghiệp vụ.
7. Kết quả review và các điểm cần hoàn thiện.
8. Kiểm thử và hướng dẫn vận hành.
9. Kết luận và hướng phát triển.
10. Phụ lục A: từ điển dữ liệu đầy đủ.
11. Phụ lục B: danh mục API thực tế.
12. Phụ lục C: giao diện và tài liệu tham chiếu.

## 1. Tổng quan và phương pháp khảo sát

### 1.1. Bài toán và mục tiêu

Trong tổ chức kiểm tra trắc nghiệm, giáo viên cần tái sử dụng câu hỏi, phân loại kiến thức, thiết lập bài kiểm tra, giao cho đúng đối tượng và tổng hợp kết quả. Cách xử lý bằng nhiều tệp rời gây khó khăn khi kiểm soát phiên bản câu hỏi, chấm điểm và theo dõi tiến độ học tập.

Đồ án xây dựng một ứng dụng web hỗ trợ chu trình: quản lý tài khoản và môn học → tổ chức lớp → xây dựng ngân hàng câu hỏi → tạo kỳ thi cố định hoặc theo ma trận → học sinh làm bài → chấm điểm và phân tích kết quả → phản hồi và ôn tập. Luồng nhập DOCX/PDF giảm thao tác nhập lại; luồng ngân hàng cá nhân/kho chung hỗ trợ chia sẻ có kiểm duyệt.

### 1.2. Phạm vi thực tế

Hệ thống hiện tập trung vào câu hỏi trắc nghiệm chọn **một** phương án. CRUD thủ công chấp nhận 2–6 phương án và kiểm tra đúng một đáp án đúng. Bộ phân tích tài liệu thiên về mẫu A/B/C/D; không suy rộng thành hỗ trợ mọi loại câu hỏi. Bộ đề tự luyện là dữ liệu riêng của học sinh và không tham gia sổ điểm kỳ thi chính thức.

Không thấy triển khai tự đăng ký tài khoản, quên mật khẩu qua email, tự luận/chấm tay, OCR tích hợp, gọi AI sinh đề, xuất báo cáo PDF, WebSocket giám sát, ngân hàng đề chuẩn QTI/SCORM, danh mục khối lớp riêng hoặc cổng thanh toán. Đây là giới hạn phạm vi, không được mô tả như chức năng đã hoàn thành. Bảng `password_reset_tokens` tồn tại do khung Laravel nhưng không chứng minh có luồng quên mật khẩu.

### 1.3. Phương pháp và nguồn bằng chứng

| Nhóm khảo sát | Nguồn kiểm tra | Cách dùng |
| --- | --- | --- |
| API và quyền | `backend/routes/api.php`, `bootstrap/app.php`, `EnsureRole`, các controller | Kiểm tra route có thật, middleware, validation, chủ sở hữu và response |
| Dữ liệu | Toàn bộ 19 migration và 18 model | Hợp nhất migration gốc với migration nâng cấp; phân biệt SQL và Eloquent casts |
| Nghiệp vụ | `AttemptService`, `GradingService`, `MatrixGeneratorService`, `StatisticsService`, `GradebookService` | Đọc luồng điều kiện, transaction, tính điểm và thống kê |
| Nhập tài liệu | `Services/DocumentParser/`, `ImportController`, `PracticeController` | Kiểm tra DOCX, PDF, OMML, đáp án định dạng và bản nháp |
| Giao diện | Router, layout, 19 trang, `components/ui/`, `components/import/`, `antdTheme.js`, `styles/*.css`, HTTP client, store, `MathContent` | Đối chiếu thao tác UI với API; đọc luồng lưu đáp án, đồng bộ soạn thảo đề 2 chiều và hiển thị công thức |
| Chất lượng | Tests sản phẩm (90 tests/670 assertions), 18 regression nghiệp vụ, lint (46 tệp), build (3.606 modules); 4 probe cũ là bằng chứng lịch sử | Ghi kết quả chạy thực tế; không suy diễn độ phủ phần trăm |
| UML | Toàn bộ phần văn bản của PDF và kiểm tra hình minh họa tại các trang liên quan | Áp dụng quy tắc vào bộ sơ đồ mới, không xem ví dụ trong PDF là yêu cầu chức năng của đồ án |

Đã kiểm tra `git status` trước khi làm việc. Đợt 06/11 tập trung biên soạn; ngày 09/11 đã sửa mã trong phạm vi kế hoạch và thêm 18 bài kiểm thử hồi quy; đến ngày 14/11 đã hoàn thiện hệ thống giao diện theo Design System (`design-system/exam-system/`), nâng cấp trình soạn thảo đề thi 2 chiều bằng CodeMirror 6 (`ExamTextEditor`, `ExamReviewCard`, `examTextParser.js`) và bổ sung xử lý ảnh neo đầu dòng tiêu đề câu hỏi cùng đoạn dẫn ngữ cảnh dùng chung trong `DocxExtractor`/`QuestionTextParser`. Chưa kiểm tra tải đồng thời quy mô lớn hay hạ tầng production; danh sách bảng là cấu trúc suy ra từ migrations, không phải bản chụp dữ liệu ứng dụng đang vận hành.

### 1.4. Nền tảng công nghệ

| Tầng | Thành phần theo mã nguồn | Vai trò |
| --- | --- | --- |
| Giao diện | React 19, Vite 8, Ant Design 6, React Router 7, Design System (`antdTheme.js`, `styles/*.css`) | SPA, giao diện chuẩn hóa theo vai trò, form và điều hướng đáp ứng đa thiết bị |
| Trạng thái và HTTP | Zustand, Axios, Day.js | Hồ sơ/token phía trình duyệt, gọi REST API, xử lý thời gian |
| Nội dung & Soạn thảo | DOMPurify, KaTeX, docx-preview, CodeMirror 6 (`@uiw/react-codemirror`) | Lọc HTML, hiển thị công thức, xem trước Word, soạn thảo & đồng bộ đề thi 2 chiều |
| Trực quan dữ liệu | Recharts | Phổ điểm, xu hướng và tổng quan |
| Backend | PHP từ 8.2, Laravel 12, Sanctum 4 | REST API, bearer token, middleware và ORM |
| Cơ sở dữ liệu | MySQL, Eloquent migrations | Ràng buộc quan hệ, lưu lượt thi và kết quả |
| Tài liệu/Excel | Smalot PdfParser, ZIP/DOM/XML, Maatwebsite Excel | Bóc tách PDF, DOCX, nhập tài khoản và xuất XLSX |
| Nhiệm vụ định kỳ | Laravel Scheduler | Quét và thu lượt thi quá hạn mỗi phút |

Phiên bản ở đây lấy từ manifests và môi trường build của repository, không phải tuyên bố về phiên bản mới nhất trên thị trường. Backend có khai báo PHPWord nhưng extractor DOCX hiện dùng ZIP/DOM trực tiếp. Sanctum đang dùng personal access token, không phải JWT.

## 2. Danh mục chức năng và phân quyền

### 2.1. Tác nhân và biên hệ thống

Ba tác nhân nghiệp vụ là Quản trị viên, Giáo viên và Học sinh/Sinh viên. “Người dùng” và “Người quản lý giảng dạy” trong Use Case là vai trò trừu tượng để gom các khả năng chung, không tạo thêm giá trị `users.role`. Admin được vào nhóm API giáo viên; nhóm API học sinh chỉ nhận `student`. Quyền vào route giáo viên không bảo đảm mọi truy vấn của Admin đều bỏ qua lọc sở hữu; các truy vấn sinh ma trận vẫn dùng `teacher_id` của kỳ thi.

Biên hệ thống bao gồm SPA, API, bộ phân tích tài liệu, MySQL, nơi lưu tệp và bộ lập lịch. Cơ sở dữ liệu, parser và scheduler không là tác nhân người dùng trong Use Case tổng quan. Tác nhân tương tác từ ngoài biên; lớp `User` bên trong mô hình dữ liệu lưu thông tin của họ.

### 2.2. Chức năng dùng chung và quản trị

| Mã | Nhóm chức năng | Các thao tác đã có | Giao diện / nguồn chính |
| --- | --- | --- | --- |
| UC01 | Xác thực tài khoản | Đăng nhập bằng email/mật khẩu, lấy hồ sơ hiện tại, đăng xuất và thu hồi token hiện tại | `LoginPage`, `AuthController` |
| UC02 | Quản lý hồ sơ cá nhân | Sửa họ tên/avatar URL; đổi mật khẩu có xác nhận mật khẩu cũ | `ProfilePage`, `AuthController` |
| UC03 | Theo dõi tổng quan | Admin xem số lượng và xu hướng; giáo viên xem lớp, kỳ thi, chờ duyệt; học sinh xem tiến bộ và phản hồi | Ba trang Dashboard và ba dashboard controller |
| UC04 | Quản lý người dùng | Tìm/lọc/phân trang, thêm/sửa/xem, khóa/mở khóa, khóa hàng loạt, đặt lại mật khẩu, tải mẫu và nhập XLSX/XLS/CSV | `UsersPage`, `UserController`, `UsersImport` |
| UC05 | Quản lý môn học | Thêm/sửa/xem/xóa; chặn xóa môn còn lớp, danh mục hoặc kỳ thi | `SubjectsPage`, `SubjectController` |
| UC06 | Kiểm duyệt kho chung | Xem câu chờ duyệt kèm đáp án; duyệt thành public hoặc từ chối về private | `AdminSystemPage`, `SystemManageController` |
| UC07 | Điều phối lớp và kỳ thi | Xem lớp toàn hệ thống, chuyển giáo viên phụ trách; API đóng khẩn cấp và thu bài đang làm đã có, chưa có nút riêng trên trang quản trị | `AdminSystemPage` cho lớp; `SystemManageController`, `GradingService` cho API đóng khẩn |
| UC08 | Tra cứu nhật ký tổng hợp | Tổng hợp vi phạm, lịch sử nhập tài liệu và phản hồi câu hỏi | `AdminSystemPage`, `auditLogs()` |
| UC09 | Cấu hình hệ thống | Dung lượng tải lên, grace period, cảnh báo mặc định, học kỳ, tên trường, bật/tắt nhập file tự luyện | `AdminSystemPage`, `SystemSetting` |

UC08 hiện là màn hình tổng hợp từ ba nguồn, không có bảng audit độc lập ghi toàn bộ thao tác quản trị. `student_practice_enabled` được kiểm tra ở thao tác phân tích file; không khóa toàn bộ API bộ đề đã lưu. `current_semester` và `school_name` là cấu hình được lưu, không suy ra có quản lý học kỳ bằng bảng riêng.

### 2.3. Chức năng giảng dạy

| Mã | Nhóm chức năng | Các thao tác đã có | Giao diện / nguồn chính |
| --- | --- | --- | --- |
| UC10 | Quản lý lớp và thành viên | Tạo mã lớp, sửa/đóng/xóa lớp đủ điều kiện; bật duyệt; thêm bằng email/MSSV; duyệt/chặn/xóa thành viên | `ClassroomsPage`, Teacher `ClassroomController` |
| UC11 | Quản lý danh mục câu hỏi | Cây môn/chương/bài, thêm/sửa/xóa; không xóa danh mục còn câu hỏi hoặc danh mục con | `QuestionBankPage`, `QuestionCategoryController` |
| UC12 | Quản lý ngân hàng câu hỏi | Tạo/sửa/xem, lọc nội dung/mức độ/tag/danh mục/phạm vi, nhân bản, đề xuất/rút đề xuất kho chung, cập nhật/xóa hàng loạt; ẩn câu đã sử dụng khi xóa | `QuestionBankPage`, `QuestionController` |
| UC13 | Nhập ngân hàng từ tài liệu | Upload DOCX/PDF, bóc tách (kèm công thức OMML sang LaTeX, bảng đáp án và ngữ cảnh dùng chung), rà soát đồng bộ 2 chiều thời gian thực giữa thẻ câu hỏi (`ExamReviewCard`) và trình soạn thảo CodeMirror 6 (`ExamTextEditor`), mở `Drawer` xem file gốc, lưu/mở lại bản nháp, xác nhận nhập, xóa bản nhập | `ImportPage`, `ExamReviewCard`, `ExamTextEditor`, `examTextParser.js`, `ImportController`, DocumentParser |
| UC14 | Tạo kỳ thi từ bản nhập | Khi xác nhận nhập, tùy chọn tạo ngay đề fixed, gắn lớp tùy chọn và phát hành | `ImportPage`, `ImportController::confirm` |
| UC15 | Thiết lập và phát hành kỳ thi | Tạo/sửa/xóa/nhân bản; chọn câu fixed hoặc cấu hình matrix; kiểm tra đủ câu; xem thử; phát hành/đóng; cấu hình lịch, thời lượng, mật khẩu, lượt thi, đảo đề, review và lấy điểm | `ExamsPage`, `ExamCreateEditPage`, `ExamController` |
| UC16 | Giám sát và can thiệp lượt thi | Xem tiến độ/số đáp án/số vi phạm; cộng 1–60 phút; thu bài thường hoặc do vi phạm; xóa lượt thi lỗi và đánh lại số lượt | `ExamReportPage`, `ExamReportController` |
| UC17 | Phân tích kết quả kỳ thi | Tổng quan, histogram, p, D, phân bố phương án, gợi ý; sửa mức độ/đồng bộ từ p; xem lượt thi, xuất XLSX | `ExamReportPage`, `StatisticsService` |
| UC18 | Quản lý sổ điểm lớp | Lấy điểm highest/latest/average, quy về thang 10 cho trung bình, tính điểm tích lũy và xuất XLSX | `ClassroomsPage`, `GradebookService` |
| UC19 | Xử lý phản hồi câu hỏi | Lọc và trả lời; đặt pending/resolved/dismissed; quyền theo tác giả câu hoặc giáo viên kỳ thi | `QuestionBankPage`, `TeacherDashboardPage`, `QuestionController` |

Màn hình giám sát giáo viên lấy dữ liệu lúc tải trang và khi làm mới/can thiệp, chưa có WebSocket hoặc polling định kỳ trong `ExamReportPage`. Chức năng cộng giờ sửa `expires_at` của lượt thi, có thể vượt `exam.end_time`; cần chốt chính sách tiếp tục bài trong tình huống này.

### 2.4. Chức năng học sinh

| Mã | Nhóm chức năng | Các thao tác đã có | Giao diện / nguồn chính |
| --- | --- | --- | --- |
| UC20 | Tham gia lớp học | Nhập mã; duyệt tự động hoặc chờ; xem lớp đã tham gia; người bị chặn không thể nhập lại mã để vượt chặn | `StudentClassroomsPage`, Student `ClassroomController` |
| UC21 | Tra cứu kỳ thi | Danh sách theo lớp, tìm theo mã, thông tin lịch và lịch sử lượt thi đi kèm | `StudentExamsPage`, Student `ClassroomController` |
| UC22 | Thực hiện bài thi | Bắt đầu/tiếp tục, mật khẩu nếu có, đảo đề ổn định, chọn đáp án/gắn cờ, lưu máy và server, đồng hồ, cảnh báo trình duyệt, nộp bài | `ExamRoomPage`, `AttemptController`, `AttemptService`, `GradingService` |
| UC23 | Xem kết quả được phép | Chỉ lượt đã kết thúc; điểm/đáp án/lời giải theo review_mode | `ExamResultPage`, `formatReviewResult()` |
| UC24 | Gửi phản hồi câu hỏi | Báo lỗi câu thuộc lượt thi từ trang kết quả khi có chi tiết; xem phản hồi gần đây tại Dashboard. API cho phép gửi trong khi làm nhưng phòng thi chưa có nút gửi | `ExamResultPage`, `StudentDashboardPage`, `reportQuestion()` |
| UC25 | Ôn tập câu trả lời sai | Gom câu sai từ lượt hoàn tất được phép xem chi tiết; đếm số lần sai và xem lời giải | `StudentPracticePage`, `PracticeController::mistakes` |
| UC26 | Tự luyện bằng bộ đề cá nhân | Nhập file, lưu/xem/xóa bộ đề, đảo câu/đáp án, nộp/chấm thang 10, lưu điểm tốt nhất/gần nhất và số lượt | `StudentPracticePage`, `PracticeController` |

UC21 hiện lọc `published`: kỳ thi đã đóng bằng thao tác quản trị/giáo viên có thể biến mất khỏi danh sách dù vẫn còn lịch sử lượt thi. Bộ tự luyện trả cả đáp án cho chủ bộ đề, phù hợp chức năng tự học; không dùng API này để tổ chức đánh giá chính thức có bảo mật đề.

### 2.5. Các quy tắc nghiệp vụ cần phân biệt

| Quy tắc | Hiện trạng | Điểm cần lưu ý |
| --- | --- | --- |
| Tài khoản và role | Kiểm tra bearer token, role ở server; tài khoản locked bị chặn tại role middleware | API hồ sơ dùng auth:sanctum riêng; token không tự bị thu hồi khi khóa/đổi mật khẩu |
| Chủ sở hữu | Nhiều thao tác lớp/câu hỏi/kỳ thi kiểm tra owner | Chọn lớp để giao đề chưa kiểm tra lớp có thuộc giáo viên, xem R07 |
| Kho câu hỏi | Teacher thấy public và câu của mình; đề xuất phải qua admin | DB default visibility là public, còn API tạo mới của teacher dùng private |
| Bắt đầu thi | Published, trong giờ, membership approved nếu giao lớp, mật khẩu, giới hạn lượt | `max_attempts=0` là không giới hạn; chưa chống request start đồng thời |
| Thứ tự đề | question_order và options_order lưu trong AttemptAnswer | Chỉ cố định thứ tự/ID, chưa cố định phiên bản nội dung và đáp án |
| Hạn làm bài | Ban đầu min(thời điểm bắt đầu + thời lượng, end_time) | Submit/sync/show/scheduler kiểm tra hạn; result hết hạn thu bài trước khi review |
| Chấm điểm | Một lựa chọn/câu, đúng hưởng max_score, sai/bỏ trống 0; quy đổi tổng theo thang đề | Final answers kiểm tra options_order; JOIN chấm điểm ràng buộc question_id |
| Lượt vi phạm | Chạm ngưỡng chuyển violated và chấm đáp án đã lưu | Không tự đặt tổng điểm 0; sự kiện trình duyệt không phải bằng chứng tuyệt đối về gian lận |
| Xem lại | no_review, score_only, full_review, after_closed | Result trả 422 khi vẫn đang làm; thu bài khi hết hạn/đóng kỳ thi rồi xét review_mode |
| Điểm cuối kỳ thi | highest/latest/average của các lượt hoàn tất | Khác với báo cáo thống kê hiện tính theo tất cả lượt |
| Xóa dữ liệu | Chặn xóa nhiều đối tượng đã có dữ liệu; câu đã dùng chuyển inactive | Sửa câu đã dùng giữ nguyên số lượng và ID options; nội dung chưa có snapshot; reset lượt là xóa vật lý |

## 3. Đặc tả Use Case

Mẫu giữ đủ 10 thành phần trên slide 43–44 của `UML.pdf`; bổ sung Use Case ID, Priority và phân loại Primary/Secondary theo yêu cầu đợt chuẩn hóa. Mỗi bảng có 10 nhóm thông tin: Name/ID chung một dòng; các tình huống lỗi nằm trong Exception Flow(s), trạng thái khi lỗi nằm trong Minimal guarantee. Các trường ID/Priority và phân loại tác nhân là phần bổ sung, không phải trích nguyên văn slide. Basic Flow đánh số bước; Alternative/Exception dùng mã gắn bước (3a, 3b, 3e...). Postconditions ghi riêng Success guarantee và Minimal guarantee. Priority là mức ưu tiên mục tiêu sử dụng, khác mức lỗi P0/P1/P2 ở mục 7.

### UC01. Xác thực tài khoản

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Xác thực tài khoản / UC01 |
| Use Case Description | Cấp phiên truy cập theo vai trò hoặc kết thúc phiên hiện tại. |
| Actor (Primary / Secondary) | Primary: Người dùng: admin, teacher, student.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Cao |
| Trigger | Người dùng cần vào hệ thống hoặc đăng xuất. |
| Precondition(s) | Đăng nhập: tài khoản đã được cấp; đăng xuất: có token hợp lệ. |
| Postcondition(s) | Success guarantee: Đăng nhập tạo personal access token và trạng thái client; đăng xuất xóa token hiện tại.<br>Minimal guarantee: Đăng nhập lỗi không cấp token mới; tài khoản và dữ liệu nghiệp vụ không đổi. |
| Basic Flow | 1. Nhập email/mật khẩu. 2. Server kiểm tra hash và status. 3. Cấp token cùng hồ sơ. 4. Client chuyển dashboard theo role. |
| Alternative Flow(s) | 1a. Đăng xuất: gọi logout, thu hồi token hiện tại, xóa trạng thái client. /me đọc lại hồ sơ bằng token. |
| Exception Flow(s) | 1e. Thông tin sai: 422; locked: 403; token không hợp lệ: 401. |
 Thông tin sai: 422; locked: 403; token không hợp lệ: 401. |
 Đăng nhập lỗi không cấp token mới; tài khoản và dữ liệu nghiệp vụ không đổi. |

**Truy vết:** AuthController; LoginPage; AuthRbacTest; Hình 09.

### UC02. Quản lý hồ sơ cá nhân

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Quản lý hồ sơ cá nhân / UC02 |
| Use Case Description | Cập nhật thông tin cá nhân và mật khẩu truy cập. |
| Actor (Primary / Secondary) | Primary: Người dùng đã xác thực.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Trung bình |
| Trigger | Người dùng mở Hồ sơ và chọn cập nhật. |
| Precondition(s) | Token hợp lệ; đổi mật khẩu phải có mật khẩu hiện tại. |
| Postcondition(s) | Success guarantee: Họ tên/avatar URL hoặc password hash được cập nhật.<br>Minimal guarantee: Validation lỗi không cập nhật dữ liệu; token khác chưa bị thu hồi tự động khi đổi mật khẩu. |
| Basic Flow | 1. Mở hồ sơ. 2. Nhập thay đổi. 3. Server kiểm tra trường. 4. Lưu và trả hồ sơ cập nhật. |
| Alternative Flow(s) | 2a. Đổi mật khẩu: nhập mật khẩu cũ, mới và xác nhận; server kiểm tra trước khi lưu. |
| Exception Flow(s) | 2e. Thiếu họ tên, URL quá dài, mật khẩu cũ sai, mật khẩu mới không khớp hoặc ngắn: 422. |
 Thiếu họ tên, URL quá dài, mật khẩu cũ sai, mật khẩu mới không khớp hoặc ngắn: 422. |
 Validation lỗi không cập nhật dữ liệu; token khác chưa bị thu hồi tự động khi đổi mật khẩu. |

**Truy vết:** AuthController::updateProfile/changePassword; ProfilePage.

### UC03. Theo dõi tổng quan

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Theo dõi tổng quan / UC03 |
| Use Case Description | Cung cấp các số liệu và công việc cần chú ý theo vai trò. |
| Actor (Primary / Secondary) | Primary: Admin, giáo viên hoặc học sinh.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Trung bình |
| Trigger | Mở dashboard sau đăng nhập hoặc điều hướng về tổng quan. |
| Precondition(s) | Có token và role được phép vào dashboard tương ứng. |
| Postcondition(s) | Success guarantee: Hiển thị dữ liệu tổng hợp, không làm thay đổi bài thi.<br>Minimal guarantee: Không có thay đổi nghiệp vụ từ thao tác chỉ đọc; giao diện báo lỗi tải dữ liệu. |
| Basic Flow | 1. Client gọi dashboard đúng role. 2. Server truy vấn dữ liệu theo phạm vi. 3. Trả thống kê và danh sách. 4. UI hiển thị biểu đồ/thẻ. |
| Alternative Flow(s) | 3a. Giáo viên có lối tắt duyệt thành viên/phản hồi; các thao tác ghi thuộc UC10/UC19. Học sinh no_review không được đưa điểm đó vào biểu đồ. |
| Exception Flow(s) | 3e. 401/403; lỗi truy vấn hoặc mạng. |
 401/403; lỗi truy vấn hoặc mạng. |
 Không có thay đổi nghiệp vụ từ thao tác chỉ đọc; giao diện báo lỗi tải dữ liệu. |

**Truy vết:** Ba DashboardController; ba DashboardPage; SystemRegressionTest cho no_review.

### UC04. Quản lý người dùng

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Quản lý người dùng / UC04 |
| Use Case Description | Cấp và quản trị tài khoản sử dụng hệ thống. |
| Actor (Primary / Secondary) | Primary: Admin.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Cao |
| Trigger | Admin cần thêm, điều chỉnh, khóa hoặc nhập danh sách tài khoản. |
| Precondition(s) | Đăng nhập với role admin; tài khoản đích tồn tại khi cập nhật. |
| Postcondition(s) | Success guarantee: Tài khoản được tạo/cập nhật hoặc đổi trạng thái; kết quả import báo số thành công và lỗi dòng.<br>Minimal guarantee: CRUD validation lỗi không lưu; import có thể bỏ qua dòng lỗi và vẫn lưu dòng hợp lệ. Bảo vệ admin cuối chưa áp dụng đồng đều (R14). |
| Basic Flow | 1. Tìm/lọc tài khoản. 2. Chọn thêm hoặc sửa. 3. Nhập thông tin. 4. Server kiểm tra và lưu. 5. Tải lại danh sách. |
| Alternative Flow(s) | 2a. Khóa đơn/hàng loạt; đặt lại mật khẩu; tải mẫu và nhập XLSX/XLS/CSV. Không có endpoint xóa tài khoản. |
| Exception Flow(s) | 2e. Email/MSSV trùng, dữ liệu thiếu, file sai loại/quá giới hạn, thao tác khóa admin cuối qua toggleStatus. |
 Email/MSSV trùng, dữ liệu thiếu, file sai loại/quá giới hạn, thao tác khóa admin cuối qua toggleStatus. |
 CRUD validation lỗi không lưu; import có thể bỏ qua dòng lỗi và vẫn lưu dòng hợp lệ. Bảo vệ admin cuối chưa áp dụng đồng đều (R14). |

**Truy vết:** Admin/UserController; UsersImport; UsersPage; AuthRbacTest và SystemRegressionTest một phần.

### UC05. Quản lý môn học

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Quản lý môn học / UC05 |
| Use Case Description | Tổ chức danh mục môn dùng chung cho lớp, câu hỏi và kỳ thi. |
| Actor (Primary / Secondary) | Primary: Admin; người dùng xác thực có thể đọc danh mục chung.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Trung bình |
| Trigger | Cần tạo/sửa/xóa hoặc tra cứu môn. |
| Precondition(s) | Quyền admin cho ghi; môn tồn tại cho sửa/xóa. |
| Postcondition(s) | Success guarantee: Môn được lưu hoặc xóa khi không còn phụ thuộc.<br>Minimal guarantee: Không xóa hoặc cập nhật khi kiểm tra không đạt. |
| Basic Flow | 1. Xem danh sách. 2. Nhập code/name/description. 3. Validate mã duy nhất. 4. Lưu và hiển thị kết quả. |
| Alternative Flow(s) | 2a. Xóa: đếm lớp, danh mục câu và kỳ thi; chỉ xóa nếu cả ba đều rỗng. Đọc chung qua /subjects. |
| Exception Flow(s) | 2e. Mã trùng, trường thiếu: 422; môn còn dữ liệu: 422. |
 Mã trùng, trường thiếu: 422; môn còn dữ liệu: 422. |
 Không xóa hoặc cập nhật khi kiểm tra không đạt. |

**Truy vết:** Admin/SubjectController; SubjectsPage; các migration liên quan subjects.

### UC06. Kiểm duyệt kho chung

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Kiểm duyệt kho chung / UC06 |
| Use Case Description | Quyết định đưa câu giáo viên đề xuất vào ngân hàng chung. |
| Actor (Primary / Secondary) | Primary: Admin.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Trung bình |
| Trigger | Có câu pending_public cần xem xét. |
| Precondition(s) | Admin có quyền; câu được chọn tồn tại. |
| Postcondition(s) | Success guarantee: Duyệt đặt visibility=public; từ chối đặt private.<br>Minimal guarantee: Thao tác lỗi không hoàn tất cập nhật. reason được validate nhưng hiện chưa được lưu vào một trường lịch sử riêng. |
| Basic Flow | 1. Xem danh sách chờ. 2. Đọc nội dung và đáp án. 3. Chọn duyệt. 4. Server cập nhật phạm vi. |
| Alternative Flow(s) | 3a. Từ chối đưa về private. UI làm việc trên danh sách pending, nhưng endpoint hiện chưa cưỡng chế trạng thái đầu vào pending. |
| Exception Flow(s) | 3e. Không có quyền hoặc câu không tồn tại; reason nếu gửi quá dài bị validation. |
 Không có quyền hoặc câu không tồn tại; reason nếu gửi quá dài bị validation. |
 Thao tác lỗi không hoàn tất cập nhật. reason được validate nhưng hiện chưa được lưu vào một trường lịch sử riêng. |

**Truy vết:** SystemManageController::pendingQuestions/approveQuestion/rejectQuestion; AdminSystemPage.

### UC07. Điều phối lớp và kỳ thi

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Điều phối lớp và kỳ thi / UC07 |
| Use Case Description | Điều chuyển lớp hoặc đóng kỳ thi khẩn cấp. |
| Actor (Primary / Secondary) | Primary: Admin.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Trung bình |
| Trigger | Cần đổi người phụ trách hoặc dừng kỳ thi. |
| Precondition(s) | Admin đăng nhập; lớp/kỳ thi tồn tại; người nhận lớp có role teacher/admin. |
| Postcondition(s) | Success guarantee: teacher_id của lớp đổi hoặc kỳ thi closed và các lượt đang làm được chấm.<br>Minimal guarantee: Lỗi transaction đóng kỳ thi làm rollback phần cập nhật DB; không có audit đầy đủ cho thao tác (R14). |
| Basic Flow | 1. Tra cứu lớp. 2. Chọn chuyển giáo viên phụ trách. 3. Server kiểm tra đối tượng. 4. Cập nhật và trả xác nhận. |
| Alternative Flow(s) | 2a. Đóng khẩn qua API: GradingService khóa kỳ thi, đặt closed và thu các lượt in_progress trong transaction; chưa có nút riêng gọi API này trên AdminSystemPage. Admin có thể dùng chức năng đóng tại phân hệ giáo viên. Đổi giáo viên lớp không tự chuyển chủ sở hữu mọi kỳ thi cũ. |
| Exception Flow(s) | 2e. Người nhận lớp sai role, đối tượng không tồn tại, thiếu quyền hoặc lỗi DB. |
 Người nhận lớp sai role, đối tượng không tồn tại, thiếu quyền hoặc lỗi DB. |
 Lỗi transaction đóng kỳ thi làm rollback phần cập nhật DB; không có audit đầy đủ cho thao tác (R14). |

**Truy vết:** SystemManageController; GradingService::closeExam; SystemRegressionTest.

### UC08. Tra cứu nhật ký tổng hợp

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Tra cứu nhật ký tổng hợp / UC08 |
| Use Case Description | Xem các sự kiện vi phạm, nhập tài liệu và báo lỗi. |
| Actor (Primary / Secondary) | Primary: Admin.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Trung bình |
| Trigger | Admin cần kiểm tra hoạt động gần đây. |
| Precondition(s) | Token admin hợp lệ. |
| Postcondition(s) | Success guarantee: Hiển thị danh sách tổng hợp, không ghi sự kiện mới.<br>Minimal guarantee: Không thay đổi dữ liệu nguồn. |
| Basic Flow | 1. Chọn loại all/cheat/import/feedback. 2. Server lấy tối đa 50 bản ghi mỗi nguồn. 3. Gộp/sắp theo thời gian. 4. Cắt theo per_page và trả kết quả. |
| Alternative Flow(s) | 2a. Chỉ xem một nguồn; trả các số đếm từng nguồn. Không có phân trang page đầy đủ trên dữ liệu gộp. |
| Exception Flow(s) | 2e. Thiếu quyền, lỗi tải dữ liệu. |
 Thiếu quyền, lỗi tải dữ liệu. |
 Không thay đổi dữ liệu nguồn. |

**Truy vết:** SystemManageController::auditLogs; AdminSystemPage; không có bảng audit_logs.

### UC09. Cấu hình hệ thống

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Cấu hình hệ thống / UC09 |
| Use Case Description | Điều chỉnh các tham số được SystemSetting hỗ trợ. |
| Actor (Primary / Secondary) | Primary: Admin.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Trung bình |
| Trigger | Admin mở tab cấu hình và lưu giá trị mới. |
| Precondition(s) | Quyền admin; khóa cấu hình thuộc tập DEFAULTS. |
| Postcondition(s) | Success guarantee: Giá trị cấu hình lưu key/value và cache được làm mới.<br>Minimal guarantee: Validation lỗi không lưu. setMany chưa bọc cả nhóm trong transaction, không khẳng định rollback toàn nhóm nếu lỗi giữa chừng. |
| Basic Flow | 1. Đọc cấu hình hiện có cùng mặc định. 2. Chỉnh giá trị. 3. Validate phạm vi/kiểu. 4. setMany lưu và xóa cache. |
| Alternative Flow(s) | 3a. Không có giá trị lưu thì dùng mặc định; khóa không hỗ trợ không được setMany ghi. |
| Exception Flow(s) | 3e. Giá trị ngoài giới hạn: 422; lỗi DB. |
 Giá trị ngoài giới hạn: 422; lỗi DB. |
 Validation lỗi không lưu. setMany chưa bọc cả nhóm trong transaction, không khẳng định rollback toàn nhóm nếu lỗi giữa chừng. |

**Truy vết:** SystemManageController::getSettings/updateSettings; SystemSetting; AdminSystemPage.

### UC10. Quản lý lớp và thành viên

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Quản lý lớp và thành viên / UC10 |
| Use Case Description | Tạo lớp, quản lý tình trạng lớp và danh sách học sinh. |
| Actor (Primary / Secondary) | Primary: Giáo viên hoặc admin.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Cao |
| Trigger | Cần mở lớp, duyệt học sinh hoặc chỉnh thành viên. |
| Precondition(s) | Giáo viên sở hữu lớp hoặc admin; môn hợp lệ; tài khoản được thêm là student. |
| Postcondition(s) | Success guarantee: Lớp/thành viên thay đổi theo thao tác hợp lệ.<br>Minimal guarantee: Validation/quyền lỗi không đổi đối tượng; thêm danh sách có thể thành công một phần theo định danh. |
| Basic Flow | 1. Tạo lớp với môn, tên và yêu cầu duyệt. 2. Server sinh mã duy nhất. 3. Giáo viên chia sẻ mã. 4. Xem và duyệt thành viên. |
| Alternative Flow(s) | 2a. Thêm qua email/MSSV; pending/approved/blocked; remove xóa membership; xóa lớp chỉ khi chưa gắn đề. |
| Exception Flow(s) | 2e. Lớp người khác: 403; học sinh không tìm thấy được liệt kê; lớp có đề không xóa được. |
 Lớp người khác: 403; học sinh không tìm thấy được liệt kê; lớp có đề không xóa được. |
 Validation/quyền lỗi không đổi đối tượng; thêm danh sách có thể thành công một phần theo định danh. |

**Truy vết:** Teacher/ClassroomController; ClassroomsPage; UC20 liên quan.

### UC11. Quản lý danh mục câu hỏi

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Quản lý danh mục câu hỏi / UC11 |
| Use Case Description | Phân loại câu hỏi theo cây môn/chương/bài. |
| Actor (Primary / Secondary) | Primary: Giáo viên hoặc admin.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Trung bình |
| Trigger | Cần tổ chức hoặc điều chỉnh cây danh mục. |
| Precondition(s) | Môn/cha nếu chọn tồn tại; giáo viên chỉ sửa/xóa danh mục của mình. |
| Postcondition(s) | Success guarantee: Danh mục được tạo/đổi tên/đổi cha hoặc xóa khi rỗng.<br>Minimal guarantee: Kiểm tra không đạt giữ nguyên. Chu kỳ nhiều nút và cha khác môn chưa được chặn đầy đủ (R08). |
| Basic Flow | 1. Xem cây. 2. Nhập tên và môn/cha. 3. Server kiểm tra dữ liệu. 4. Lưu và nạp lại cây. |
| Alternative Flow(s) | 2a. Xóa danh mục rỗng; server không cho xóa khi còn câu hoặc con. |
| Exception Flow(s) | 2e. Cha tự trỏ chính nó bị từ chối khi update; thiếu quyền, không tồn tại, còn dữ liệu. |
 Cha tự trỏ chính nó bị từ chối khi update; thiếu quyền, không tồn tại, còn dữ liệu. |
 Kiểm tra không đạt giữ nguyên. Chu kỳ nhiều nút và cha khác môn chưa được chặn đầy đủ (R08). |

**Truy vết:** QuestionCategoryController; QuestionCategory; QuestionBankPage.

### UC12. Quản lý ngân hàng câu hỏi

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Quản lý ngân hàng câu hỏi / UC12 |
| Use Case Description | Soạn, phân loại, tái sử dụng và đề xuất chia sẻ câu hỏi. |
| Actor (Primary / Secondary) | Primary: Giáo viên hoặc admin.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Cao |
| Trigger | Giáo viên cần câu cho đề thi hoặc cập nhật kho. |
| Precondition(s) | Teacher được xem public và câu của mình; sửa/xóa câu do mình tạo; admin được phép rộng hơn. |
| Postcondition(s) | Success guarantee: Câu/options được lưu, nhân bản hoặc thay đổi phạm vi/trạng thái.<br>Minimal guarantee: Validation lỗi không lưu; lỗi trong CRUD transaction rollback. Sửa câu đã dùng giữ số lượng và ID options; không thay selected_option_id/options_order. Chưa lưu phiên bản nội dung. |
| Basic Flow | 1. Chọn danh mục. 2. Nhập nội dung, mức độ, giải thích, tags và 2–6 phương án. 3. Chọn đúng một đáp án đúng. 4. Server lưu transaction. |
| Alternative Flow(s) | 2a. Tìm/lọc; nhân bản về private; request-public/withdraw; bulk; xóa câu đã dùng chuyển inactive. |
| Exception Flow(s) | 2e. Thiếu nội dung, không đúng một đáp án đúng, thiếu quyền hoặc câu không tồn tại. |
 Thiếu nội dung, không đúng một đáp án đúng, thiếu quyền hoặc câu không tồn tại. |
 Validation lỗi không lưu; lỗi trong CRUD transaction rollback. Sửa câu đã dùng giữ số lượng và ID options; không thay selected_option_id/options_order. Chưa lưu phiên bản nội dung. |

**Truy vết:** QuestionController; QuestionBankPage; SystemRegressionTest quyền câu riêng; BusinessRulesRegressionTest (probe R04 cũ là bằng chứng lịch sử).

### UC13. Nhập ngân hàng từ tài liệu

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Nhập ngân hàng từ tài liệu / UC13 |
| Use Case Description | Chuyển DOCX/PDF có cấu trúc sang câu hỏi có thể hiệu chỉnh. |
| Actor (Primary / Secondary) | Primary: Giáo viên hoặc admin.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Cao |
| Trigger | Người dùng chọn tài liệu để nhập. |
| Precondition(s) | Có quyền; file DOCX/PDF trong giới hạn; danh mục tồn tại khi xác nhận. |
| Postcondition(s) | Success guarantee: Bản nháp được lưu hoặc câu/options được tạo và import thành completed.<br>Minimal guarantee: Lỗi parse được ghi failed; chưa tạo câu. Lỗi transaction confirm rollback DB. Kiểm tra draft dưới lock và đúng một đáp án đúng/câu; confirm lặp trả 422. |
| Basic Flow | 1. Upload. 2. Extract blocks (kèm OMML sang LaTeX, bảng đáp án, dời ảnh neo đầu dòng tiêu đề) và parse (tách câu, đáp án, lời giải, ngữ cảnh dùng chung). 3. Rà soát trên giao diện Split-Screen đồng bộ 2 chiều (thẻ câu hỏi `ExamReviewCard` bên trái + trình soạn thảo văn bản cấu trúc CodeMirror 6 `ExamTextEditor` bên phải + `Drawer` xem file gốc). 4. Sửa nội dung/chuẩn hóa số thứ tự, click chọn đáp án đúng và gán danh mục/mức độ. 5. Xác nhận. 6. Lưu câu/options trong transaction. |
| Alternative Flow(s) | 3a. Lưu nháp và mở lại; xóa bản nhập; UC14 mở rộng khi chọn tạo kỳ thi tại điểm Xác nhận bản nhập. |
| Exception Flow(s) | 3e. File hỏng, PDF không text, sai định dạng, thiếu dữ liệu xác nhận, không sở hữu bản nhập. |
 File hỏng, PDF không text, sai định dạng, thiếu dữ liệu xác nhận, không sở hữu bản nhập. |
 Lỗi parse được ghi failed; chưa tạo câu. Lỗi transaction confirm rollback DB. Kiểm tra draft dưới lock và đúng một đáp án đúng/câu; confirm lặp trả 422. |

**Truy vết:** ImportController; DocxExtractor/OmmlToLatexConverter/PdfExtractor/QuestionTextParser; ImportPage (`ExamReviewCard`, `ExamTextEditor`, `examTextParser.js`); ImportParsingTest/ImportConfirmTest; Hình 10.

### UC14. Tạo kỳ thi từ bản nhập

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Tạo kỳ thi từ bản nhập / UC14 |
| Use Case Description | Tạo ngay một đề fixed từ các câu vừa xác nhận. |
| Actor (Primary / Secondary) | Primary: Người xác nhận bản nhập: giáo viên hoặc admin.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Cao |
| Trigger | Tại UC13, người dùng chọn tùy chọn tạo kỳ thi. |
| Precondition(s) | Dữ liệu câu nhập hợp lệ theo validator hiện có; thông tin kỳ thi được gửi kèm. |
| Postcondition(s) | Success guarantee: Đề fixed published được tạo, gắn các câu vừa nhập và lớp tùy chọn.<br>Minimal guarantee: Validation không tạo kỳ thi; lỗi DB rollback nhóm tạo câu/đề. Quyền lớp vẫn thiếu kiểm tra (R07). |
| Basic Flow | 1. Nhập tên, môn, thời lượng, lịch và lớp tùy chọn. 2. Xác nhận bản nhập. 3. Tạo câu, kỳ thi, liên kết và điểm mỗi câu trong cùng transaction. 4. Trả exam. |
| Alternative Flow(s) | 3a. Không chọn tùy chọn: UC13 vẫn hoàn tất nhập ngân hàng mà không có exam. |
| Exception Flow(s) | 3e. Lịch không hợp lệ, thiếu thuộc tính kỳ thi, đối tượng liên kết không tồn tại, lỗi DB. |
 Lịch không hợp lệ, thiếu thuộc tính kỳ thi, đối tượng liên kết không tồn tại, lỗi DB. |
 Validation không tạo kỳ thi; lỗi DB rollback nhóm tạo câu/đề. Quyền lớp vẫn thiếu kiểm tra (R07). |

**Truy vết:** ImportController::confirm; ImportPage; Hình 02 và 10. Mặc định review_mode ở luồng này là full_review.

### UC15. Thiết lập và phát hành kỳ thi

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Thiết lập và phát hành kỳ thi / UC15 |
| Use Case Description | Xây dựng cấu hình đề, nguồn câu và chính sách tổ chức thi. |
| Actor (Primary / Secondary) | Primary: Giáo viên hoặc admin.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Cao |
| Trigger | Cần tạo kỳ thi mới hoặc chỉnh/phát hành kỳ thi hiện có. |
| Precondition(s) | Giáo viên sở hữu kỳ thi hoặc admin; dữ liệu môn, câu và ma trận tồn tại. |
| Postcondition(s) | Success guarantee: Đề được lưu nháp, cập nhật hoặc published/closed theo thao tác.<br>Minimal guarantee: Mỗi endpoint transaction bảo vệ phần ghi tương ứng; luồng tạo nháp rồi lưu câu là nhiều request, lỗi bước sau có thể để lại nháp. publish chưa chặn closed (R12). |
| Basic Flow | 1. Tạo nháp với lịch/thời lượng/chính sách. 2. Chọn fixed hoặc matrix. 3. Lưu câu/ma trận. 4. Xem thử. 5. Phát hành khi có đủ cấu hình. |
| Alternative Flow(s) | 3a. Nhân bản tạo nháp mới; đóng đề thu các lượt; đã có attempt chỉ cho sửa một số thông tin, không sửa danh sách câu/ma trận; preview không lưu lượt. |
| Exception Flow(s) | 3e. Thiếu câu, ma trận thiếu nguồn, lịch sai, không sở hữu, xóa đề có lượt bị chặn. |
 Thiếu câu, ma trận thiếu nguồn, lịch sai, không sở hữu, xóa đề có lượt bị chặn. |
 Mỗi endpoint transaction bảo vệ phần ghi tương ứng; luồng tạo nháp rồi lưu câu là nhiều request, lỗi bước sau có thể để lại nháp. publish chưa chặn closed (R12). |

**Truy vết:** ExamController; MatrixGeneratorService; ExamsPage/ExamCreateEditPage; MatrixExamTest; Hình 14,16.

### UC16. Giám sát và can thiệp lượt thi

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Giám sát và can thiệp lượt thi / UC16 |
| Use Case Description | Theo dõi bài đang làm và xử lý sự cố ca thi. |
| Actor (Primary / Secondary) | Primary: Giáo viên phụ trách kỳ thi hoặc admin.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Cao |
| Trigger | Mở báo cáo/giám sát hoặc cần hỗ trợ một lượt thi. |
| Precondition(s) | Có quyền kỳ thi; lượt thuộc đúng kỳ thi; cộng giờ/thu cưỡng chế đòi lượt in_progress. |
| Postcondition(s) | Success guarantee: Hiển thị snapshot hoặc cập nhật expires_at, chấm/nộp, xóa lượt lỗi.<br>Minimal guarantee: Lỗi kiểm tra không can thiệp; reset thành công là xóa thật và cascade answers/logs. Cần audit và chính sách gia hạn (R12,R14). |
| Basic Flow | 1. Nạp monitor. 2. Chọn học sinh. 3. Chọn cộng giờ hoặc thu bài. 4. Server kiểm tra quyền/trạng thái. 5. Làm mới dữ liệu. |
| Alternative Flow(s) | 3a. Thu với as_violated; reset xóa lượt và đánh lại số thứ tự còn lại. Chỉ đọc không làm thay đổi dữ liệu. |
| Exception Flow(s) | 3e. Không đúng kỳ thi/quyền, phút ngoài 1–60, lượt đã kết thúc. |
 Không đúng kỳ thi/quyền, phút ngoài 1–60, lượt đã kết thúc. |
 Lỗi kiểm tra không can thiệp; reset thành công là xóa thật và cascade answers/logs. Cần audit và chính sách gia hạn (R12,R14). |

**Truy vết:** ExamReportController; StatisticsService::getMonitorData; ExamReportPage; SystemRegressionTest một phần.

### UC17. Phân tích kết quả kỳ thi

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Phân tích kết quả kỳ thi / UC17 |
| Use Case Description | Cung cấp tổng quan, phân bố điểm và chỉ số câu hỏi. |
| Actor (Primary / Secondary) | Primary: Giáo viên phụ trách hoặc admin.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Trung bình |
| Trigger | Cần đánh giá kỳ thi, xuất điểm hoặc xem chất lượng câu. |
| Precondition(s) | Có quyền kỳ thi; chỉ số chi tiết cần các lượt hoàn tất. |
| Postcondition(s) | Success guarantee: Báo cáo hiển thị hoặc XLSX được tải; đồng bộ mức độ chỉ sửa câu trong phạm vi cho phép.<br>Minimal guarantee: Đọc/xuất không đổi DB; syncDifficulty có thể cập nhật từng câu, chưa là transaction chung. Mẫu số D và số chưa thi đã sửa R09; nhóm không có câu dùng p=0, cần lưu ý thiếu mẫu. |
| Basic Flow | 1. Mở báo cáo. 2. Server tổng hợp lượt/điểm. 3. Xem histogram, p/D và phương án nhiễu. 4. Xuất bảng điểm nếu cần. |
| Alternative Flow(s) | 3a. Đồng bộ mức độ từ p với ngưỡng mẫu; xem chi tiết từng lượt; thay mức độ thủ công. |
| Exception Flow(s) | 3e. Thiếu quyền; lỗi mạng; không đủ mẫu để đồng bộ thì bỏ qua câu. |
 Thiếu quyền; lỗi mạng; không đủ mẫu để đồng bộ thì bỏ qua câu. |
 Đọc/xuất không đổi DB; syncDifficulty có thể cập nhật từng câu, chưa là transaction chung. Mẫu số D và số chưa thi đã sửa R09; nhóm không có câu dùng p=0, cần lưu ý thiếu mẫu. |

**Truy vết:** StatisticsService; ExamReportController; ExamScoresExport; ExamReportPage; StatisticsTest.

### UC18. Quản lý sổ điểm lớp

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Quản lý sổ điểm lớp / UC18 |
| Use Case Description | Tổng hợp điểm một học sinh theo các kỳ thi đã giao cho lớp. |
| Actor (Primary / Secondary) | Primary: Giáo viên phụ trách lớp hoặc admin.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Trung bình |
| Trigger | Mở sổ điểm hoặc yêu cầu xuất Excel. |
| Precondition(s) | Có quyền lớp; thành viên được tính là approved. |
| Postcondition(s) | Success guarantee: Bảng học sinh × kỳ thi và số liệu trung bình được hiển thị/tải.<br>Minimal guarantee: Thao tác chỉ đọc không ghi lại điểm hoặc sửa lượt thi. |
| Basic Flow | 1. Lấy lớp và kỳ thi published/closed. 2. Lấy các lượt của thành viên. 3. Resolve highest/latest/average. 4. Chuẩn hóa trung bình về thang 10. 5. Hiển thị. |
| Alternative Flow(s) | 3a. Xuất XLSX; kỳ thi đã đóng chưa có điểm đóng góp 0 cho cumulative_average. Không có điểm và chưa đóng không tự tính 0 vào average. |
| Exception Flow(s) | 3e. Thiếu quyền hoặc lớp không tồn tại, lỗi tạo tệp. |
 Thiếu quyền hoặc lớp không tồn tại, lỗi tạo tệp. |
 Thao tác chỉ đọc không ghi lại điểm hoặc sửa lượt thi. |

**Truy vết:** GradebookService; Teacher/ClassroomController; ClassroomGradebookExport; ClassroomsPage.

### UC19. Xử lý phản hồi câu hỏi

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Xử lý phản hồi câu hỏi / UC19 |
| Use Case Description | Trao đổi và xử lý báo lỗi do học sinh gửi. |
| Actor (Primary / Secondary) | Primary: Giáo viên là tác giả câu hoặc phụ trách kỳ thi; admin.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Trung bình |
| Trigger | Có phản hồi pending hoặc cần cập nhật phản hồi cũ. |
| Precondition(s) | Feedback tồn tại; actor có một trong các quyền liên quan. |
| Postcondition(s) | Success guarantee: teacher_reply, status và replied_by được cập nhật.<br>Minimal guarantee: Không cập nhật khi validation/quyền không đạt. Không tự sửa câu hỏi hay chấm lại kết quả. |
| Basic Flow | 1. Xem/lọc phản hồi. 2. Đọc nội dung. 3. Nhập trả lời. 4. Chọn pending/resolved/dismissed. 5. Server lưu. |
| Alternative Flow(s) | 3a. Không nhập lời trả lời mới có thể giữ nội dung cũ; học sinh đọc các phản hồi gần đây ở dashboard. |
| Exception Flow(s) | 3e. Thiếu quyền, trạng thái không hợp lệ, lời trả lời quá dài. |
 Thiếu quyền, trạng thái không hợp lệ, lời trả lời quá dài. |
 Không cập nhật khi validation/quyền không đạt. Không tự sửa câu hỏi hay chấm lại kết quả. |

**Truy vết:** QuestionController::feedbacks/replyFeedback; TeacherDashboardPage/QuestionBankPage.

### UC20. Tham gia lớp học

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Tham gia lớp học / UC20 |
| Use Case Description | Gửi yêu cầu hoặc trở thành thành viên thông qua mã lớp. |
| Actor (Primary / Secondary) | Primary: Học sinh.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Trung bình |
| Trigger | Học sinh nhập mã lớp nhận được từ giáo viên. |
| Precondition(s) | Đăng nhập student; lớp active và mã tồn tại. |
| Postcondition(s) | Success guarantee: Tạo ClassroomMember pending hoặc approved; không tạo trùng khi đã tham gia.<br>Minimal guarantee: Không có membership mới khi mã sai hoặc bị chặn. |
| Basic Flow | 1. Nhập mã. 2. Chuẩn hóa mã. 3. Tìm lớp đang active. 4. Kiểm tra membership. 5. Tạo theo require_approval. |
| Alternative Flow(s) | 2a. Đã approved trả trạng thái hiện có; đã pending thông báo chờ; đã blocked từ chối. |
| Exception Flow(s) | 2e. Mã không có/lớp đóng: 404; blocked: 403. |
 Mã không có/lớp đóng: 404; blocked: 403. |
 Không có membership mới khi mã sai hoặc bị chặn. |

**Truy vết:** Student/ClassroomController::join; StudentClassroomsPage; AuthRbacTest.

### UC21. Tra cứu kỳ thi

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Tra cứu kỳ thi / UC21 |
| Use Case Description | Tìm kỳ thi được giao hoặc tìm theo mã và xem thông tin lượt đã làm. |
| Actor (Primary / Secondary) | Primary: Học sinh.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Trung bình |
| Trigger | Mở danh sách bài thi hoặc nhập exam_code. |
| Precondition(s) | Student; với đề có lớp phải là thành viên approved ít nhất một lớp được giao. |
| Postcondition(s) | Success guarantee: Hiển thị thông tin kỳ thi và tóm tắt lượt theo review_mode.<br>Minimal guarantee: Không tạo lượt thi hay thay đổi dữ liệu. Kỳ thi closed chưa xuất hiện đầy đủ ở danh sách (R12). |
| Basic Flow | 1. Lấy lớp approved. 2. Tải đề published. 3. Gắn lịch sử của chính học sinh. 4. Hiển thị lịch, điểm được phép và khả năng bắt đầu. |
| Alternative Flow(s) | 3a. Tìm theo mã; đề không gắn lớp không yêu cầu membership. no_review ẩn điểm/số đúng trong tóm tắt. |
| Exception Flow(s) | 3e. Mã không tồn tại/chưa published, không thuộc lớp, lỗi truy vấn. |
 Mã không tồn tại/chưa published, không thuộc lớp, lỗi truy vấn. |
 Không tạo lượt thi hay thay đổi dữ liệu. Kỳ thi closed chưa xuất hiện đầy đủ ở danh sách (R12). |

**Truy vết:** Student/ClassroomController; StudentExamsPage; SystemRegressionTest no_review.

### UC22. Thực hiện bài thi

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Thực hiện bài thi / UC22 |
| Use Case Description | Hoàn thành một lượt trắc nghiệm có thời gian và đề cá nhân hóa. |
| Actor (Primary / Secondary) | Primary: Học sinh.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Cao |
| Trigger | Chọn bắt đầu/tiếp tục một kỳ thi. |
| Precondition(s) | Published, trong cửa sổ mở, đủ quyền lớp nếu có; mật khẩu và số lượt hợp lệ khi tạo lượt mới. |
| Postcondition(s) | Success guarantee: Lượt được tạo/khôi phục, đáp án lưu; khi nộp có trạng thái hoàn tất và điểm.<br>Minimal guarantee: Tạo lượt lỗi rollback transaction; sync không hợp lệ không ghi lựa chọn đó; bản máy có thể còn khi mạng lỗi. R01–R04 đã có test hồi quy; tranh chấp start đồng thời R05 còn cần xử lý. |
| Basic Flow | 1. Kiểm tra quyền/lịch. 2. Khôi phục hoặc tạo lượt. 3. Nhận đề đã đảo. 4. Chọn/gắn cờ và sync. 5. Nộp. 6. Server chấm và trả kết quả theo chính sách. |
| Alternative Flow(s) | 3a. F5 resume; mất mạng giữ bản máy và thử lại; scheduler thu quá hạn; quá ngưỡng cảnh báo thu violated; giáo viên cộng giờ/thu bài. |
| Exception Flow(s) | 3e. Mật khẩu sai, hết lượt, thiếu câu matrix, sai membership, đồng bộ quá hạn hoặc lựa chọn không thuộc câu. |
 Mật khẩu sai, hết lượt, thiếu câu matrix, sai membership, đồng bộ quá hạn hoặc lựa chọn không thuộc câu. |
 Tạo lượt lỗi rollback transaction; sync không hợp lệ không ghi lựa chọn đó; bản máy có thể còn khi mạng lỗi. R01–R04 đã có test hồi quy; tranh chấp start đồng thời R05 còn cần xử lý. |

**Truy vết:** AttemptService; AttemptController; GradingService; ExamRoomPage; AttemptFlowTest; Hình 11–15; BusinessRulesRegressionTest (R01–R04).

### UC23. Xem kết quả được phép

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Xem kết quả được phép / UC23 |
| Use Case Description | Cho học sinh đọc thông tin của lượt thi theo chính sách review. |
| Actor (Primary / Secondary) | Primary: Học sinh sở hữu lượt.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Cao |
| Trigger | Nộp bài xong hoặc mở kết quả từ lịch sử. |
| Precondition(s) | Owner hợp lệ; lượt đã kết thúc, hoặc đã hết hạn/đóng kỳ thi để hệ thống thu bài trước khi trả kết quả. |
| Postcondition(s) | Success guarantee: Trả metadata, điểm và/hoặc chi tiết đúng chính sách khi đủ điều kiện.<br>Minimal guarantee: Lượt đang làm hợp lệ không đổi và không lộ dữ liệu kết quả; lượt hết hạn được auto_submitted trước khi review. |
| Basic Flow | 1. Yêu cầu kết quả. 2. Kiểm tra owner và trạng thái; thu bài nếu hết hạn/đóng kỳ thi. 3. Xét review_mode và isClosed. 4. Hiển thị các phần được trả về. |
| Alternative Flow(s) | 3a. no_review ẩn điểm; score_only không có chi tiết; after_closed vẫn hiện điểm nhưng đợi đóng/quá end_time mới có chi tiết. |
| Exception Flow(s) | 3e. Không sở hữu: 403; không tồn tại: 404; đang làm và chưa hết hạn: 422, không trả điểm/đáp án. |
 Không sở hữu: 403; không tồn tại: 404; đang làm và chưa hết hạn: 422, không trả điểm/đáp án. |
 Lượt đang làm hợp lệ không đổi và không lộ dữ liệu kết quả; lượt hết hạn được auto_submitted trước khi review. |

**Truy vết:** GradingService::formatReviewResult; AttemptController::result; ExamResultPage; BusinessRulesRegressionTest (R01).

### UC24. Gửi phản hồi câu hỏi

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Gửi phản hồi câu hỏi / UC24 |
| Use Case Description | Báo nội dung/đáp án có vấn đề để người phụ trách xử lý. |
| Actor (Primary / Secondary) | Primary: Học sinh sở hữu lượt thi.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Trung bình |
| Trigger | Phát hiện vấn đề khi xem chi tiết kết quả và chọn “Báo lỗi câu này”. API còn chấp nhận gửi trong lúc làm bài nhưng chưa có thao tác UI trong phòng thi. |
| Precondition(s) | Question phải thực sự nằm trong attempt của học sinh; nội dung báo lỗi hợp lệ. Trên UI hiện có, chính sách review phải cho xem chi tiết để nút theo từng câu xuất hiện. |
| Postcondition(s) | Success guarantee: QuestionFeedback pending được tạo và gắn student/question/attempt/exam.<br>Minimal guarantee: Không có feedback mới nếu kiểm tra không đạt. |
| Basic Flow | 1. Chọn câu. 2. Nhập nội dung. 3. Server kiểm tra owner và câu thuộc lượt. 4. Lưu phản hồi. 5. Thông báo thành công. |
| Alternative Flow(s) | 3a. Theo dõi lời trả lời trên dashboard; giáo viên xử lý qua UC19. |
| Exception Flow(s) | 3e. Question ngoài lượt: 422; thiếu quyền, nội dung trống/quá 1.000 ký tự. |
 Question ngoài lượt: 422; thiếu quyền, nội dung trống/quá 1.000 ký tự. |
 Không có feedback mới nếu kiểm tra không đạt. |

**Truy vết:** AttemptController::reportQuestion; ExamResultPage; StudentDashboardPage; SystemRegressionTest. ExamRoomPage chưa có thao tác gửi phản hồi.

### UC25. Ôn tập câu trả lời sai

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Ôn tập câu trả lời sai / UC25 |
| Use Case Description | Tập hợp câu làm sai để học sinh xem lại và củng cố. |
| Actor (Primary / Secondary) | Primary: Học sinh.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Trung bình |
| Trigger | Mở tab sổ tay câu sai. |
| Precondition(s) | Có lượt hoàn tất của chính học sinh, với full_review hoặc after_closed đã đóng/quá giờ. |
| Postcondition(s) | Success guarantee: Hiển thị câu sai, tần suất, lựa chọn gần nhất và đáp án/lời giải.<br>Minimal guarantee: Đây là truy vấn tổng hợp; không tạo bảng sổ tay hoặc sửa điểm. |
| Basic Flow | 1. Lấy lượt đã hoàn tất. 2. Lọc quyền review. 3. Lấy câu sai. 4. Gom theo question_id. 5. Hiển thị. |
| Alternative Flow(s) | 3a. Không có dữ liệu phù hợp trả mảng rỗng. Tham số subject_id lọc chính xác theo category.subject_id. |
| Exception Flow(s) | 3e. Lỗi quyền/mạng/truy vấn; nội dung câu hiện hành vẫn có thể khác lúc thi do chưa có snapshot, dù ID phương án được giữ. |
 Lỗi quyền/mạng/truy vấn; nội dung câu hiện hành vẫn có thể khác lúc thi do chưa có snapshot, dù ID phương án được giữ. |
 Đây là truy vấn tổng hợp; không tạo bảng sổ tay hoặc sửa điểm. |

**Truy vết:** PracticeController::mistakes; StudentPracticePage; SystemRegressionTest.

### UC26. Tự luyện bằng bộ đề cá nhân

| Thành phần | Đặc tả |
| --- | --- |
| Use Case Name / Use Case ID | Tự luyện bằng bộ đề cá nhân / UC26 |
| Use Case Description | Cho học sinh tự nhập bộ câu hỏi và luyện tập riêng. |
| Actor (Primary / Secondary) | Primary: Học sinh.<br>Secondary: Không có tác nhân hỗ trợ độc lập. |
| Priority | Trung bình |
| Trigger | Chọn nhập file, lưu bộ đề hoặc bắt đầu luyện bộ đã có. |
| Precondition(s) | Đăng nhập; chỉ dùng deck của mình; parse-file cần student_practice_enabled và file hợp lệ. |
| Postcondition(s) | Success guarantee: Deck được lưu/xóa hoặc số lượt, best_score và last_score được cập nhật sau chấm.<br>Minimal guarantee: Parse lỗi không tạo deck; validation lỗi không lưu. API deck trả đáp án cho chủ bộ đề và không có lịch sử từng lượt luyện độc lập. |
| Basic Flow | 1. Upload và kiểm tra câu. 2. Đặt tên và lưu deck. 3. Mở bộ đề có thể đảo. 4. Trả lời theo question_idx/label. 5. Nộp và xem kết quả thang 10. |
| Alternative Flow(s) | 3a. Xem/xóa deck; lỗi parse xóa file tạm; bộ đã lưu vẫn dùng được khi chỉ tắt chức năng nhập file. |
| Exception Flow(s) | 3e. Deck của người khác không tìm thấy theo scope, file lỗi/quá giới hạn, dữ liệu thiếu hoặc câu không có đúng một đáp án đúng. |
 Deck của người khác không tìm thấy theo scope, file lỗi/quá giới hạn, dữ liệu thiếu hoặc câu không có đúng một đáp án đúng. |
 Parse lỗi không tạo deck; validation lỗi không lưu. API deck trả đáp án cho chủ bộ đề và không có lịch sử từng lượt luyện độc lập. |

**Truy vết:** PracticeController; StudentPracticePage; ImportParsingTest; SystemRegressionTest shuffle.


## 4. Mô hình UML và đối chiếu quy tắc

### 4.1. Quy ước mô hình hóa

Use Case mô tả mục tiêu sử dụng; các thao tác thêm/sửa/xóa được gom dưới “Quản lý...” theo trang 51. Trình tự thao tác nằm trong đặc tả, sequence hoặc activity, không nối các Use Case bằng một chuỗi `include`. Đăng nhập là tiền điều kiện cho các chức năng có bảo vệ, không được lặp dưới dạng `include` ở mọi mục tiêu.

Quan hệ `extend` duy nhất trong bộ Use Case dùng cho UC14 → UC13: chỉ khi người xác nhận bản nhập chọn tạo kỳ thi, tại extension point “Xác nhận bản nhập”. Không bắt buộc phải có `include` để một sơ đồ hợp lệ; trong phạm vi mô hình này chưa cần một mục tiêu dùng chung bắt buộc đủ độc lập để tách ra. Các ví dụ include/extend trong PDF là hướng dẫn ký hiệu, không phải yêu cầu phải xuất hiện đủ mọi loại quan hệ.

Class diagram là mô hình rút gọn các lớp thực thi và dữ liệu domain, có thuộc tính/kiểu, các operation tiêu biểu, association và multiplicity. Thuộc tính thực thể ký hiệu `-` theo mô hình đóng gói UML; Eloquent vẫn truy cập qua thuộc tính động trong mã PHP. Các operation có kiểu tham số và kiểu trả về theo hợp đồng dữ liệu của mã nguồn. Lớp tham chiếu dùng dạng coarse-grained (`hide ... members`); các enum ExamType, ReviewMode, AttemptStatus, ViolationType và Difficulty có hộp riêng ở Hình 06.

Không biến ba vai trò thành ba lớp kế thừa `User`, vì code dùng enum role. Không vẽ `ExamAttempt` thành association class duy nhất của cặp User–Exam: cùng một học sinh có nhiều lượt cho một kỳ thi. `ClassroomMember`, `ExamClassroom`, `ExamQuestion` là các lớp trung gian có identity riêng và ràng buộc unique theo cặp; đây là góc nhìn triển khai, khác ký hiệu association class ở trang 93–94. Composition chỉ dùng cho bộ phận có chủ sở hữu đơn nhất và phụ thuộc vòng đời phù hợp; không suy ra mọi FK là composition.

Ở sequence, lifeline có dạng `vaiTrò : Lớp`, thời gian từ trên xuống, thông điệp trả về nét đứt, `alt/opt/loop` có guard được render trong ngoặc vuông; không dùng các break độc lập để biểu diễn nhánh từ chối. Lời gọi HTTP được mô hình theo một chu trình request–response; không khẳng định JavaScript chặn toàn bộ UI. Các khung transaction mô tả phần code có transaction thật; dùng nhãn `critical [Transaction]` cho vùng giao dịch được bảo vệ tương ứng, không khẳng định bảo vệ mọi luồng đồng thời ngoài vùng này. Thanh activate/deactivate biểu diễn thời gian thực thi của các lifeline.

Activity và state machine bổ sung để mô tả rút ma trận và vòng đời. PDF giới thiệu chúng ở trang 10, 19 nhưng không đi sâu như Use Case, Class/Object và Sequence. ERD dùng Crow's Foot cho thiết kế quan hệ, được ghi rõ **không phải một loại UML thay thế Class diagram**.

### 4.2. Bảng đối chiếu với UML.pdf

| Quy tắc / nội dung bài giảng | Trang PDF | Cách áp dụng trong báo cáo | Bằng chứng |
| --- | --- | --- | --- |
| Mô hình có mục đích, rút gọn và phản ánh thực tế | 4–6 | Tách nghiệp vụ, lớp triển khai, dữ liệu SQL; ghi rõ hiện trạng/đề xuất | Mục 1, 4, 7 |
| Khung có loại và tên biểu đồ | 16–17 | Các hình UML dùng mainframe có nhãn loại và tên | Hình 01–17 |
| Actor biểu diễn role, bên ngoài system boundary | 26–28, 49 | Người dùng/giáo viên/admin/học sinh ngoài rectangle | Hình 01–03 |
| Include là hành vi bắt buộc được dùng lại | 30, 47–48 | Không ép dùng include; không dùng thay luồng thao tác | Mục 4.1 |
| Extend có điều kiện và extension point | 31–32, 46 | UC14 hướng về UC13, nối actor M với UC14, điều kiện chọn tạo kỳ thi | Hình 02 và UC13–14 |
| Generalization và vai trò trừu tượng | 33–35, 50 | Gom tác nhân chung, mũi tên tam giác hướng về vai trò tổng quát | Hình 01–02 |
| Đặc tả Use Case có đủ thành phần | 43–45 | 26 đặc tả đủ 10 nhóm, có ID/Priority, Primary/Secondary và mã nhánh | Mục 3 |
| Không mô hình tuần tự bằng Use Case | 48, 52 | Thao tác chọn/lưu/nộp nằm trong UC22; trình tự dùng sequence | Hình 03, 11–13 |
| Gom CRUD, giữ mức trừu tượng và phạm vi liên quan | 51, 61–62 | Nhóm quản lý lớp/câu hỏi/kỳ thi; bỏ tác nhân không có tích hợp | Mục 2, Hình 01–03 |
| Object là snapshot instance, không chứa operations | 65–67, 89 | Định danh giả, giá trị hiện tại, liên kết instance | Hình 08 |
| Class có tên, thuộc tính, operations; kiểu và visibility | 68–79 | Các lớp domain và service có ngăn/kiểu/phương thức tiêu biểu | Hình 04–07 |
| Association có role, multiplicity; navigation phải có nghĩa | 82–91 | Ghi 1, 0..1, 0..*; các cạnh domain không ép hướng chưa cần xác định | Hình 04–06 |
| Phân biệt association class với lớp trung gian | 93–94 | Lớp có ID; ghi unique khi migration có, lượt thi được lặp | Hình 04, 06, mục 5 |
| Composition chỉ cho quan hệ phụ thuộc phù hợp | 99–103 | Option thuộc Question; Answer/CheatLog thuộc Attempt | Hình 05–06 |
| Enumeration xác định tập giá trị | 73, 123–125 | Role, Difficulty trong hình; các enum còn lại trong bảng miền | Hình 04–05, mục 5.3 |
| Lifeline ở cấp instance, thứ tự theo thời gian | 147–154 | Các vai trò UI/controller/service/DB và thông điệp trả về | Hình 09–13 |
| Conditions, loops, alternatives và exception | 162–170 | Các nhánh dữ liệu sai, thiếu quyền, đã có lượt, định dạng file | Hình 09–13 |
| Không khẳng định atomicity khi chưa có cơ chế tương ứng | 174–179 | Ghi rõ transaction và thiếu khóa start; không vẽ parallel tùy tiện | Hình 11–13, R05 |

Đây là bảng tự đối chiếu kỹ thuật với tài liệu được cung cấp, không phải chứng nhận chấm điểm của giảng viên hay tuyên bố tuân thủ mọi quy định ngoài PDF. PDF không đặt ra mẫu bìa, số trang hay quy chuẩn trình bày báo cáo của cơ sở đào tạo.

### 4.3. Bộ sơ đồ UML

#### Hình 01. Use Case dùng chung và quản trị

Người dùng là vai trò trừu tượng. Các dashboard thay đổi dữ liệu theo role; không nối đăng nhập vào mọi Use Case bằng include.

![Hình 01. Use Case dùng chung và quản trị](docs/bao_cao_ra_soat_2026_11_06/uml/01_uc_chung_quan_tri.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/01_uc_chung_quan_tri.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/01_uc_chung_quan_tri.svg)

#### Hình 02. Use Case giảng dạy và mở rộng tạo kỳ thi từ bản nhập

UC14 mở rộng UC13 tại thời điểm xác nhận. Admin và teacher cùng thực hiện vai trò quản lý giảng dạy, với phạm vi dữ liệu theo các kiểm tra server.

![Hình 02. Use Case giảng dạy và mở rộng tạo kỳ thi từ bản nhập](docs/bao_cao_ra_soat_2026_11_06/uml/02_uc_giang_day.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/02_uc_giang_day.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/02_uc_giang_day.svg)

#### Hình 03. Use Case học sinh

UC22 gom các bước làm bài. Scheduler và parser không nằm ngoài biên như actor nghiệp vụ.

![Hình 03. Use Case học sinh](docs/bao_cao_ra_soat_2026_11_06/uml/03_uc_hoc_sinh.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/03_uc_hoc_sinh.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/03_uc_hoc_sinh.svg)

#### Hình 04. Lớp tài khoản, môn học, lớp học và cấu hình

Vai trò được biểu diễn bằng enum; ClassroomMember là lớp nối có unique theo cặp. SystemSetting độc lập với các FK nghiệp vụ.

![Hình 04. Lớp tài khoản, môn học, lớp học và cấu hình](docs/bao_cao_ra_soat_2026_11_06/uml/04_cd_tai_khoan_lop.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/04_cd_tai_khoan_lop.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/04_cd_tai_khoan_lop.svg)

#### Hình 05. Lớp ngân hàng câu hỏi, nhập tài liệu và tự luyện

DocumentImport có thể bị xóa mà câu vẫn tồn tại. Các câu tự luyện lưu trong JSON của deck, không có liên kết Question.

![Hình 05. Lớp ngân hàng câu hỏi, nhập tài liệu và tự luyện](docs/bao_cao_ra_soat_2026_11_06/uml/05_cd_ngan_hang.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/05_cd_ngan_hang.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/05_cd_ngan_hang.svg)

#### Hình 06. Lớp kỳ thi, lượt thi và câu trả lời

Một cặp học sinh–kỳ thi có thể có nhiều lượt. Lựa chọn option là tùy chọn; answer và cheat log phụ thuộc lượt thi. Các liên kết đến Subject/DocumentImport/Feedback xem đầy đủ trong ERD.

![Hình 06. Lớp kỳ thi, lượt thi và câu trả lời](docs/bao_cao_ra_soat_2026_11_06/uml/06_cd_ky_thi.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/06_cd_ky_thi.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/06_cd_ky_thi.svg)

#### Hình 07. Các lớp dịch vụ và phụ thuộc xử lý

Các tên operation lấy từ code. Controller điều phối extractor và parser; không tự tạo lớp/interface không tồn tại.

![Hình 07. Các lớp dịch vụ và phụ thuộc xử lý](docs/bao_cao_ra_soat_2026_11_06/uml/07_cd_dich_vu.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/07_cd_dich_vu.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/07_cd_dich_vu.svg)

#### Hình 08. Đối tượng: một lượt thi đang làm với phương án đã đảo

Ví dụ giả lập cho thấy nhãn A hiển thị không nhất thiết là option có label A gốc. Các object chỉ chứa giá trị, không chứa operation.

![Hình 08. Đối tượng: một lượt thi đang làm với phương án đã đảo](docs/bao_cao_ra_soat_2026_11_06/uml/08_od_luot_thi.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/08_od_luot_thi.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/08_od_luot_thi.svg)

#### Hình 09. Tuần tự đăng nhập

Nhánh sai thông tin và tài khoản bị khóa khác nhau; bearer token chỉ được cấp sau khi kiểm tra hợp lệ.

![Hình 09. Tuần tự đăng nhập](docs/bao_cao_ra_soat_2026_11_06/uml/09_sd_dang_nhap.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/09_sd_dang_nhap.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/09_sd_dang_nhap.svg)

#### Hình 10. Tuần tự nhập tài liệu và xác nhận

Bản nháp được lưu trước confirm. Nhánh create_exam là tùy chọn; transaction khóa import, kiểm tra draft và đúng một đáp án đúng trước khi tạo câu/kỳ thi.

![Hình 10. Tuần tự nhập tài liệu và xác nhận](docs/bao_cao_ra_soat_2026_11_06/uml/10_sd_nhap_tai_lieu.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/10_sd_nhap_tai_lieu.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/10_sd_nhap_tai_lieu.svg)

#### Hình 11. Tuần tự bắt đầu hoặc tiếp tục lượt thi

Resume trả đúng lượt cũ; tạo lượt mới chọn fixed/matrix và lưu thứ tự. Kiểm tra max_attempts ngoài transaction là điểm review R05.

![Hình 11. Tuần tự bắt đầu hoặc tiếp tục lượt thi](docs/bao_cao_ra_soat_2026_11_06/uml/11_sd_bat_dau_luot_thi.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/11_sd_bat_dau_luot_thi.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/11_sd_bat_dau_luot_thi.svg)

#### Hình 12. Tuần tự lưu đáp án và nộp bài

Mô tả luồng sau khắc phục: submit khóa exam/attempt, kiểm tra hạn cộng grace; quá hạn chỉ chấm đáp án đã lưu. Chấm điểm kiểm tra options_order và JOIN theo cả option.id lẫn question_id.

![Hình 12. Tuần tự lưu đáp án và nộp bài](docs/bao_cao_ra_soat_2026_11_06/uml/12_sd_luu_nop_bai.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/12_sd_luu_nop_bai.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/12_sd_luu_nop_bai.svg)

#### Hình 13. Tuần tự thu bài quá hạn bằng scheduler

Quét theo lịch là trigger thời gian nội bộ. Chỉ lượt còn in_progress sau khi khóa mới được cập nhật kết quả.

![Hình 13. Tuần tự thu bài quá hạn bằng scheduler](docs/bao_cao_ra_soat_2026_11_06/uml/13_sd_thu_bai_tu_dong.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/13_sd_thu_bai_tu_dong.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/13_sd_thu_bai_tu_dong.svg)

#### Hình 14. Hoạt động rút câu theo ma trận

Ưu tiên nhánh hẹp, loại ID đã lấy và phục hồi thứ tự dòng gốc. Thiếu câu gây lỗi thay vì âm thầm rút thiếu.

![Hình 14. Hoạt động rút câu theo ma trận](docs/bao_cao_ra_soat_2026_11_06/uml/14_ad_rut_ma_tran.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/14_ad_rut_ma_tran.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/14_ad_rut_ma_tran.svg)

#### Hình 15. Trạng thái lượt thi theo triển khai

submitted, auto_submitted và violated là các trạng thái được lưu và vẫn tra cứu được. Xóa lượt không tạo trạng thái reset.

![Hình 15. Trạng thái lượt thi theo triển khai](docs/bao_cao_ra_soat_2026_11_06/uml/15_sm_luot_thi.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/15_sm_luot_thi.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/15_sm_luot_thi.svg)

#### Hình 16. Trạng thái kỳ thi theo triển khai

Có đường khởi tạo published từ import và mở lại closed qua publish ở code hiện hành; thời gian đóng là điều kiện dẫn xuất.

![Hình 16. Trạng thái kỳ thi theo triển khai](docs/bao_cao_ra_soat_2026_11_06/uml/16_sm_ky_thi.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/16_sm_ky_thi.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/16_sm_ky_thi.svg)

#### Hình 17. Triển khai trong môi trường phát triển

Chỉ biểu diễn cấu hình local xác định từ Vite và hướng dẫn chạy; cấu hình production nằm trong phần đề xuất.

![Hình 17. Triển khai trong môi trường phát triển](docs/bao_cao_ra_soat_2026_11_06/uml/17_deployment.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/17_deployment.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/17_deployment.svg)


### 4.4. Lưu ý về sơ đồ trạng thái

Sơ đồ Exam và ExamAttempt phản ánh mã hiện hành, bao gồm các chuyển trạng thái còn rộng. Đề import có thể khởi tạo trực tiếp ở `published`; `publish()` chưa cấm mở lại `closed`. Đến `end_time` không tự cập nhật cột `status`; `Exam::isClosed()` có thể trả true vì thời gian đã qua. Các trạng thái hoàn tất của lượt thi vẫn lưu để xem kết quả, nên không dùng ký hiệu kết thúc để diễn đạt xóa bản ghi.

Không có trạng thái `paused`, `cancelled`, `graded`, `reset` trong enum lượt thi. Thu bài cưỡng chế bình thường lưu `submitted`, thu do vi phạm lưu `violated`, đóng kỳ thi hoặc scheduler lưu `auto_submitted`. Đồng hồ frontend gọi cùng API `/submit` nên không bảo đảm mọi trường hợp hết giờ đều được gắn `auto_submitted`.

## 5. Thiết kế cơ sở dữ liệu

### 5.1. Phân loại và số lượng bảng

Có **26 bảng được khai báo bằng `Schema::create`** trong 19 migration: 18 bảng nghiệp vụ và 8 bảng hạ tầng. Nếu tính bảng `migrations` do Laravel tạo để theo dõi lịch sử migration, cấu trúc triển khai thường có **27 bảng**. Không cộng `migrations` vào 26 bảng khai báo; không xem 18 là tổng số bảng vật lý của toàn hệ thống.

| STT | Bảng nghiệp vụ | Ý nghĩa | Model |
| --- | --- | --- | --- |
| 1 | users | Tài khoản và vai trò | User |
| 2 | subjects | Môn học | Subject |
| 3 | classrooms | Lớp do giáo viên phụ trách | Classroom |
| 4 | classroom_members | Học sinh tham gia lớp và trạng thái | ClassroomMember |
| 5 | question_categories | Cây chương/bài theo môn | QuestionCategory |
| 6 | document_imports | Tệp nguồn và bản nháp nhập câu hỏi | DocumentImport |
| 7 | questions | Nội dung, mức độ và phạm vi chia sẻ câu hỏi | Question |
| 8 | question_options | Các phương án và cờ đáp án đúng | QuestionOption |
| 9 | exams | Cấu hình kỳ thi, lịch, chính sách review/lấy điểm | Exam |
| 10 | exam_classrooms | Giao một kỳ thi cho nhiều lớp | ExamClassroom |
| 11 | exam_questions | Câu hỏi, điểm và thứ tự của đề fixed | ExamQuestion |
| 12 | exam_matrices | Quy tắc rút câu của đề matrix | ExamMatrix |
| 13 | exam_attempts | Từng lượt thi của học sinh | ExamAttempt |
| 14 | attempt_answers | Đề cá nhân hóa, lựa chọn, cờ và điểm từng câu | AttemptAnswer |
| 15 | cheat_logs | Sự kiện vi phạm do client gửi | CheatLog |
| 16 | question_feedbacks | Báo lỗi và phản hồi của giáo viên | QuestionFeedback |
| 17 | student_practice_decks | Bộ câu hỏi tự luyện và thống kê gộp | StudentPracticeDeck |
| 18 | system_settings | Tham số cấu hình dạng key/value | SystemSetting |

Tám bảng hạ tầng là `personal_access_tokens`, `password_reset_tokens`, `sessions`, `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`. Sự tồn tại của queue/cache/session tables không chứng minh các nghiệp vụ hiện dùng queue hay session database trong cấu hình vận hành cụ thể.

### 5.2. Quan hệ, khóa và giới hạn toàn vẹn

| Quan hệ | Bản số và khóa | Chính sách đáng chú ý |
| --- | --- | --- |
| User–Classroom | 1 giáo viên → 0..* lớp qua teacher_id | DB không CHECK role của user; API chịu trách nhiệm |
| User–ClassroomMember–Classroom | Hai FK bắt buộc, unique(classroom_id, student_id) | Cặp thành viên không bị lặp; status độc lập user.status |
| Subject–QuestionCategory | 1 → 0..* | Category còn có parent_id tùy chọn trỏ chính bảng |
| Category–Question | 1 → 0..* | Xóa danh mục có cascade ở DB nhưng API chặn nếu còn câu |
| Question–QuestionOption | 1 → 0..* ở DB | Số phương án/đúng một đáp án là ràng buộc ứng dụng |
| DocumentImport–Question/Exam | Import có thể null ở phía câu/đề | Xóa import SET NULL, không tự xóa câu/đề |
| Exam–Classroom | N:N qua exam_classrooms, unique cặp | Không có CHECK cùng môn hay cùng giáo viên ở DB |
| Exam–Question | N:N qua exam_questions, unique cặp | FK đến Question RESTRICT khi xóa |
| Exam–ExamMatrix | 1 → 0..* | Câu matrix được rút riêng từng lượt, không thêm vào exam_questions |
| Exam/User–ExamAttempt | Hai FK bắt buộc, nhiều lượt cho cùng cặp | Có index exam_id/student_id nhưng không unique số lượt |
| ExamAttempt–AttemptAnswer | 1 → 0..*, unique(attempt_id, question_id) | options_order JSON không có FK cho từng phần tử |
| AttemptAnswer–QuestionOption | Mỗi câu trả lời có 0..1 phương án đã chọn | SET NULL khi option bị xóa; chưa có FK ghép kiểm tra cùng question |
| ExamAttempt–CheatLog | 1 → 0..* | Cascade theo lượt thi |
| QuestionFeedback | question/student bắt buộc; attempt/exam/replied_by tùy chọn | SET NULL với các tham chiếu tùy chọn bị xóa |
| User–StudentPracticeDeck | 1 → 0..* | Câu hỏi bên trong JSON, không có bảng practice_attempts |
| SystemSetting | key VARCHAR(100) làm PK | Không có id tự tăng và không có FK |

Các unique đơn gồm email, student_code, subject.code, classroom.class_code, exam.exam_code, token và failed_jobs.uuid. `student_code` nullable; nhiều tài khoản không có mã vẫn hợp lệ. `question_options.label` là CHAR(1), trong khi một số validation chấp nhận chuỗi dài hơn; cần thống nhất trước khi nhập dữ liệu ngoài giao diện chuẩn.

`attempt_answers` chỉ có `updated_at`, không có `created_at`; model tắt timestamps tự động và cập nhật thời điểm thủ công. `document_imports.draft_data` và `student_practice_decks.questions_json` là **LONGTEXT chứa JSON**, được Eloquent cast thành array; không phải cột SQL JSON. `questions.tags` và `attempt_answers.options_order` mới là kiểu SQL JSON.

Quan hệ phản thân không tự loại trừ chu kỳ. Chưa có CHECK/trigger bảo đảm cây danh mục không vòng, question/category cùng môn kỳ thi hay selected_option thuộc question. ERD mô tả các FK thật; các ràng buộc mong muốn được ghi riêng ở mục 7.

### 5.3. Miền giá trị và chính sách xem lại

| Trường / enum | Giá trị |
| --- | --- |
| Role | admin, teacher, student |
| users.status | active, locked |
| classroom_members.status | pending, approved, blocked |
| Difficulty | remember, understand, apply, high_apply |
| questions.visibility | private, pending_public, public; SQL là VARCHAR |
| document_imports.status | draft, completed, failed |
| ExamType | fixed, matrix |
| exams.status | draft, published, closed |
| exams.grading_method | highest, latest, average; SQL là VARCHAR |
| ReviewMode | no_review, score_only, full_review, after_closed |
| AttemptStatus | in_progress, submitted, auto_submitted, violated |
| ViolationType | tab_switch, window_blur, exit_fullscreen, copy_paste |
| question_feedbacks.status | pending, resolved, dismissed; SQL là VARCHAR |

| review_mode | Điểm theo formatter hiện tại | Chi tiết đáp án/lời giải theo formatter | Điều kiện an toàn cần bổ sung |
| --- | --- | --- | --- |
| no_review | Ẩn | Ẩn | Luôn kiểm tra owner |
| score_only | Hiện | Ẩn | Chỉ trả kết quả lượt hoàn tất |
| full_review | Hiện | Hiện | Chặn in_progress trước formatter |
| after_closed | Hiện ngay | Hiện khi status=closed hoặc đã quá end_time | Vẫn phải chặn in_progress, kể cả khi được cộng giờ |

Mục này mô tả chính xác chính sách đang lập trình: `after_closed` không có nghĩa ẩn cả điểm đến khi kết thúc. Lỗi R01 làm tiền điều kiện lượt hoàn tất chưa được cưỡng chế ở API result.

### 5.4. ERD vật lý

#### Hình 18. ERD tài khoản, lớp và cấu hình

Có các bảng tham chiếu Exam để thể hiện phân phối đề cho lớp. SystemSetting không có FK.

![Hình 18. ERD tài khoản, lớp và cấu hình](docs/bao_cao_ra_soat_2026_11_06/uml/18_erd_tai_khoan_lop.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/18_erd_tai_khoan_lop.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/18_erd_tai_khoan_lop.svg)

#### Hình 19. ERD ngân hàng câu hỏi và nhập tài liệu

Quan hệ phản hồi giữ đầy đủ student, replier và các liên kết tùy chọn đến lượt/đề.

![Hình 19. ERD ngân hàng câu hỏi và nhập tài liệu](docs/bao_cao_ra_soat_2026_11_06/uml/19_erd_ngan_hang.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/19_erd_ngan_hang.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/19_erd_ngan_hang.svg)

#### Hình 20. ERD tổ chức thi, bài làm và phản hồi

Các FK được hợp nhất từ migration gốc và nâng cấp. Dùng từ điển dữ liệu để đọc các cột nghiệp vụ được lược bớt trong hình.

![Hình 20. ERD tổ chức thi, bài làm và phản hồi](docs/bao_cao_ra_soat_2026_11_06/uml/20_erd_to_chuc_thi.png)

[Mã PlantUML](docs/bao_cao_ra_soat_2026_11_06/uml/20_erd_to_chuc_thi.puml) · [Ảnh SVG để phóng lớn](docs/bao_cao_ra_soat_2026_11_06/uml/20_erd_to_chuc_thi.svg)


Từ điển chi tiết của cả 26 bảng nằm ở Phụ lục A, bao gồm cột, kiểu, null, mặc định, khóa và hành vi khi xóa. Những bảng lặp giữa các hình là cùng một bảng tham chiếu, không phải bản sao dữ liệu.

## 6. Kiến trúc và xử lý nghiệp vụ

### 6.1. Kiến trúc ứng dụng

Frontend gọi Axios có base URL `/api`; interceptor gắn bearer token từ localStorage và xử lý 401. Zustand giữ trạng thái người dùng. Router và RoleGuard điều hướng theo vai trò nhưng không thay thế phân quyền server. Backend tổ chức Controller → Service → Eloquent Model; một phần nghiệp vụ quản lý vẫn nằm trực tiếp trong controller. Không thấy một tầng Repository hoặc hệ thống Policy tập trung riêng cho toàn dự án.

Sanctum lưu token đã băm trong `personal_access_tokens`; token rõ được trả khi đăng nhập và được client lưu. Đăng xuất xóa token hiện tại. Lịch thu bài nằm ở `routes/console.php`; parser chạy trực tiếp trong request HTTP, chưa đưa tác vụ đọc tài liệu vào queue.

`MathContent` chuyển LaTeX bằng KaTeX rồi gọi DOMPurify trước `dangerouslySetInnerHTML`. Phải duy trì khâu lọc này khi mở rộng cách hiển thị câu nhập từ tệp. Token trong localStorage khiến chất lượng chống XSS của toàn bộ giao diện đặc biệt quan trọng; đây là hệ quả thiết kế, không phải kết luận đã phát hiện XSS.

### 6.2. Bóc tách DOCX/PDF, công thức và trình soạn thảo đồng bộ hai chiều

DOCX được đọc như ZIP; các XML tài liệu/styles/relationships được phân tích, lần lượt duyệt đoạn và bảng (`w:tbl`, kèm metadata ô bảng `table.id`, `row`, `cell`, `cell_count`) để giữ thứ tự đọc. Extractor lấy hình nhúng, nhận tín hiệu gạch chân/màu/highlight, theo dõi vùng in đậm (`bold_ranges` từ run, character style, paragraph style, docDefaults) và chuyển các cấu trúc OMML (`m:oMath`) sang LaTeX qua `OmmlToLatexConverter`. Khi ảnh nổi (`<w:drawing>`) được neo ở đầu đoạn văn tiêu đề `Câu X:`, phương thức `relocateLeadingHeadingImages()` tự động dịch chuyển thẻ `<img ...>` ra sau nhãn tiêu đề câu hỏi để câu mới không bị gộp nhầm vào phương án D của câu liền trước. Bộ chuyển OMML hiện có xử lý phân số, mũ/chỉ số, căn, ngoặc, ma trận, dấu mũ và hàm cùng một số ký hiệu Unicode; không chứng minh bao phủ toàn bộ đặc tả công thức Word.

PDF được đọc theo trang qua Smalot, trả các block có `source_page`. PDF không có lớp văn bản trả lỗi yêu cầu OCR bên ngoài. Không có pipeline OCR ảnh scan, nhận dạng hình học trang hay trích xuất công thức PDF tương đương OMML từ Word.

`QuestionTextParser` nhận dạng tiêu đề câu, các phương án, đáp án đánh dấu tường minh (`*A.`, `[Đáp án: A]`), 3 quy cách đáp án in đậm (chỉ in đậm nhãn `**A**.`, chỉ in đậm nội dung `A. **nội dung**`, hoặc in đậm toàn bộ `**A. nội dung**`), cùng bảng đáp án cuối bài dạng văn bản hoặc dạng bảng Word ngang/dọc (`extractTableKeys`). Ngoài ra, `stripLeadingLineImages()` và `detachTrailingNextQuestionPrefix()` tự động tách các dòng ảnh đứng riêng hoặc lời dẫn ngữ cảnh dùng chung (`Dùng ngữ liệu...`, `Đọc đoạn văn...`, `Quan sát hình... trả lời các câu hỏi...`) ở cuối khối câu trước để gắn vào phần dẫn của câu kế tiếp; đồng thời báo lỗi thiếu/trùng/rỗng/xung đột hoặc trùng số thứ tự câu (`duplicate_number`). Bộ nhận diện có thể cấu hình qua `config/document_parser.php`. `source_page` nằm trong dữ liệu bản nháp; khi confirm, bảng `questions` không có cột source_page nên không bảo toàn riêng metadata này ở ngân hàng đã nhập.

Trên giao diện `ImportPage`, kết quả bóc tách được hiển thị trên bố cục **Split-Screen đồng bộ hai chiều thời gian thực**: cột trái là danh sách thẻ câu hỏi `ExamReviewCard` (có bảng nút nhảy câu `exam-review-palette`, lọc câu lỗi, chọn Chương/Độ khó và click trực tiếp phương án để đổi đáp án đúng), cột phải là trình soạn thảo văn bản cấu trúc `ExamTextEditor` dùng CodeMirror 6 (có tô màu cú pháp đề thi, tìm/thay thế, chèn nhanh mẫu LaTeX, thêm câu mới và chuẩn hóa đánh lại số thứ tự `Câu 1..N`), được đồng bộ tức thì qua `frontend/src/utils/examTextParser.js` mà vẫn giữ nguyên `temp_id`, `difficulty`, `category_id`, `source_page`. File `.docx`/`.pdf` gốc được mở đối chiếu qua ngăn kéo `Drawer`.

File gốc của luồng giáo viên đang lưu trên public disk, trả `file_url` để xem trước. Cần chuyển nguồn đề có đáp án sang cơ chế tải có kiểm tra quyền nếu dùng trong thi thật (R13). Nút xác nhận phía UI không thay thế validation server: confirm kiểm tra draft dưới khóa và yêu cầu mỗi câu có đúng một đáp án đúng; gửi lặp trả 422 (R06 đã sửa).

### 6.3. Sinh đề theo ma trận

Mỗi dòng ma trận chứa `(category_id, difficulty, question_count, score_per_question)`. Danh mục cha mở rộng thành tập gồm chính nó và các hậu duệ. Câu đủ điều kiện phải active, đúng mức độ và được `usableBy(ownerId)` cho phép. Thuật toán ưu tiên nhánh hẹp trước nhánh rộng, tiếp đến số câu khả dụng và vị trí dòng ban đầu; các ID đã dùng bị loại ở dòng sau.

`checkAvailability()` mô phỏng giữ chỗ ID để tránh đếm trùng cha–con. `pick()` rút ngẫu nhiên, loại `usedIds` và trả kết quả theo thứ tự dòng gốc. Sau đó AttemptService mới đảo câu nếu được cấu hình. Nếu thiếu câu tại thời điểm khởi tạo, exception làm rollback transaction tạo lượt. Hiệu quả của cách mở rộng cây phụ thuộc dữ liệu danh mục không có chu kỳ; code hiện chưa bảo vệ đầy đủ R08.

### 6.4. Lưu đáp án, thời gian và chấm điểm

Giao diện giữ đáp án/cờ hiện tại trong refs/state, lưu localStorage để khôi phục, debounce đồng bộ khoảng 2 giây, thử lại các thay đổi chưa đồng bộ theo nhịp 5 giây. Phòng thi lấy trạng thái từ server theo nhịp 15 giây để phát hiện thu bài/cộng giờ. Các chu kỳ này không phải SLA: chúng phụ thuộc trình duyệt, kết nối và thời gian xử lý.

Khi bắt đầu, `expires_at = min(started_at + duration_minutes, end_time)`. Sync dùng transaction, khóa exam rồi attempt, kiểm tra chủ sở hữu, trạng thái, hạn cộng grace và option trong options_order. `GradingService::grade()` khóa attempt và tránh chấm lại lượt đã kết thúc. Submit cũng khóa exam rồi attempt, kiểm tra hạn cộng grace và trạng thái đóng; quá hạn bỏ toàn bộ answers trong request, chuyển auto_submitted theo đáp án đã lưu. Trong hạn, grade chỉ ghi lựa chọn thuộc options_order; JOIN kiểm tra thêm question_id. Giá trị grace lấy từ SystemSetting, fallback config/exam.php (10 giây), tránh tạo cấu hình song song.

Với từng câu i có điểm tối đa wᵢ, điểm thô nhận được là wᵢ nếu chọn đúng, ngược lại 0. Điểm quy đổi: **round((tổng điểm đạt / tổng điểm tối đa) × total_score_scale, 2)**; nếu tổng tối đa bằng 0 thì kết quả là 0. Không chấm điểm âm hoặc chấm nhiều lựa chọn. Trên MySQL việc chấm dùng UPDATE JOIN; đáp án chuẩn được đọc từ bảng hiện hành, chưa có snapshot đáp án theo lượt.

Scheduler mỗi phút tìm `in_progress` có `expires_at < now − grace_period_seconds`, gọi grade với auto_submitted. Việc quét định kỳ có độ trễ; không được dựa vào scheduler để thay thế kiểm tra hạn ngay tại API nhận đáp án. `show()` cũng có thể thu bài quá hạn. `start()` gặp lượt cũ hết hạn dùng `isExpired()` mà không áp dụng grace giống sync/show; cần thống nhất quy tắc.

### 6.5. Thống kê và sổ điểm

Tổng quan kỳ thi và histogram hiện dựa trên **lượt thi hoàn tất**, gồm submitted, auto_submitted và violated. Trung bình, min/max, trung vị và độ lệch chuẩn được tính từ các điểm lượt thi; phương sai chia cho số lượt N. Không được chú thích các số này là thống kê theo học sinh duy nhất khi cho thi nhiều lần.

Độ dễ thực nghiệm của câu q: **p(q) = số lượt trả lời đúng q / số lượt hoàn tất thực sự có q**. p càng cao nghĩa là tỷ lệ làm đúng càng cao. Độ phân biệt D lấy nhóm top/bottom khoảng 27% theo điểm toàn kỳ thi, rồi tính p_top(q) − p_bottom(q). Mẫu số mỗi nhóm chỉ gồm các lượt thực sự có câu q. Nếu một nhóm không có q, thành phần p của nhóm đó quy ước bằng 0 để tránh chia 0; cần thận trọng khi diễn giải mẫu nhỏ/thiếu nhóm. not_started_count trừ số student_id duy nhất đã bắt đầu, completed_students_count đếm học sinh hoàn tất; completed_count vẫn đếm lượt.

Đồng bộ mức độ dùng ngưỡng p ≥ 0,85 → remember; p ≥ 0,60 → understand; p ≥ 0,35 → apply; còn lại high_apply, mặc định tối thiểu 5 lượt có câu. Đây là heuristic của code, **không chứng minh mức nhận thức của câu hỏi chỉ từ tỷ lệ đúng**. Hướng hoàn thiện là tách trường mức nhận thức do giáo viên gán với chỉ số độ khó thực nghiệm.

Sổ điểm lấy từng học sinh approved và kỳ thi published/closed của lớp. Điểm một kỳ thi chọn cao nhất, mới nhất hoặc trung bình lượt hoàn tất. Trung bình các bài đã làm chuẩn hóa về thang 10; trung bình tích lũy tính thêm 0 cho kỳ thi đã đóng nhưng chưa có điểm. Xuất bảng điểm kỳ thi liệt kê từng lượt, còn xuất sổ điểm lớp là bảng tổng hợp; không dùng hai tệp như cùng một ý nghĩa.

## 7. Kết quả review và các điểm cần hoàn thiện

### 7.1. Phân loại bằng chứng

“Đã tái hiện” nghĩa là đã chạy phép kiểm chứng riêng trên `doan2_exam_test` và quan sát hành vi; các probe xác nhận hiện trạng lỗi nên kết quả probe PASS không có nghĩa chức năng an toàn. “Đọc mã” nghĩa là có đường xử lý cụ thể thể hiện thiếu ràng buộc hoặc sai cách tính nhưng chưa chạy kịch bản tái hiện. “Đề xuất” là hướng cải tiến, chưa có trong sản phẩm. Các hiện tượng ở bảng 7.2 ghi nhận thời điểm 06/11; cột cuối cập nhật trạng thái ngày 09/11. “Đã sửa, có regression” chỉ áp dụng các đường xử lý và kịch bản đã kiểm thử, không thay thế kiểm thử tải đồng thời.

### 7.2. Các vấn đề ưu tiên

| Mã / ưu tiên | Hiện tượng và tác động | Vị trí bằng chứng | Kết luận và hướng xử lý |
| --- | --- | --- | --- |
| R01 / P0 | Học sinh đang làm đề full_review gọi `/result` vẫn nhận is_correct/lời giải. Có thể lấy đáp án trước khi nộp. after_closed cũng cần chặn lượt còn in_progress. | `Student/AttemptController::result`; `BusinessRulesRegressionTest` | **Đã sửa, có regression**: result trả 422 khi đang làm; hết hạn/đóng kỳ thi thu auto_submitted trước review. Kiểm tra cả bốn review_mode. |
| R02 / P0 | Gửi selected_option_id đúng của một câu khác qua submit vẫn được điểm câu đang làm. Sync bỏ qua cùng payload đó nhưng submit không kiểm tra. | `GradingService::grade`; `BusinessRulesRegressionTest` | **Đã sửa, có regression**: finalAnswers chỉ ghi option thuộc options_order; JOIN ràng buộc question_id ở MySQL và portable fallback. Không cộng điểm từ option câu khác, giữ đáp án đã lưu khi mục gửi lên sai. |
| R03 / P0 | Submit cuối vẫn nhận đáp án mới sau expires_at nếu scheduler chưa thu bài. | `Student/AttemptController::submit`; `BusinessRulesRegressionTest` | **Đã sửa, có regression**: submit khóa exam/attempt, quá expires_at + grace hoặc exam đóng thì bỏ answers, chấm dữ liệu đã lưu và chuyển auto_submitted. Có kiểm tra trong grace và gọi lại không chấm lại. |
| R04 / P1 | Sửa câu hỏi xóa tất cả options rồi tạo ID mới. FK selected_option_id bị SET NULL, options_order còn ID cũ; lịch sử xem lại mất phương án. | `Teacher/QuestionController::update`; `BusinessRulesRegressionTest` | **Đã sửa tham chiếu, có regression**: cập nhật options tại chỗ theo ID hoặc thứ tự; câu có attempt_answers giữ nguyên số lượng/ID. Không lưu snapshot nội dung; sửa nội dung/đáp án đúng vẫn áp dụng vào dữ liệu hiện hành. |
| R05 / P1 | Kiểm tra lượt đang làm và đếm max_attempts ở ngoài transaction; không có unique chống trùng lượt. Hai request start có thể vượt giới hạn. | `AttemptService::start`; migration exam_attempts | **Đọc mã**, chưa kiểm thử concurrency. Khóa phạm vi exam–student phù hợp và kiểm tra lại trong transaction; bổ sung bảo vệ DB phù hợp. |
| R06 / P1 | Confirm import không bắt buộc import.status=draft, không khóa import và không kiểm tra đúng một đáp án đúng. Gửi lại có thể nhập trùng; gọi API có thể bỏ qua lỗi parser/UI. | `Teacher/ImportController::confirm`; `BusinessRulesRegressionTest` | **Đã sửa, có regression**: khóa import và chỉ cho draft; gửi lặp trả 422, bắt buộc đúng một đáp án đúng/câu. Ngưỡng cảnh báo kỳ thi lấy SystemSetting. |
| R07 / P1 | Giao đề chỉ dùng exists với classroom_ids/classroom_id, không kiểm tra giáo viên sở hữu lớp hoặc cùng môn. | `Teacher/ExamController.php:88,200`; `Teacher/ImportController.php:219` | **Đọc mã**. Xác minh từng lớp nằm trong phạm vi quyền của teacher; admin có quy tắc riêng; kiểm tra tính nhất quán môn giữa lớp/đề/câu/ma trận. |
| R08 / P1 | Category chỉ chặn parent=self, chưa chặn parent là hậu duệ hoặc khác môn. Duyệt getAllDescendantIds không có visited trước khi enqueue. | `QuestionCategoryController.php:31,50`; `QuestionCategory::getAllDescendantIds` | **Đọc mã**. Chặn chu kỳ và cha khác môn; thêm tập visited để bảo vệ dữ liệu lỗi đã tồn tại. |
| R09 / P2 | not_started_count trừ số lượt, không phải số học sinh đã bắt đầu; D dùng mẫu số nhóm toàn kỳ thi kể cả lượt không gặp câu matrix. | `StatisticsService`; `BusinessRulesRegressionTest` | **Đã sửa, có regression**: not_started dùng student_id duy nhất; thêm completed_students_count. D tính mẫu số từng nhóm theo số lượt thực sự có câu; nhóm không có câu dùng p=0. |
| R10 / P2 | Lọc subject_id trong sổ tay sai chỉ kiểm tra category có giá trị, không so sánh subject_id. | `Student/PracticeController::mistakes`; `BusinessRulesRegressionTest` | **Đã sửa, có regression**: trả subject_id từ category, so sánh ID môn khi lọc; vẫn tôn trọng review policy. |
| R11 / P2 | Giám sát giáo viên chưa cập nhật tự động; danh sách lượt thi UI chỉ lấy trang API đầu. | `frontend/.../ExamReportPage.jsx:66` và setAttempts | **Đọc mã**. Bổ sung phân trang server và polling có điều kiện hoặc kênh cập nhật nếu cần; không gọi hiện trạng là real-time đầy đủ. |
| R12 / P2 | publish cho phép mở lại closed; đề closed mất khỏi danh sách học sinh vì lọc published. Cộng giờ có thể vượt giờ đóng nhưng đường start vẫn từ chối sau end_time. | `ExamController::publish`; Student `ClassroomController`; `ExamReportController::addTime`; `AttemptService::start` | **Đọc mã**. Chốt quy tắc mở lại, tra cứu lịch sử và gia hạn; áp dụng nhất quán ở API/UI và kiểm thử trạng thái. |
| R13 / P1 | Tệp đề gốc có thể chứa đáp án được lưu public, trả URL trực tiếp. Ai có URL có thể tải qua storage khi public link được phục vụ. | `Teacher/ImportController::parse/show`; cấu hình public disk | **Đọc mã**, chưa thử truy cập file riêng của người dùng. Dùng private disk và endpoint tải có xác thực/ownership; chỉ public hóa ảnh cần thiết theo chính sách. |
| R14 / P2 | Bảo vệ admin cuối cùng chỉ ở toggleStatus; update cho phép đổi role/status của admin hiện tại. Audit không lưu chuyển quyền, đóng đề, reset lượt, duyệt câu. | `Admin/UserController::update/toggleStatus`; `SystemManageController::auditLogs` | **Đọc mã**. Đặt invariant admin hoạt động chung cho các đường cập nhật; bổ sung audit có actor, đối tượng, trước/sau và thời gian. |
| R15 / P2 | Chi tiết bài làm của giáo viên cũng gọi formatter theo review_mode học sinh, nên no_review/score_only có thể ẩn dữ liệu cần chấm/tra soát. | `Teacher/ExamReportController::attemptDetail` | **Đọc mã**. Tách policy/formatter cho người phụ trách sau kiểm tra quyền kỳ thi; không nới quyền endpoint học sinh. |
| R16 / P2 | Một số chức năng có API nhưng chưa có thao tác UI tương ứng: đóng khẩn trên trang quản trị và gửi báo lỗi ngay trong phòng thi. | `AdminSystemPage.jsx`; `ExamRoomPage.jsx`; đối chiếu `routes/api.php` và `ExamResultPage.jsx` | **Đọc mã**. Ghi rõ trạng thái API-only; bổ sung giao diện nếu đó là yêu cầu nghiệm thu. Báo lỗi trên trang kết quả đã có. |

P0: ưu tiên xử lý trước khi dùng cho bài thi có đánh giá điểm. P1: quan trọng về toàn vẹn dữ liệu hoặc quyền. P2: nghiệp vụ, tính chính xác báo cáo hoặc trải nghiệm cần hoàn thiện. Đây là mức ưu tiên trong đợt review, không phải điểm CVSS.

Ngoài các mã trên, đã bọc cheatLog trong transaction với khóa exam/attempt, không tăng cảnh báo khi lượt đã kết thúc; storeDeck bắt buộc đúng một đáp án đúng/câu. Frontend truyền subject_id khi chọn câu, chỉ lưu metadata khi đề có lượt thi, giữ savedExamId để thử lại sau lỗi cấu hình và render nội dung bằng MathContent. Đã xử lý cảnh báo lint bằng callback có dependency đầy đủ, effect tải dữ liệu có hẹn chạy/cleanup, bỏ mã không dùng và tách HomeRedirect.

### 7.3. Những khẳng định trong tài liệu cũ cần điều chỉnh

| Mô tả dễ gây hiểu sai | Cách viết đúng theo khảo sát |
| --- | --- |
| “18 bảng của toàn hệ thống” | 18 bảng nghiệp vụ; 26 bảng được khai báo trong migration; thường 27 nếu tính migrations |
| “Sanctum / JWT” | Sanctum personal access token; không triển khai JWT |
| “draft_data / questions_json là cột JSON” | LONGTEXT được cast thành array; tags/options_order là JSON thật |
| “Giám sát theo thời gian thực” | API snapshot và thao tác làm mới ở trang giáo viên; phòng thi có polling riêng |
| “Bảo toàn lịch sử câu hỏi” | Giữ ID và số lượng options khi đã có lượt; chưa có snapshot nội dung/đáp án theo phiên bản |
| “after_closed chỉ xem điểm sau đóng” | Điểm vẫn hiện; chỉ chi tiết đáp án đợi đóng/quá end_time |
| “Tất cả đường nộp bài đều kiểm soát thời gian và đáp án” | Sync và submit đã kiểm tra; submit quá hạn bỏ đáp án mới, JOIN ràng buộc question_id |
| “Bóc tách được Word/PDF nói chung” | Phụ thuộc cấu trúc mẫu; PDF cần lớp văn bản; OMML hỗ trợ một tập cấu trúc |
| “Đồng bộ Bloom từ p là chuẩn sư phạm” | Là heuristic hiện có; cần tách mức nhận thức với độ khó thực nghiệm |
| “Xuất Excel/PDF” | Có xuất XLSX; chưa thấy endpoint xuất PDF |
| “Nhật ký kiểm toán toàn diện” | Chỉ tổng hợp cheat/import/feedback, chưa lưu mọi biến động quản trị |
| “Sổ tay sai có bảng riêng” | Truy vấn tổng hợp từ attempt_answers; không có bảng mistake_notebook |
| “Có thể báo lỗi ngay trong phòng thi; có nút đóng khẩn riêng trên trang admin” | Hai API đã có; UI hiện cho báo lỗi tại trang kết quả, admin đóng đề qua phân hệ giáo viên. Chưa có hai thao tác UI riêng nói trên |

## 8. Kiểm thử và hướng dẫn vận hành

### 8.1. Kết quả kiểm tra đã thực hiện

| Kiểm tra | Kết quả thực tế | Phạm vi và giới hạn |
| --- | --- | --- |
| Kiểm tra DB trước test | Connection mysql và `SELECT DATABASE()` đều xác nhận `doan2_exam_test` | Đặt biến môi trường theo phpunit.xml; không chạy migration/test vào DB ứng dụng |
| `composer test` | **90 tests đạt, 670 assertions, 144,74 giây** (14/11/2026; mốc 09/11 là 87 tests / 651 assertions) | Toàn bộ bộ test hiện có trên working tree; không phải đánh giá đầy đủ mọi rủi ro |
| 4 probe review riêng qua PHPUnit | **Dữ liệu lịch sử 06/11: 4 probe, 19 assertions** | Probe cũ cố ý mong hành vi lỗi, không chạy như bộ test nghiệm thu; kỳ vọng an toàn đã tích hợp vào BusinessRulesRegressionTest |
| `npm run lint` | **0 errors, 0 warnings** trên 46 tệp nguồn, exit code 0 | Đã xử lý imports/variables, hook dependencies, React và fast refresh; không tắt các rule |
| `npm run build` | Thành công, **3.606 modules**; bundle CSS ~89,56 kB, JS ~2,99 MB | Cảnh báo chunk lớn hơn 500 kB; bao gồm cả CodeMirror 6, KaTeX, Ant Design và Recharts |
| `php artisan route:list --path=api --json` | 104 mục route | GET/HEAD là một mục route; resource update PUT/PATCH có thể cùng mục |
| Trình duyệt (Chrome/Playwright) | Kiểm tra 15 route ở 3 kích thước (`1366×768`, `1024×768`, `390×768` — 45 lượt xem) + 3 kịch bản API giả lập | Ảnh chụp đối chiếu lưu tại `design-system/exam-system/previews/` và `VERIFICATION.md` |
| Kết xuất sơ đồ | 20 sơ đồ PlantUML đã nhúng vào báo cáo Word | Tệp `.puml`/`.png`/`.svg` trung gian đã được dọn khỏi nhánh chính ở commit `b2a337b` sau khi đóng gói `.docx` |

Các phép kiểm chứng riêng dùng dữ liệu giả: (1) đọc result khi in_progress, (2) submit option đúng của câu khác, (3) submit sau hạn 5 phút, (4) sửa câu đã có lượt nộp và kiểm tra tham chiếu options. Probe cũ được giữ làm bằng chứng lịch sử; 18 bài kiểm thử với kỳ vọng an toàn nằm trong backend/tests/Feature/BusinessRulesRegressionTest.php, không cộng probe cũ vào tổng 90 test.

### 8.2. Bộ kiểm thử hiện có

| Nhóm | Số tests | Nội dung chính |
| --- | --- | --- |
| DocxExtractorTest | 10 | Thứ tự đoạn/bảng, style, ảnh, dời ảnh nổi neo đầu tiêu đề câu hỏi (`relocateLeadingHeadingImages`), đáp án định dạng, bảng đáp án, công thức |
| OmmlToLatexConverterTest | 3 | Mũ/chỉ số, căn, phân số, hàm, ngoặc, ký hiệu |
| PdfExtractorTest | 3 | Trang PDF, trang rỗng, không có text, tệp lỗi |
| QuestionTextParserTest | 23 | Mẫu câu, đáp án cuối, 3 quy cách in đậm, bảng đáp án Word ngang/dọc, tách ảnh đầu dòng & đoạn dẫn ngữ cảnh dùng chung, trùng số câu, xung đột, lỗi, source_page |
| AttemptFlowTest | 4 | Bắt đầu, resume, autosave/nộp, thu do vi phạm |
| AuthRbacTest | 5 | Đăng nhập, tài khoản khóa, quyền role, tham gia lớp |
| ImportConfirmTest | 1 | Xác nhận nhập tạo câu và options |
| ImportParsingTest | 8 | Nhập giáo viên/học sinh, draft, PDF source_page, OMML, bảng đáp án |
| MatrixExamTest | 2 | Thiếu câu, rút đúng số lượng |
| StatisticsTest | 1 | Tính tổng quan/phân tích trên dữ liệu mẫu |
| SystemRegressionTest | 10 | Quyền câu riêng, feedback, đóng đề, no_review, tự luyện, ma trận, gia hạn, sổ tay sai, mật khẩu, ảnh |
| ExampleTest của Unit và Feature | 2 | Kiểm tra mẫu của framework; giá trị bao phủ nghiệp vụ hạn chế |
| BusinessRulesRegressionTest | 18 | Chặn review sớm/tiêm option/nộp muộn; bảo toàn ID; confirm lặp; deck; sổ tay; cảnh báo; thống kê distinct/matrix |
| **Tổng** | **90** | Không có số liệu coverage dòng/nhánh; frontend chưa có test script |

### 8.3. Truy vết kiểm thử hồi quy và phần cần bổ sung

Đã có 18 regression cho review cả bốn chế độ, thu bài quá hạn/đóng kỳ thi, tiêm option và dữ liệu tham chiếu sai, hạn grace, gửi lại submit, giữ ID/thứ tự options với và không có ID trong request, cấm đổi số lượng options đã dùng, confirm lặp và 0/2 đáp án đúng, deck, lọc môn/review policy, ngưỡng vi phạm và thống kê distinct/matrix. Bảng dưới ghi phần đã có và các biên cần bổ sung; chưa kiểm chứng tải đồng thời thực tế.

| Yêu cầu | Kịch bản đã có hoặc cần bổ sung | Kết quả mong đợi |
| --- | --- | --- |
| Review đúng thời điểm | Result khi in_progress với cả bốn review_mode, gồm lượt được cộng giờ | Đã kiểm tra bốn chế độ và thu bài hết hạn; ca cộng giờ chuyên biệt cần bổ sung |
| Đáp án hợp lệ | Option thuộc câu khác, option không trong đề, question lạ, payload sai kiểu | Từ chối hoặc bỏ qua theo hợp đồng thống nhất; không cộng điểm sai |
| Hạn nộp | Trước hạn, trong grace, sau grace; submit/sync/poll/scheduler cạnh tranh | Không ghi thêm đáp án sau cửa sổ hợp lệ; chỉ chấm một lần |
| Bảo toàn lịch sử | Sửa/xóa/nhân bản câu đã dùng khi có lượt đang làm và đã nộp | Đã kiểm tra giữ selected_option_id/options_order; nội dung vẫn cập nhật tại chỗ theo chính sách, chưa có snapshot |
| Start đồng thời | Hai request cùng exam/student tại giới hạn một lượt | Chỉ tạo/khôi phục một lượt hợp lệ |
| Confirm import | Đã kiểm tra gửi lặp, 0/2 đáp án đúng; gửi đồng thời thực tế cần bổ sung | Không nhập trùng; validator nhất quán |
| Phạm vi giáo viên | Giao đề lớp của người khác; danh mục/câu khác môn | 403/422 phù hợp; không tạo liên kết trái phép |
| Danh mục cây | Cha là hậu duệ, cha khác môn, dữ liệu có vòng | Từ chối và không lặp vô hạn |
| Thống kê | Một học sinh thi nhiều lần; đề matrix mỗi lượt có tập câu khác nhau | Đếm người/lượt đúng ngữ nghĩa; p/D có mẫu số đúng và thiếu mẫu được ghi rõ |
| UI phòng thi | Mất mạng, F5, nhiều tab, đổi đáp án khi request đang bay, cộng giờ, thu cưỡng chế | Phục hồi đúng thứ tự và lựa chọn; trạng thái khớp server |

### 8.4. Cài đặt và chạy phát triển

Điều kiện: PHP từ 8.2 với các extension cần cho Laravel, MySQL, ZIP/XML và đọc tệp; Composer; Node/npm phù hợp manifests; MySQL đang chạy. Giữ nguyên `.env` và APP_KEY hiện có. Chỉ tạo `.env` từ `.env.example` khi cài mới và tệp chưa tồn tại; cấu hình bằng thông tin môi trường riêng. Không sao chép mật khẩu mẫu vào báo cáo.

Trong `backend/`, chạy `composer install`. Với cài mới, tạo application key một lần và `php artisan migrate` trên cơ sở dữ liệu đã kiểm tra. Dùng `php artisan storage:link` nếu triển khai cách phục vụ tệp public hiện tại. Hai tiến trình riêng:

```text
php artisan serve --host=127.0.0.1 --port=8000
php artisan schedule:work
```

Trong `frontend/`:

```text
npm ci
npm run dev
```

Vite dùng cổng 5173, proxy `/api` và `/storage` sang 127.0.0.1:8000. `composer run dev` không khởi động ứng dụng React ở thư mục frontend riêng. Không dùng `migrate:fresh`, reset hoặc seed đè dữ liệu hiện hữu để chạy báo cáo này. Seeder chỉ là nguồn tạo dữ liệu minh họa khi có nhu cầu cài môi trường riêng; chưa chạy seeder trong đợt rà soát.

Trước feature tests phải kiểm tra môi trường thực sự kết nối `doan2_exam_test`, vì các test có DatabaseMigrations có thể tạo lại/xóa bảng trong database đó. Với môi trường triển khai thực tế cần thiết kế HTTPS, backup, tiến trình scheduler bền vững, giới hạn request/upload, lưu trữ tệp có quyền và giám sát lỗi; chưa có bằng chứng những cấu hình production này đã được triển khai.

## 9. Kết luận và hướng phát triển

Đồ án đã có chuỗi nghiệp vụ tương đối đầy đủ từ quản lý người dùng/lớp, nhập và tổ chức ngân hàng câu hỏi, tạo đề cố định/ma trận, thi trực tuyến, chấm điểm, báo cáo đến tự luyện. Mô hình dữ liệu phân tách đề thi, lượt thi và câu trả lời, đồng thời lưu thứ tự câu/phương án theo từng lượt. Bộ parser và kiểm thử hiện có là cơ sở để tiếp tục hoàn thiện.

R01–R04 và confirm R06 đã được khắc phục, có kiểm thử hồi quy. Trước khi dùng cho đánh giá chính thức cần tiếp tục xử lý start đồng thời R05, quyền giao lớp R07, cây danh mục R08, tệp đề public R13 và tính nhất quán trạng thái. Giai đoạn tiếp theo nên bổ sung version/snapshot câu hỏi, tách chỉ số thực nghiệm khỏi mức nhận thức, diễn giải thống kê khi thiếu mẫu nhóm, hoàn thiện audit và test giao diện/mạng. OCR, xuất PDF, giám sát đẩy và tích hợp khác chỉ nên được mô tả là hướng phát triển cho đến khi có mã và kiểm thử tương ứng.

Báo cáo sử dụng tài liệu UML làm quy tắc mô hình hóa, đồng thời dùng mã nguồn làm bằng chứng cho chức năng. Phần “đề xuất” không được xem là chức năng đã hoàn thành; kết quả test đạt không phủ nhận các lỗ hổng nghiệp vụ chưa có test trong bộ hiện hành.

## Phụ lục A. Từ điển dữ liệu chi tiết

Quy ước: PK = khóa chính; FK = khóa ngoại; UQ = duy nhất; IDX = chỉ mục. NULL “Có” nghĩa cột cho phép null. Dấu “—” ở mặc định nghĩa migration không chỉ định default; không tự suy thành giá trị rỗng/0. Các kiểu bên dưới biểu diễn đích MySQL từ Schema Builder. `timestamps()` tạo created_at/updated_at nullable; `id()` là BIGINT UNSIGNED tự tăng. Kiểu JSON được phân biệt với LONGTEXT có cast.

### A.1. `users`

Tài khoản; email và student_code là các định danh duy nhất. password là giá trị băm, không mô tả giá trị thực trong báo cáo.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `full_name` | VARCHAR(100) | Không | — | — |
| `email` | VARCHAR(150) | Không | — | UQ |
| `password` | VARCHAR(255) | Không | — | — |
| `role` | ENUM(admin, teacher, student) | Không | — | — |
| `student_code` | VARCHAR(50) | Có | — | UQ |
| `avatar_url` | VARCHAR(255) | Có | — | — |
| `status` | ENUM(active, locked) | Không | 'active' | — |
| `remember_token` | VARCHAR(100) | Có | — |  |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |

Nguồn migration: `0001_01_01_000000_create_users_table.php`.

### A.2. `subjects`

Danh mục môn học dùng chung.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `code` | VARCHAR(30) | Không | — | UQ |
| `name` | VARCHAR(150) | Không | — | — |
| `description` | TEXT | Có | — | — |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |

Nguồn migration: `2026_11_04_100001_create_subjects_table.php`.

### A.3. `classrooms`

Lớp học, người phụ trách, mã tham gia và chính sách phê duyệt.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `teacher_id` | BIGINT UNSIGNED | Không | — | FK → users.id; ON DELETE CASCADE |
| `subject_id` | BIGINT UNSIGNED | Không | — | FK → subjects.id; ON DELETE CASCADE |
| `name` | VARCHAR(150) | Không | — | — |
| `class_code` | VARCHAR(20) | Không | — | UQ |
| `academic_year` | VARCHAR(20) | Có | — | — |
| `is_active` | TINYINT(1) | Không | true | — |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |
| `require_approval` | TINYINT(1) | Không | false | — |

Nguồn migration: `2026_11_04_100002_create_classrooms_table.php`, `2026_11_05_000001_upgrade_system_features.php`.

### A.4. `classroom_members`

Quan hệ thành viên học sinh–lớp. joined_at mặc định thời điểm hiện tại.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `classroom_id` | BIGINT UNSIGNED | Không | — | FK → classrooms.id; ON DELETE CASCADE |
| `student_id` | BIGINT UNSIGNED | Không | — | FK → users.id; ON DELETE CASCADE |
| `status` | ENUM(pending, approved, blocked) | Không | 'approved' | — |
| `joined_at` | DATETIME | Không | CURRENT_TIMESTAMP | — |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |

Chỉ mục/ràng buộc bổ sung: `UNIQUE: ['classroom_id', 'student_id']`.

Nguồn migration: `2026_11_04_100003_create_classroom_members_table.php`.

### A.5. `question_categories`

Cây chương/bài. parent_id tùy chọn; DB không tự chặn chu kỳ.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `subject_id` | BIGINT UNSIGNED | Không | — | FK → subjects.id; ON DELETE CASCADE |
| `parent_id` | BIGINT UNSIGNED | Có | — | FK → question_categories.id; ON DELETE SET NULL |
| `created_by` | BIGINT UNSIGNED | Không | — | FK → users.id; ON DELETE CASCADE |
| `name` | VARCHAR(200) | Không | — | — |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |

Nguồn migration: `2026_11_04_100004_create_question_categories_table.php`.

### A.6. `document_imports`

Tệp nguồn, kết quả đếm câu, trạng thái và bản nháp. draft_data là LONGTEXT, model cast array và mặc định ẩn khỏi serialization.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `uploaded_by` | BIGINT UNSIGNED | Không | — | FK → users.id; ON DELETE CASCADE |
| `original_filename` | VARCHAR(255) | Không | — | — |
| `file_path` | VARCHAR(255) | Không | — | — |
| `file_type` | ENUM(docx, pdf) | Không | — | — |
| `parsed_count` | INT UNSIGNED | Không | 0 | — |
| `status` | ENUM(draft, completed, failed) | Không | 'draft' | — |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |
| `draft_data` | LONGTEXT | Có | — | — |

Nguồn migration: `2026_11_04_100005_create_document_imports_table.php`, `2026_11_05_000001_upgrade_system_features.php`.

### A.7. `questions`

Nội dung HTML/văn bản, lời giải, mức độ, trạng thái dùng và phạm vi chia sẻ. SQL default visibility=public; API giáo viên chủ động ghi private.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `category_id` | BIGINT UNSIGNED | Không | — | FK → question_categories.id; ON DELETE CASCADE |
| `created_by` | BIGINT UNSIGNED | Không | — | FK → users.id; ON DELETE CASCADE |
| `import_id` | BIGINT UNSIGNED | Có | — | FK → document_imports.id; ON DELETE SET NULL |
| `content` | LONGTEXT | Không | — | — |
| `difficulty` | ENUM(remember, understand, apply, high_apply) | Không | 'remember' | — |
| `explanation` | TEXT | Có | — | — |
| `is_active` | TINYINT(1) | Không | true | — |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |
| `visibility` | VARCHAR(20) | Không | 'public' | IDX |
| `tags` | JSON | Có | — | — |

Chỉ mục/ràng buộc bổ sung: `INDEX: ['category_id', 'difficulty', 'is_active'], 'idx_category_difficulty'`.

Nguồn migration: `2026_11_04_100006_create_questions_table.php`, `2026_11_05_000001_upgrade_system_features.php`.

### A.8. `question_options`

Phương án lựa chọn. Model ẩn is_correct theo mặc định; controller/formatter quyết định lúc công khai.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `question_id` | BIGINT UNSIGNED | Không | — | FK → questions.id; ON DELETE CASCADE |
| `label` | CHAR(1) | Không | — | — |
| `content` | TEXT | Không | — | — |
| `is_correct` | TINYINT(1) | Không | false | — |
| `sort_order` | TINYINT | Không | 1 | — |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |

Nguồn migration: `2026_11_04_100007_create_question_options_table.php`.

### A.9. `exams`

Một kỳ thi gồm cấu hình đề và lịch. access_password ẩn khỏi JSON; mật khẩu mới được hash; has_password là thuộc tính dẫn xuất, không phải cột.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `teacher_id` | BIGINT UNSIGNED | Không | — | FK → users.id; ON DELETE CASCADE |
| `subject_id` | BIGINT UNSIGNED | Không | — | FK → subjects.id; ON DELETE CASCADE |
| `import_id` | BIGINT UNSIGNED | Có | — | FK → document_imports.id; ON DELETE SET NULL |
| `title` | VARCHAR(255) | Không | — | — |
| `description` | TEXT | Có | — | — |
| `exam_code` | VARCHAR(20) | Không | — | UQ |
| `exam_type` | ENUM(fixed, matrix) | Không | — | — |
| `duration_minutes` | INT UNSIGNED | Không | — | — |
| `start_time` | DATETIME | Không | — | — |
| `end_time` | DATETIME | Không | — | — |
| `max_attempts` | INT UNSIGNED | Không | 1 | — |
| `total_score_scale` | DECIMAL(5,2) | Không | 10.00 | — |
| `shuffle_questions` | TINYINT(1) | Không | true | — |
| `shuffle_options` | TINYINT(1) | Không | true | — |
| `review_mode` | ENUM(no_review, score_only, full_review, after_closed) | Không | 'after_closed' | — |
| `max_cheat_warnings` | INT UNSIGNED | Không | 3 | — |
| `access_password` | VARCHAR(100) | Có | — | — |
| `status` | ENUM(draft, published, closed) | Không | 'draft' | — |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |
| `grading_method` | VARCHAR(20) | Không | 'highest' | — |

Nguồn migration: `2026_11_04_100008_create_exams_table.php`, `2026_11_05_000001_upgrade_system_features.php`.

### A.10. `exam_classrooms`

Bảng nối giao kỳ thi cho lớp.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `exam_id` | BIGINT UNSIGNED | Không | — | FK → exams.id; ON DELETE CASCADE |
| `classroom_id` | BIGINT UNSIGNED | Không | — | FK → classrooms.id; ON DELETE CASCADE |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |

Chỉ mục/ràng buộc bổ sung: `UNIQUE: ['exam_id', 'classroom_id']`.

Nguồn migration: `2026_11_04_100009_create_exam_classrooms_table.php`.

### A.11. `exam_questions`

Các câu fixed, trọng số và thứ tự. Không phải tập câu đã rút cho từng lượt matrix.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `exam_id` | BIGINT UNSIGNED | Không | — | FK → exams.id; ON DELETE CASCADE |
| `question_id` | BIGINT UNSIGNED | Không | — | FK → questions.id; ON DELETE RESTRICT |
| `score` | DECIMAL(5,2) | Không | — | — |
| `order_index` | INT UNSIGNED | Không | 1 | — |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |

Chỉ mục/ràng buộc bổ sung: `UNIQUE: ['exam_id', 'question_id']`.

Nguồn migration: `2026_11_04_100010_create_exam_questions_table.php`.

### A.12. `exam_matrices`

Dòng cấu hình rút câu theo danh mục và mức độ.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `exam_id` | BIGINT UNSIGNED | Không | — | FK → exams.id; ON DELETE CASCADE |
| `category_id` | BIGINT UNSIGNED | Không | — | FK → question_categories.id; ON DELETE CASCADE |
| `difficulty` | ENUM(remember, understand, apply, high_apply) | Không | — | — |
| `question_count` | INT UNSIGNED | Không | — | — |
| `score_per_question` | DECIMAL(5,2) | Không | — | — |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |

Nguồn migration: `2026_11_04_100011_create_exam_matrices_table.php`.

### A.13. `exam_attempts`

Một lượt thi có thời gian kết thúc riêng, kết quả và số vi phạm. remaining_seconds là giá trị tính toán, không có cột riêng.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `exam_id` | BIGINT UNSIGNED | Không | — | FK → exams.id; ON DELETE CASCADE |
| `student_id` | BIGINT UNSIGNED | Không | — | FK → users.id; ON DELETE CASCADE |
| `attempt_number` | INT UNSIGNED | Không | 1 | — |
| `started_at` | DATETIME | Không | — | — |
| `expires_at` | DATETIME | Không | — | — |
| `submitted_at` | DATETIME | Có | — | — |
| `total_questions` | INT UNSIGNED | Không | — | — |
| `correct_count` | INT UNSIGNED | Không | 0 | — |
| `total_score` | DECIMAL(5,2) | Có | — | — |
| `violation_count` | INT UNSIGNED | Không | 0 | — |
| `ip_address` | VARCHAR(45) | Có | — | — |
| `status` | ENUM(in_progress, submitted, auto_submitted, violated) | Không | 'in_progress' | — |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |

Chỉ mục/ràng buộc bổ sung: `INDEX: ['exam_id', 'student_id']`; `INDEX: ['status', 'expires_at']`.

Nguồn migration: `2026_11_04_100012_create_exam_attempts_table.php`.

### A.14. `attempt_answers`

Một câu trong đề của một lượt; options_order lưu ID, không lưu snapshot nội dung. Chỉ có updated_at, model timestamps=false.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `attempt_id` | BIGINT UNSIGNED | Không | — | FK → exam_attempts.id; ON DELETE CASCADE |
| `question_id` | BIGINT UNSIGNED | Không | — | FK → questions.id; ON DELETE RESTRICT |
| `question_order` | INT UNSIGNED | Không | — | — |
| `options_order` | JSON | Không | — | — |
| `selected_option_id` | BIGINT UNSIGNED | Có | — | FK → question_options.id; ON DELETE SET NULL |
| `is_flagged` | TINYINT(1) | Không | false | — |
| `max_score` | DECIMAL(5,2) | Không | — | — |
| `is_correct` | TINYINT(1) | Có | — | — |
| `score_earned` | DECIMAL(5,2) | Không | 0.00 | — |
| `updated_at` | TIMESTAMP | Có | — | — |

Chỉ mục/ràng buộc bổ sung: `UNIQUE: ['attempt_id', 'question_id']`.

Nguồn migration: `2026_11_04_100013_create_attempt_answers_table.php`.

### A.15. `cheat_logs`

Sự kiện vi phạm của lượt thi, không có bảng giám sát webcam.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `attempt_id` | BIGINT UNSIGNED | Không | — | FK → exam_attempts.id; ON DELETE CASCADE |
| `violation_type` | ENUM(tab_switch, window_blur, exit_fullscreen, copy_paste) | Không | — | — |
| `details` | VARCHAR(255) | Có | — | — |
| `detected_at` | DATETIME | Không | CURRENT_TIMESTAMP | — |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |

Nguồn migration: `2026_11_04_100014_create_cheat_logs_table.php`.

### A.16. `question_feedbacks`

Phản hồi từ học sinh, người trả lời và trạng thái xử lý.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `question_id` | BIGINT UNSIGNED | Không | — | FK → questions.id; ON DELETE CASCADE |
| `student_id` | BIGINT UNSIGNED | Không | — | FK → users.id; ON DELETE CASCADE |
| `attempt_id` | BIGINT UNSIGNED | Có | — | FK → exam_attempts.id; ON DELETE SET NULL |
| `exam_id` | BIGINT UNSIGNED | Có | — | FK → exams.id; ON DELETE SET NULL |
| `content` | TEXT | Không | — | — |
| `teacher_reply` | TEXT | Có | — | — |
| `replied_by` | BIGINT UNSIGNED | Có | — | FK → users.id; ON DELETE SET NULL |
| `status` | VARCHAR(20) | Không | 'pending' | IDX |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |

Nguồn migration: `2026_11_05_000001_upgrade_system_features.php`.

### A.17. `student_practice_decks`

Câu tự luyện lưu chung trong LONGTEXT questions_json; best_score/last_score/attempts_count là số liệu gộp, không có lịch sử từng lần luyện.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `student_id` | BIGINT UNSIGNED | Không | — | FK → users.id; ON DELETE CASCADE |
| `title` | VARCHAR(255) | Không | — | — |
| `description` | TEXT | Có | — | — |
| `original_filename` | VARCHAR(255) | Có | — | — |
| `questions_json` | LONGTEXT | Không | — | — |
| `question_count` | INT UNSIGNED | Không | 0 | — |
| `attempts_count` | INT UNSIGNED | Không | 0 | — |
| `best_score` | DECIMAL(5,2) | Có | — | — |
| `last_score` | DECIMAL(5,2) | Có | — | — |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |

Nguồn migration: `2026_11_05_000001_upgrade_system_features.php`.

### A.18. `system_settings`

PK là key; value được chuyển kiểu theo DEFAULTS trong model khi đọc. Có cache 300 giây và xóa cache khi setMany.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `key` | VARCHAR(100) | Không | — | PK |
| `value` | TEXT | Có | — | — |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |

Nguồn migration: `2026_11_05_000001_upgrade_system_features.php`.

### A.19. `password_reset_tokens`

Bảng hạ tầng reset mật khẩu; chưa có API quên mật khẩu trong ứng dụng.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `email` | VARCHAR(255) | Không | — | PK |
| `token` | VARCHAR(255) | Không | — | — |
| `created_at` | TIMESTAMP | Có | — | — |

Nguồn migration: `0001_01_01_000000_create_users_table.php`.

### A.20. `sessions`

Session hạ tầng. user_id có index nhưng migration không khai báo FK.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | VARCHAR(255) | Không | — | PK |
| `user_id` | BIGINT UNSIGNED | Có | — | IDX |
| `ip_address` | VARCHAR(45) | Có | — | — |
| `user_agent` | TEXT | Có | — | — |
| `payload` | LONGTEXT | Không | — | — |
| `last_activity` | INT | Không | — | IDX |

Nguồn migration: `0001_01_01_000000_create_users_table.php`.

### A.21. `cache`

Giá trị cache khi dùng database cache store.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `key` | VARCHAR(255) | Không | — | PK |
| `value` | MEDIUMTEXT | Không | — | — |
| `expiration` | INT | Không | — | IDX |

Nguồn migration: `0001_01_01_000001_create_cache_table.php`.

### A.22. `cache_locks`

Khóa cache của database store; không đồng nghĩa nghiệp vụ start đã dùng khóa này.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `key` | VARCHAR(255) | Không | — | PK |
| `owner` | VARCHAR(255) | Không | — | — |
| `expiration` | INT | Không | — | IDX |

Nguồn migration: `0001_01_01_000001_create_cache_table.php`.

### A.23. `jobs`

Hàng đợi công việc. Parser hiện thực thi đồng bộ, không suy ra đã dùng queue từ sự tồn tại của bảng.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `queue` | VARCHAR(255) | Không | — | IDX |
| `payload` | LONGTEXT | Không | — | — |
| `attempts` | TINYINT UNSIGNED | Không | — | — |
| `reserved_at` | INT UNSIGNED | Có | — | — |
| `available_at` | INT UNSIGNED | Không | — | — |
| `created_at` | INT UNSIGNED | Không | — | — |

Nguồn migration: `0001_01_01_000002_create_jobs_table.php`.

### A.24. `job_batches`

Metadata nhóm job.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | VARCHAR(255) | Không | — | PK |
| `name` | VARCHAR(255) | Không | — | — |
| `total_jobs` | INT | Không | — | — |
| `pending_jobs` | INT | Không | — | — |
| `failed_jobs` | INT | Không | — | — |
| `failed_job_ids` | LONGTEXT | Không | — | — |
| `options` | MEDIUMTEXT | Có | — | — |
| `cancelled_at` | INT | Có | — | — |
| `created_at` | INT | Không | — | — |
| `finished_at` | INT | Có | — | — |

Nguồn migration: `0001_01_01_000002_create_jobs_table.php`.

### A.25. `failed_jobs`

Thông tin job lỗi; uuid duy nhất.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `uuid` | VARCHAR(255) | Không | — | UQ |
| `connection` | TEXT | Không | — | — |
| `queue` | TEXT | Không | — | — |
| `payload` | LONGTEXT | Không | — | — |
| `exception` | LONGTEXT | Không | — | — |
| `failed_at` | TIMESTAMP | Không | CURRENT_TIMESTAMP | — |

Nguồn migration: `0001_01_01_000002_create_jobs_table.php`.

### A.26. `personal_access_tokens`

Token Sanctum đã băm; tokenable_type/tokenable_id là quan hệ đa hình, không có FK users trực tiếp.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `tokenable_type` | VARCHAR(255) | Không | — |  |
| `tokenable_id` | BIGINT UNSIGNED | Không | — |  |
| `name` | TEXT | Không | — | — |
| `token` | VARCHAR(64) | Không | — | UQ |
| `abilities` | TEXT | Có | — | — |
| `last_used_at` | TIMESTAMP | Có | — | — |
| `expires_at` | TIMESTAMP | Có | — | IDX |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |

Chỉ mục/ràng buộc bổ sung: `INDEX: (tokenable_type, tokenable_id); liên kết đa hình, không có FK vật lý`.

Nguồn migration: `2026_11_04_084011_create_personal_access_tokens_table.php`.


`migrations` là bảng hạ tầng Laravel tạo để lưu id, tên migration và batch, không được định nghĩa bởi các migration nghiệp vụ đã liệt kê. Báo cáo không tự thêm bảng roles, permissions, tags, answers_key, scores, reports hoặc practice_attempts vì không có migration tương ứng.

## Phụ lục B. Danh mục API thực tế

Danh sách kết xuất từ `php artisan route:list --path=api --json` tại thời điểm rà soát. Tổng 104 mục: 5 auth, 1 metadata môn học dùng chung, 24 admin, 54 teacher, 20 student. GET có thể kèm HEAD; một route resource update đăng ký cả PUT/PATCH. Không xem tổng này là số chức năng nghiệp vụ.

| # | Method | URI | Controller::method | Quyền |
| --- | --- | --- | --- | --- |
| 1 | GET / HEAD | `/api/admin/dashboard/stats` | `Admin\DashboardController::stats` | admin |
| 2 | GET / HEAD | `/api/admin/subjects` | `Admin\SubjectController::index` | admin |
| 3 | POST | `/api/admin/subjects` | `Admin\SubjectController::store` | admin |
| 4 | GET / HEAD | `/api/admin/subjects/{subject}` | `Admin\SubjectController::show` | admin |
| 5 | PUT / PATCH | `/api/admin/subjects/{subject}` | `Admin\SubjectController::update` | admin |
| 6 | DELETE | `/api/admin/subjects/{subject}` | `Admin\SubjectController::destroy` | admin |
| 7 | GET / HEAD | `/api/admin/system/audit-logs` | `Admin\SystemManageController::auditLogs` | admin |
| 8 | GET / HEAD | `/api/admin/system/classrooms` | `Admin\SystemManageController::classrooms` | admin |
| 9 | POST | `/api/admin/system/classrooms/{id}/assign-teacher` | `Admin\SystemManageController::assignTeacher` | admin |
| 10 | POST | `/api/admin/system/exams/{id}/emergency-close` | `Admin\SystemManageController::closeExamEmergency` | admin |
| 11 | GET / HEAD | `/api/admin/system/questions/pending` | `Admin\SystemManageController::pendingQuestions` | admin |
| 12 | POST | `/api/admin/system/questions/{id}/approve` | `Admin\SystemManageController::approveQuestion` | admin |
| 13 | POST | `/api/admin/system/questions/{id}/reject` | `Admin\SystemManageController::rejectQuestion` | admin |
| 14 | GET / HEAD | `/api/admin/system/settings` | `Admin\SystemManageController::getSettings` | admin |
| 15 | PUT | `/api/admin/system/settings` | `Admin\SystemManageController::updateSettings` | admin |
| 16 | GET / HEAD | `/api/admin/users` | `Admin\UserController::index` | admin |
| 17 | POST | `/api/admin/users` | `Admin\UserController::store` | admin |
| 18 | GET / HEAD | `/api/admin/users-template` | `Admin\UserController::downloadTemplate` | admin |
| 19 | POST | `/api/admin/users/bulk-status` | `Admin\UserController::bulkStatus` | admin |
| 20 | POST | `/api/admin/users/import` | `Admin\UserController::import` | admin |
| 21 | GET / HEAD | `/api/admin/users/{id}` | `Admin\UserController::show` | admin |
| 22 | PUT | `/api/admin/users/{id}` | `Admin\UserController::update` | admin |
| 23 | POST | `/api/admin/users/{id}/reset-password` | `Admin\UserController::resetPassword` | admin |
| 24 | PATCH | `/api/admin/users/{id}/toggle-status` | `Admin\UserController::toggleStatus` | admin |
| 25 | POST | `/api/auth/login` | `AuthController::login` | Public |
| 26 | POST | `/api/auth/logout` | `AuthController::logout` | Sanctum |
| 27 | GET / HEAD | `/api/auth/me` | `AuthController::me` | Sanctum |
| 28 | PUT | `/api/auth/password` | `AuthController::changePassword` | Sanctum |
| 29 | PUT | `/api/auth/profile` | `AuthController::updateProfile` | Sanctum |
| 30 | GET / HEAD | `/api/student/attempts/{id}` | `Student\AttemptController::show` | student |
| 31 | POST | `/api/student/attempts/{id}/cheat-log` | `Student\AttemptController::cheatLog` | student |
| 32 | POST | `/api/student/attempts/{id}/report-question` | `Student\AttemptController::reportQuestion` | student |
| 33 | GET / HEAD | `/api/student/attempts/{id}/result` | `Student\AttemptController::result` | student |
| 34 | POST | `/api/student/attempts/{id}/submit` | `Student\AttemptController::submit` | student |
| 35 | PUT | `/api/student/attempts/{id}/sync-answers` | `Student\AttemptController::syncAnswers` | student |
| 36 | GET / HEAD | `/api/student/classrooms` | `Student\ClassroomController::index` | student |
| 37 | POST | `/api/student/classrooms/join` | `Student\ClassroomController::join` | student |
| 38 | GET / HEAD | `/api/student/classrooms/{id}/exams` | `Student\ClassroomController::exams` | student |
| 39 | GET / HEAD | `/api/student/dashboard` | `Student\StudentDashboardController::index` | student |
| 40 | GET / HEAD | `/api/student/exams` | `Student\ClassroomController::allExams` | student |
| 41 | POST | `/api/student/exams/find-by-code` | `Student\ClassroomController::findByCode` | student |
| 42 | POST | `/api/student/exams/{id}/start` | `Student\AttemptController::start` | student |
| 43 | GET / HEAD | `/api/student/practice/decks` | `Student\PracticeController::indexDecks` | student |
| 44 | POST | `/api/student/practice/decks` | `Student\PracticeController::storeDeck` | student |
| 45 | GET / HEAD | `/api/student/practice/decks/{id}` | `Student\PracticeController::showDeck` | student |
| 46 | DELETE | `/api/student/practice/decks/{id}` | `Student\PracticeController::destroyDeck` | student |
| 47 | POST | `/api/student/practice/decks/{id}/submit` | `Student\PracticeController::submitDeck` | student |
| 48 | GET / HEAD | `/api/student/practice/mistakes` | `Student\PracticeController::mistakes` | student |
| 49 | POST | `/api/student/practice/parse-file` | `Student\PracticeController::parseFile` | student |
| 50 | GET / HEAD | `/api/subjects` | `Admin\SubjectController::index` | Sanctum |
| 51 | GET / HEAD | `/api/teacher/categories` | `Teacher\QuestionCategoryController::index` | teacher hoặc admin |
| 52 | POST | `/api/teacher/categories` | `Teacher\QuestionCategoryController::store` | teacher hoặc admin |
| 53 | PUT | `/api/teacher/categories/{id}` | `Teacher\QuestionCategoryController::update` | teacher hoặc admin |
| 54 | DELETE | `/api/teacher/categories/{id}` | `Teacher\QuestionCategoryController::destroy` | teacher hoặc admin |
| 55 | GET / HEAD | `/api/teacher/classrooms` | `Teacher\ClassroomController::index` | teacher hoặc admin |
| 56 | POST | `/api/teacher/classrooms` | `Teacher\ClassroomController::store` | teacher hoặc admin |
| 57 | GET / HEAD | `/api/teacher/classrooms/{id}` | `Teacher\ClassroomController::show` | teacher hoặc admin |
| 58 | PUT | `/api/teacher/classrooms/{id}` | `Teacher\ClassroomController::update` | teacher hoặc admin |
| 59 | DELETE | `/api/teacher/classrooms/{id}` | `Teacher\ClassroomController::destroy` | teacher hoặc admin |
| 60 | POST | `/api/teacher/classrooms/{id}/add-students` | `Teacher\ClassroomController::addStudents` | teacher hoặc admin |
| 61 | GET / HEAD | `/api/teacher/classrooms/{id}/gradebook` | `Teacher\ClassroomController::gradebook` | teacher hoặc admin |
| 62 | GET / HEAD | `/api/teacher/classrooms/{id}/gradebook/export` | `Teacher\ClassroomController::exportGradebook` | teacher hoặc admin |
| 63 | PATCH | `/api/teacher/classrooms/{id}/members/{memberId}` | `Teacher\ClassroomController::updateMemberStatus` | teacher hoặc admin |
| 64 | GET / HEAD | `/api/teacher/dashboard` | `Teacher\TeacherDashboardController::index` | teacher hoặc admin |
| 65 | GET / HEAD | `/api/teacher/exams` | `Teacher\ExamController::index` | teacher hoặc admin |
| 66 | POST | `/api/teacher/exams` | `Teacher\ExamController::store` | teacher hoặc admin |
| 67 | POST | `/api/teacher/exams/matrix/check` | `Teacher\ExamController::checkMatrix` | teacher hoặc admin |
| 68 | GET / HEAD | `/api/teacher/exams/{id}` | `Teacher\ExamController::show` | teacher hoặc admin |
| 69 | PUT | `/api/teacher/exams/{id}` | `Teacher\ExamController::update` | teacher hoặc admin |
| 70 | DELETE | `/api/teacher/exams/{id}` | `Teacher\ExamController::destroy` | teacher hoặc admin |
| 71 | GET / HEAD | `/api/teacher/exams/{id}/attempts` | `Teacher\ExamReportController::attempts` | teacher hoặc admin |
| 72 | GET / HEAD | `/api/teacher/exams/{id}/attempts/{attemptId}` | `Teacher\ExamReportController::attemptDetail` | teacher hoặc admin |
| 73 | POST | `/api/teacher/exams/{id}/attempts/{attemptId}/add-time` | `Teacher\ExamReportController::addTime` | teacher hoặc admin |
| 74 | POST | `/api/teacher/exams/{id}/attempts/{attemptId}/force-submit` | `Teacher\ExamReportController::forceSubmit` | teacher hoặc admin |
| 75 | DELETE | `/api/teacher/exams/{id}/attempts/{attemptId}/reset` | `Teacher\ExamReportController::resetAttempt` | teacher hoặc admin |
| 76 | POST | `/api/teacher/exams/{id}/close` | `Teacher\ExamController::close` | teacher hoặc admin |
| 77 | POST | `/api/teacher/exams/{id}/duplicate` | `Teacher\ExamController::duplicate` | teacher hoặc admin |
| 78 | GET / HEAD | `/api/teacher/exams/{id}/export` | `Teacher\ExamReportController::export` | teacher hoặc admin |
| 79 | PUT | `/api/teacher/exams/{id}/matrix` | `Teacher\ExamController::updateMatrix` | teacher hoặc admin |
| 80 | GET / HEAD | `/api/teacher/exams/{id}/monitor` | `Teacher\ExamReportController::monitor` | teacher hoặc admin |
| 81 | GET / HEAD | `/api/teacher/exams/{id}/preview` | `Teacher\ExamController::preview` | teacher hoặc admin |
| 82 | POST | `/api/teacher/exams/{id}/publish` | `Teacher\ExamController::publish` | teacher hoặc admin |
| 83 | PUT | `/api/teacher/exams/{id}/questions` | `Teacher\ExamController::updateFixedQuestions` | teacher hoặc admin |
| 84 | GET / HEAD | `/api/teacher/exams/{id}/report/distribution` | `Teacher\ExamReportController::distribution` | teacher hoặc admin |
| 85 | GET / HEAD | `/api/teacher/exams/{id}/report/items` | `Teacher\ExamReportController::itemAnalysis` | teacher hoặc admin |
| 86 | GET / HEAD | `/api/teacher/exams/{id}/report/overview` | `Teacher\ExamReportController::overview` | teacher hoặc admin |
| 87 | POST | `/api/teacher/exams/{id}/sync-difficulty` | `Teacher\ExamReportController::syncDifficulty` | teacher hoặc admin |
| 88 | GET / HEAD | `/api/teacher/imports` | `Teacher\ImportController::index` | teacher hoặc admin |
| 89 | POST | `/api/teacher/imports/parse` | `Teacher\ImportController::parse` | teacher hoặc admin |
| 90 | GET / HEAD | `/api/teacher/imports/{id}` | `Teacher\ImportController::show` | teacher hoặc admin |
| 91 | DELETE | `/api/teacher/imports/{id}` | `Teacher\ImportController::destroy` | teacher hoặc admin |
| 92 | POST | `/api/teacher/imports/{id}/confirm` | `Teacher\ImportController::confirm` | teacher hoặc admin |
| 93 | PUT | `/api/teacher/imports/{id}/draft` | `Teacher\ImportController::saveDraft` | teacher hoặc admin |
| 94 | GET / HEAD | `/api/teacher/question-feedbacks` | `Teacher\QuestionController::feedbacks` | teacher hoặc admin |
| 95 | PUT | `/api/teacher/question-feedbacks/{id}/reply` | `Teacher\QuestionController::replyFeedback` | teacher hoặc admin |
| 96 | GET / HEAD | `/api/teacher/questions` | `Teacher\QuestionController::index` | teacher hoặc admin |
| 97 | POST | `/api/teacher/questions` | `Teacher\QuestionController::store` | teacher hoặc admin |
| 98 | POST | `/api/teacher/questions/bulk-delete` | `Teacher\QuestionController::bulkDelete` | teacher hoặc admin |
| 99 | POST | `/api/teacher/questions/bulk-update` | `Teacher\QuestionController::bulkUpdate` | teacher hoặc admin |
| 100 | GET / HEAD | `/api/teacher/questions/{id}` | `Teacher\QuestionController::show` | teacher hoặc admin |
| 101 | PUT | `/api/teacher/questions/{id}` | `Teacher\QuestionController::update` | teacher hoặc admin |
| 102 | DELETE | `/api/teacher/questions/{id}` | `Teacher\QuestionController::destroy` | teacher hoặc admin |
| 103 | POST | `/api/teacher/questions/{id}/duplicate` | `Teacher\QuestionController::duplicate` | teacher hoặc admin |
| 104 | POST | `/api/teacher/questions/{id}/request-public` | `Teacher\QuestionController::requestPublic` | teacher hoặc admin |

Response chủ yếu là JSON. Danh sách có nơi dùng Laravel pagination (`data`, `links`, `meta` hoặc các trường phân trang chuẩn), có nơi trả mảng trực tiếp; các thao tác trả object có `message` và dữ liệu. Các API export trả tệp XLSX. Khi tích hợp phải theo response từng controller, không giả định mọi endpoint có cùng envelope. Các mã thường gặp gồm 401 chưa xác thực, 403 thiếu quyền/khóa, 404 không tìm thấy, 422 validation/trạng thái không hợp lệ, 201 tạo mới.

## Phụ lục C. Giao diện, truy vết và nguồn tham khảo

### C.1. Trang giao diện

| Component trong frontend/src/pages | Route | Use Case |
| --- | --- | --- |
| `auth/LoginPage.jsx` | `/login` | UC01 |
| `auth/ProfilePage.jsx` | `/profile` | UC02 |
| `admin/AdminDashboardPage.jsx` | `/admin/dashboard` | UC03, UC07 |
| `admin/UsersPage.jsx` | `/admin/users` | UC04 |
| `admin/SubjectsPage.jsx` | `/admin/subjects` | UC05 |
| `admin/AdminSystemPage.jsx` | `/admin/system` | UC06–UC09 |
| `teacher/TeacherDashboardPage.jsx` | `/teacher/dashboard` | UC03, UC10, UC19 |
| `teacher/ClassroomsPage.jsx` | `/teacher/classrooms` | UC10, UC18 |
| `teacher/QuestionBankPage.jsx` | `/teacher/questions` | UC11, UC12, UC19 |
| `teacher/ImportPage.jsx` | `/teacher/imports` | UC13, UC14 |
| `teacher/ExamsPage.jsx` | `/teacher/exams` | UC15 |
| `teacher/ExamCreateEditPage.jsx` | `/teacher/exams/create; /teacher/exams/:id/edit` | UC15 |
| `teacher/ExamReportPage.jsx` | `/teacher/exams/:id/report` | UC16, UC17 |
| `student/StudentDashboardPage.jsx` | `/student/dashboard` | UC03, UC24 |
| `student/StudentClassroomsPage.jsx` | `/student/classrooms` | UC20, UC21 |
| `student/StudentExamsPage.jsx` | `/student/exams` | UC21 |
| `student/StudentPracticePage.jsx` | `/student/practice` | UC25, UC26 |
| `student/ExamRoomPage.jsx` | `/student/exam-room/:examId` | UC22 |
| `student/ExamResultPage.jsx` | `/student/exam-result/:attemptId` | UC23, UC24 |

Có 19 component trang nhưng nhiều đường dẫn dùng chung một trang, ví dụ tạo/sửa đề đều dùng `ExamCreateEditPage`. Phòng thi là route độc lập ngoài AppLayout. Route frontend kết quả cho phép nhiều role, nhưng API `/student/*` chỉ nhận student; giáo viên xem chi tiết qua API báo cáo giáo viên và modal riêng.

### C.2. Danh mục nguồn

1. ThS. Đặng Mạnh Huy, *Ngôn ngữ mô hình hóa UML*, tài liệu người dùng cung cấp, 185 trang. Các trang áp dụng đã chỉ rõ tại mục 4.2; không dùng bài giảng để suy ra chức năng ứng dụng.
2. `AGENTS.md`: hướng dẫn dự án, cách kiểm thử, bảo toàn dữ liệu và thay đổi cục bộ.
3. `backend/routes/api.php`, `backend/bootstrap/app.php`, `backend/routes/console.php`: route, middleware và scheduler.
4. `backend/database/migrations/`, `backend/app/Models/`, `backend/app/Enums/`: cấu trúc dữ liệu, casts và miền giá trị.
5. `backend/app/Http/Controllers/Api/` và `backend/app/Services/`: hành vi hiện thực hóa các Use Case.
6. `frontend/src/router.jsx`, `frontend/src/pages/`, `frontend/src/components/ui/`, `frontend/src/components/import/`, `frontend/src/utils/examTextParser.js`, `frontend/src/theme/antdTheme.js`, `frontend/src/styles/`, `frontend/src/components/MathContent.jsx`, `frontend/src/api/client.js`, `frontend/src/stores/authStore.js`: giao diện, Design System, trình soạn thảo đề thi 2 chiều, điều hướng và kết nối.
7. `backend/tests/`, `backend/phpunit.xml`, kết quả chạy test ngày 06/11, 09/11 và 14/11/2026 (`90 tests, 670 assertions`): bằng chứng kiểm thử.
8. `backend/composer.json`, `frontend/package.json`, `frontend/vite.config.js`: công nghệ và cấu hình chạy.
9. Hai tài liệu thiết kế `t_i_li_u_thi_t_k_h_th_ng_thi_tr_c_nghi_m.md` và `tai_lieu_thiet_ke_he_thong_cap_nhat.md`, cùng bộ đặc tả giao diện `design-system/exam-system/`: tham khảo thiết kế và kiểm chứng UI; mọi khẳng định chức năng được đối chiếu lại với mã nguồn.

### C.3. Tệp đi kèm và cách sử dụng

- `bao_cao_du_an_ra_soat_2026_11_06.md`: bản nguồn báo cáo, xem trong Markdown preview.
- `bao_cao_du_an_ra_soat_2026_11_06.docx` và `docs/bao_cao_do_an_2/BAO_CAO_DO_AN_2_PHAM_TRONG_TINH.docx`: các bản Word có hình sơ đồ, có thể bổ sung thông tin bìa và chỉnh định dạng theo mẫu trường.
- `design-system/exam-system/`: đặc tả Design System (`MASTER.md`), tài liệu phòng thi (`pages/exam-room.md`), kết quả kiểm tra (`VERIFICATION.md`) và 22 ảnh chụp giao diện thực tế (`previews/`).
- `docs/bao_cao_ra_soat_2026_11_06/kiem_chung/`: script chạy hồi quy và kết quả kiểm chứng. (Lưu ý: thư mục ảnh trung gian `docs/bao_cao_ra_soat_2026_11_06/uml/` đã được dọn gọn ở commit `b2a337b` sau khi nhúng vào các tệp `.docx`).

Hình được kết xuất cục bộ bằng PlantUML 1.2025.2, Java và layout Smetana; không gửi sơ đồ/mã dự án tới dịch vụ render bên ngoài. Sau khi sửa `.puml`, có thể chạy `java -jar <plantuml.jar> -charset UTF-8 -tpng <file.puml>` hoặc `-tsvg`; sau khi sửa mã ứng dụng cần cập nhật lại phần mô tả, bảng schema và các kết luận review tương ứng.
