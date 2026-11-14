# CHƯƠNG 1
GIỚI THIỆU ĐỀ TÀI
## 1.1 LÝ DO CHỌN ĐỀ TÀI
Việc tổ chức kiểm tra trắc nghiệm đòi hỏi giáo viên quản lý đồng thời nội dung câu hỏi, cấu trúc đề, đối tượng dự thi, thời gian làm bài và kết quả học tập. Khi câu hỏi và đáp án được lưu rời rạc trong nhiều tài liệu, quá trình tìm kiếm, tái sử dụng và cập nhật dễ thiếu nhất quán. Chấm điểm thủ công cũng làm tăng thời gian tổng hợp và khó cung cấp phản hồi kịp thời cho người học.
Đề tài “Hệ thống quản lý ngân hàng câu hỏi và tổ chức thi trắc nghiệm trực tuyến” được thực hiện nhằm kết nối các công việc trên trong một ứng dụng web. Hệ thống hướng đến ba nhóm người sử dụng: quản trị viên, giáo viên và học sinh/sinh viên. Trong báo cáo, thuật ngữ học sinh được dùng tương ứng với vai trò student trong mã nguồn.
## 1.2 MỤC TIÊU NGHIÊN CỨU
### 1.2.1 Mục tiêu tổng quát
Xây dựng ứng dụng hỗ trợ quy trình từ biên soạn và phân loại câu hỏi, tạo kỳ thi, tổ chức làm bài đến chấm điểm, phân tích kết quả và ôn tập. Dữ liệu thi được quản lý tập trung; quyền truy cập được kiểm tra tại máy chủ theo vai trò và tài nguyên.
### 1.2.2 Mục tiêu cụ thể
Quản lý tài khoản, môn học, lớp học và thành viên; xây dựng ngân hàng câu hỏi riêng và kho dùng chung có kiểm duyệt; hỗ trợ nhập câu hỏi từ DOCX/PDF và sửa bản nháp trước khi xác nhận.
Thiết lập đề cố định hoặc ma trận, lưu thứ tự câu và phương án theo từng lượt, đồng bộ đáp án, giới hạn thời gian làm bài và chấm điểm tự động. Cung cấp báo cáo kết quả, sổ điểm lớp, phản hồi câu hỏi và bộ đề tự luyện cá nhân.
## 1.3 ĐỐI TƯỢNG VÀ PHẠM VI NGHIÊN CỨU
Đối tượng nghiên cứu là quy trình quản lý câu hỏi trắc nghiệm một đáp án đúng và tổ chức thi trên ứng dụng web. Phạm vi kỹ thuật gồm giao diện React, API Laravel, dữ liệu MySQL và các dịch vụ xử lý tài liệu, sinh đề, chấm điểm, thống kê.

Hệ thống hiện tập trung vào câu hỏi trắc nghiệm chọn **một** phương án. CRUD thủ công chấp nhận 2–6 phương án và kiểm tra đúng một đáp án đúng. Bộ phân tích tài liệu thiên về mẫu A/B/C/D; không suy rộng thành hỗ trợ mọi loại câu hỏi. Bộ đề tự luyện là dữ liệu riêng của học sinh và không tham gia sổ điểm kỳ thi chính thức.

Không thấy triển khai tự đăng ký tài khoản, quên mật khẩu qua email, tự luận/chấm tay, OCR tích hợp, gọi AI sinh đề, xuất báo cáo PDF, WebSocket giám sát, ngân hàng đề chuẩn QTI/SCORM, danh mục khối lớp riêng hoặc cổng thanh toán. Đây là giới hạn phạm vi, không được mô tả như chức năng đã hoàn thành. Bảng `password_reset_tokens` tồn tại do khung Laravel nhưng không chứng minh có luồng quên mật khẩu.

## 1.4 Ý NGHĨA CỦA ĐỀ TÀI
Về học tập, đồ án vận dụng phân tích yêu cầu, mô hình hóa UML, thiết kế cơ sở dữ liệu quan hệ, phát triển API và giao diện theo vai trò. Những nghiệp vụ như giữ ổn định đề khi tải lại trang, xử lý thời hạn và kiểm tra phương án được chọn tạo điều kiện thực hành tính nhất quán dữ liệu.
Về ứng dụng, hệ thống tạo một đầu mối quản lý nội dung và kết quả kiểm tra. Khả năng nhập tài liệu giúp giảm việc nhập lại câu hỏi; ma trận đề và báo cáo hỗ trợ giáo viên tổ chức đánh giá. Các lợi ích này là mục tiêu thiết kế, chưa được định lượng bằng khảo sát người dùng hoặc thử nghiệm triển khai quy mô lớn.
## 1.5 BỐ CỤC BÁO CÁO
Báo cáo gồm bảy chương: giới thiệu đề tài; cơ sở lý luận và phương pháp nghiên cứu; tổng quan hệ thống; phân tích và thiết kế hệ thống; phân tích và thiết kế cơ sở dữ liệu; đặc tả giao diện và kiểm thử; kết luận và hướng phát triển. Phụ lục trình bày từ điển dữ liệu, danh mục API và hướng dẫn vận hành.

# CHƯƠNG 2
CƠ SỞ LÝ LUẬN VÀ PHƯƠNG PHÁP NGHIÊN CỨU
## 2.1 CƠ SỞ LÝ LUẬN
### 2.1.1 Ngân hàng câu hỏi và ma trận đề
Ngân hàng câu hỏi lưu nội dung, các phương án, đáp án đúng, lời giải và thông tin phân loại. Việc tách câu hỏi khỏi kỳ thi cho phép tái sử dụng nội dung trong nhiều đề. Ma trận đề mô tả số câu và điểm số cần lấy theo danh mục kiến thức và mức độ; hệ thống phải kiểm tra số lượng khả dụng và tránh lấy trùng cùng một câu trong một lượt.
Trong triển khai này, các mức remember, understand, apply và high_apply được dùng để phân loại câu hỏi. Tỷ lệ trả lời đúng là chỉ số thực nghiệm riêng, không đủ để khẳng định mức nhận thức của câu hỏi. Khi dùng dữ liệu thống kê để gợi ý phân loại, giáo viên vẫn cần thẩm định nội dung.
### 2.1.2 Kiến trúc ứng dụng web và phân quyền
Giao diện tiếp nhận thao tác và gửi yêu cầu tới giao diện lập trình ứng dụng (API). Máy chủ xác thực người dùng, kiểm tra quyền, xử lý nghiệp vụ và truy cập cơ sở dữ liệu. Trong dự án, giao diện là ứng dụng một trang (SPA); backend cung cấp API theo phong cách REST và phản hồi JSON.
Kiểm soát truy cập theo vai trò (RBAC) chia quyền theo admin, teacher và student. Kiểm tra vai trò cần kết hợp kiểm tra chủ sở hữu hoặc quan hệ lớp học với tài nguyên. Việc ẩn nút ở giao diện chỉ hỗ trợ thao tác, còn quyết định cho phép truy cập thuộc về máy chủ.
### 2.1.3 Mô hình hóa và dữ liệu quan hệ
Ngôn ngữ mô hình hóa thống nhất (UML) được sử dụng để mô tả các tác nhân, chức năng, tương tác, lớp và trạng thái. Sơ đồ quan hệ thực thể (ERD) thể hiện bảng, khóa và liên kết dữ liệu. Báo cáo tái sử dụng bộ sơ đồ đã có trong hồ sơ dự án và đối chiếu với cấu trúc mã nguồn hiện tại (Phạm Trọng Tính, 2026b).
### 2.1.4 Nguyên tắc chấm điểm và bảo toàn bài làm
Mỗi lựa chọn phải thuộc đúng câu hỏi và tập phương án đã cấp cho lượt thi. Thời hạn được kiểm tra ở máy chủ, đáp án được lưu trước khi chấm và lượt đã kết thúc không được chấm lại tùy ý. Giao dịch và khóa bản ghi hỗ trợ tránh cập nhật chồng chéo trong các thao tác nộp bài.
## 2.2 CÔNG NGHỆ SỬ DỤNG
Các phiên bản dưới đây được ghi theo manifests của dự án, nhằm mô tả môi trường hiện thực hóa (Phạm Trọng Tính, 2026c).

| Tầng | Thành phần theo mã nguồn | Vai trò |
| --- | --- | --- |
| Giao diện | React 19, Vite 8, Ant Design 6, React Router 7, Design System (`antdTheme.js`, `styles/*.css`) | SPA, giao diện chuẩn hóa theo vai trò, form và điều hướng đáp ứng đa thiết bị |
| Trạng thái và HTTP | Zustand, Axios, Day.js | Hồ sơ/token phía trình duyệt, gọi REST API, xử lý thời gian |
| Nội dung & Soạn thảo | DOMPurify, KaTeX, docx-preview, CodeMirror 6 (`@uiw/react-codemirror`) | Lọc HTML, hiển thị công thức, xem trước Word, soạn thảo & đồng bộ đề thi 2 chiều |
| Trực quan dữ liệu | Recharts | Phổ điểm, xu hướng và tổng quan |
| Backend | PHP từ 8.2, Laravel 12, Sanctum 4 | REST API, bearer token, middleware và ORM |
| Cơ sở dữ liệu | MySQL, Eloquent migrations | Ràng buộc quan hệ, lưu lượt thi và kết quả |
| Tài liệu/Excel | Smalot PdfParser, ZIP/DOM/XML, OmmlToLatexConverter, Maatwebsite Excel | Bóc tách PDF, DOCX (kèm công thức OMML sang LaTeX), nhập tài khoản và xuất XLSX |
| Nhiệm vụ định kỳ | Laravel Scheduler | Quét và thu lượt thi quá hạn mỗi phút |

Phiên bản ở đây lấy từ manifests và môi trường build của repository, không phải tuyên bố về phiên bản mới nhất trên thị trường. Backend có khai báo PHPWord nhưng extractor DOCX hiện dùng ZIP/DOM trực tiếp. Sanctum đang dùng personal access token, không phải JWT.

## 2.3 PHƯƠNG PHÁP NGHIÊN CỨU
Đề tài sử dụng phương pháp phân tích tài liệu và mã nguồn: đọc yêu cầu thiết kế, đối chiếu các route, controller, dịch vụ, migrations và giao diện; từ đó xây dựng đặc tả chức năng và mô hình dữ liệu. Những chức năng mới chỉ nêu trong tài liệu định hướng được phân biệt với chức năng đã hiện thực.
Phương pháp kiểm chứng dựa trên bộ kiểm thử tự động và hồ sơ rà soát của dự án. Các kết quả **90 kiểm thử và 670 assertions** ở Backend (`composer test`), cùng kiểm tra `npm run lint` (0 lỗi, 0 cảnh báo trên 46 tệp nguồn) và `npm run build` (3.606 modules) ở Frontend được ghi nhận từ kết quả chạy thực tế ngày 14/11/2026 (nâng cấp từ mốc 87 kiểm thử / 651 assertions ngày 09/11/2026). Các kịch bản cần bổ sung được nêu riêng tại Chương 6.
Về hình thức, báo cáo áp dụng quy cách của Trường Đại học Nam Cần Thơ (2016), kết hợp bố cục chuyên ngành trong báo cáo đồ án cơ sở 1 của Phạm Trọng Tính (2026a). Nội dung nghiệp vụ được viết lại cho hệ thống ngân hàng câu hỏi và thi trực tuyến.

# CHƯƠNG 3
GIỚI THIỆU TỔNG QUAN VỀ HỆ THỐNG

## 3.1 TÁC NHÂN VÀ BIÊN HỆ THỐNG

Ba tác nhân nghiệp vụ là Quản trị viên, Giáo viên và Học sinh/Sinh viên. “Người dùng” và “Người quản lý giảng dạy” trong Use Case là vai trò trừu tượng để gom các khả năng chung, không tạo thêm giá trị `users.role`. Admin được vào nhóm API giáo viên; nhóm API học sinh chỉ nhận `student`. Quyền vào route giáo viên không bảo đảm mọi truy vấn của Admin đều bỏ qua lọc sở hữu; các truy vấn sinh ma trận vẫn dùng `teacher_id` của kỳ thi.

Biên hệ thống bao gồm SPA, API, bộ phân tích tài liệu, MySQL, nơi lưu tệp và bộ lập lịch. Cơ sở dữ liệu, parser và scheduler không là tác nhân người dùng trong Use Case tổng quan. Tác nhân tương tác từ ngoài biên; lớp `User` bên trong mô hình dữ liệu lưu thông tin của họ.

## 3.2 CHỨC NĂNG DÙNG CHUNG VÀ QUẢN TRỊ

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

## 3.3 CHỨC NĂNG GIẢNG DẠY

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

## 3.4 CHỨC NĂNG HỌC SINH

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

## 3.5 CÁC QUY TẮC NGHIỆP VỤ CẦN PHÂN BIỆT

| Quy tắc | Hiện trạng | Điểm cần lưu ý |
| --- | --- | --- |
| Tài khoản và role | Kiểm tra bearer token, role ở server; tài khoản locked bị chặn tại role middleware | API hồ sơ dùng auth:sanctum riêng; token không tự bị thu hồi khi khóa/đổi mật khẩu |
| Chủ sở hữu | Nhiều thao tác lớp/câu hỏi/kỳ thi kiểm tra owner | Chọn lớp để giao đề chưa kiểm tra lớp có thuộc giáo viên |
| Kho câu hỏi | Teacher thấy public và câu của mình; đề xuất phải qua admin | DB default visibility là public, còn API tạo mới của teacher dùng private |
| Bắt đầu thi | Published, trong giờ, membership approved nếu giao lớp, mật khẩu, giới hạn lượt | `max_attempts=0` là không giới hạn; chưa chống request start đồng thời |
| Thứ tự đề | question_order và options_order lưu trong AttemptAnswer | Chỉ cố định thứ tự/ID, chưa cố định phiên bản nội dung và đáp án |
| Hạn làm bài | Ban đầu min(thời điểm bắt đầu + thời lượng, end_time) | Submit/sync/show/scheduler kiểm tra hạn; result hết hạn thu bài trước khi review |
| Chấm điểm | Một lựa chọn/câu, đúng hưởng max_score, sai/bỏ trống 0; quy đổi tổng theo thang đề | Final answers kiểm tra options_order; JOIN chấm điểm ràng buộc question_id |
| Lượt vi phạm | Chạm ngưỡng chuyển violated và chấm đáp án đã lưu | Không tự đặt tổng điểm 0; sự kiện trình duyệt không phải bằng chứng tuyệt đối về gian lận |
| Xem lại | no_review, score_only, full_review, after_closed | Result trả 422 khi vẫn đang làm; thu bài khi hết hạn/đóng kỳ thi rồi xét review_mode |
| Điểm cuối kỳ thi | highest/latest/average của các lượt hoàn tất | Khác với báo cáo thống kê hiện tính theo tất cả lượt |
| Xóa dữ liệu | Chặn xóa nhiều đối tượng đã có dữ liệu; câu đã dùng chuyển inactive | Sửa câu đã dùng giữ nguyên số lượng và ID options; nội dung chưa có snapshot; reset lượt là xóa vật lý |

## 3.6 QUY TRÌNH NGHIỆP VỤ TỔNG QUÁT
Quản trị viên cấp tài khoản và danh mục môn học. Giáo viên tổ chức lớp, xây dựng câu hỏi, nhập tài liệu hoặc chọn câu từ ngân hàng được phép sử dụng. Sau khi thiết lập thời gian, cách lấy câu và chính sách xem lại, giáo viên phát hành kỳ thi cho đối tượng phù hợp.
Học sinh tham gia lớp theo mã, được duyệt khi lớp yêu cầu, sau đó truy cập kỳ thi. Máy chủ tạo lượt thi hoặc khôi phục lượt đang làm, trả câu hỏi theo thứ tự đã lưu. Trong quá trình làm bài, giao diện gửi đáp án để lưu; khi nộp hoặc hết hạn, hệ thống chấm điểm theo dữ liệu hợp lệ.
Giáo viên theo dõi kết quả và sổ điểm, xem phản hồi để điều chỉnh nội dung. Học sinh xem kết quả theo chính sách của kỳ thi, ôn tập câu sai hoặc tự luyện bằng bộ đề riêng. Quy trình tự luyện phục vụ tự học và được tách khỏi sổ điểm kỳ thi chính thức.

# CHƯƠNG 4
PHÂN TÍCH VÀ THIẾT KẾ HỆ THỐNG
## 4.1 KIẾN TRÚC VÀ CÁC DỊCH VỤ NGHIỆP VỤ

### 4.1.1 Kiến trúc ứng dụng

Frontend gọi Axios có base URL `/api`; interceptor gắn bearer token từ localStorage và xử lý 401. Zustand giữ trạng thái người dùng. Router và RoleGuard điều hướng theo vai trò nhưng không thay thế phân quyền server. Backend tổ chức Controller → Service → Eloquent Model; một phần nghiệp vụ quản lý vẫn nằm trực tiếp trong controller. Không thấy một tầng Repository hoặc hệ thống Policy tập trung riêng cho toàn dự án.

Sanctum lưu token đã băm trong `personal_access_tokens`; token rõ được trả khi đăng nhập và được client lưu. Đăng xuất xóa token hiện tại. Lịch thu bài nằm ở `routes/console.php`; parser chạy trực tiếp trong request HTTP, chưa đưa tác vụ đọc tài liệu vào queue.

`MathContent` chuyển LaTeX bằng KaTeX rồi gọi DOMPurify trước `dangerouslySetInnerHTML`. Phải duy trì khâu lọc này khi mở rộng cách hiển thị câu nhập từ tệp. Token trong localStorage khiến chất lượng chống XSS của toàn bộ giao diện đặc biệt quan trọng; đây là hệ quả thiết kế, không phải kết luận đã phát hiện XSS.

### 4.1.2 Bóc tách DOCX/PDF và công thức

DOCX được đọc như ZIP; các XML tài liệu/styles/relationships được phân tích, lần lượt duyệt đoạn và bảng để giữ thứ tự. Extractor lấy hình nhúng, nhận tín hiệu gạch chân/màu/highlight, theo dõi vùng in đậm và chuyển các cấu trúc OMML được hỗ trợ sang LaTeX. Bộ chuyển OMML hiện có xử lý phân số, mũ/chỉ số, căn, ngoặc và hàm cùng một số ký hiệu Unicode; không chứng minh bao phủ toàn bộ đặc tả công thức Word.

PDF được đọc theo trang qua Smalot, trả các block có `source_page`. PDF không có lớp văn bản trả lỗi yêu cầu OCR bên ngoài. Không có pipeline OCR ảnh scan, nhận dạng hình học trang hay trích xuất công thức PDF tương đương OMML từ Word.

`QuestionTextParser` nhận dạng tiêu đề câu, các phương án, đáp án đánh dấu và bảng đáp án; báo thiếu/trùng/rỗng/xung đột để người dùng sửa. Bộ nhận diện có thể cấu hình qua `config/document_parser.php`. `source_page` nằm trong dữ liệu bản nháp; khi confirm, bảng `questions` không có cột source_page nên không bảo toàn riêng metadata này ở ngân hàng đã nhập.

File gốc của luồng giáo viên đang lưu trên public disk, trả `file_url` để xem trước. Cần chuyển nguồn đề có đáp án sang cơ chế tải có kiểm tra quyền nếu dùng trong thi thật. Nút xác nhận phía UI không thay thế validation server: confirm kiểm tra draft dưới khóa và yêu cầu mỗi câu có đúng một đáp án đúng; gửi lặp trả 422.

### 4.1.3 Sinh đề theo ma trận

Mỗi dòng ma trận chứa `(category_id, difficulty, question_count, score_per_question)`. Danh mục cha mở rộng thành tập gồm chính nó và các hậu duệ. Câu đủ điều kiện phải active, đúng mức độ và được `usableBy(ownerId)` cho phép. Thuật toán ưu tiên nhánh hẹp trước nhánh rộng, tiếp đến số câu khả dụng và vị trí dòng ban đầu; các ID đã dùng bị loại ở dòng sau.

`checkAvailability()` mô phỏng giữ chỗ ID để tránh đếm trùng cha–con. `pick()` rút ngẫu nhiên, loại `usedIds` và trả kết quả theo thứ tự dòng gốc. Sau đó AttemptService mới đảo câu nếu được cấu hình. Nếu thiếu câu tại thời điểm khởi tạo, exception làm rollback transaction tạo lượt. Hiệu quả của cách mở rộng cây phụ thuộc dữ liệu danh mục không có chu kỳ; code hiện chưa bảo vệ đầy đủ vấn đề đã ghi nhận.

### 4.1.4 Lưu đáp án, thời gian và chấm điểm

Giao diện giữ đáp án/cờ hiện tại trong refs/state, lưu localStorage để khôi phục, debounce đồng bộ khoảng 2 giây, thử lại các thay đổi chưa đồng bộ theo nhịp 5 giây. Phòng thi lấy trạng thái từ server theo nhịp 15 giây để phát hiện thu bài/cộng giờ. Các chu kỳ này không phải SLA: chúng phụ thuộc trình duyệt, kết nối và thời gian xử lý.

Khi bắt đầu, `expires_at = min(started_at + duration_minutes, end_time)`. Sync dùng transaction, khóa exam rồi attempt, kiểm tra chủ sở hữu, trạng thái, hạn cộng grace và option trong options_order. `GradingService::grade()` khóa attempt và tránh chấm lại lượt đã kết thúc. Submit cũng khóa exam rồi attempt, kiểm tra hạn cộng grace và trạng thái đóng; quá hạn bỏ toàn bộ answers trong request, chuyển auto_submitted theo đáp án đã lưu. Trong hạn, grade chỉ ghi lựa chọn thuộc options_order; JOIN kiểm tra thêm question_id. Giá trị grace lấy từ SystemSetting, fallback config/exam.php (10 giây), tránh tạo cấu hình song song.

Với từng câu i có điểm tối đa wᵢ, điểm thô nhận được là wᵢ nếu chọn đúng, ngược lại 0. Điểm quy đổi: **round((tổng điểm đạt / tổng điểm tối đa) × total_score_scale, 2)**; nếu tổng tối đa bằng 0 thì kết quả là 0. Không chấm điểm âm hoặc chấm nhiều lựa chọn. Trên MySQL việc chấm dùng UPDATE JOIN; đáp án chuẩn được đọc từ bảng hiện hành, chưa có snapshot đáp án theo lượt.

Scheduler mỗi phút tìm `in_progress` có `expires_at < now − grace_period_seconds`, gọi grade với auto_submitted. Việc quét định kỳ có độ trễ; không được dựa vào scheduler để thay thế kiểm tra hạn ngay tại API nhận đáp án. `show()` cũng có thể thu bài quá hạn. `start()` gặp lượt cũ hết hạn dùng `isExpired()` mà không áp dụng grace giống sync/show; cần thống nhất quy tắc.

### 4.1.5 Thống kê và sổ điểm

Tổng quan kỳ thi và histogram hiện dựa trên **lượt thi hoàn tất**, gồm submitted, auto_submitted và violated. Trung bình, min/max, trung vị và độ lệch chuẩn được tính từ các điểm lượt thi; phương sai chia cho số lượt N. Không được chú thích các số này là thống kê theo học sinh duy nhất khi cho thi nhiều lần.

Độ dễ thực nghiệm của câu q: **p(q) = số lượt trả lời đúng q / số lượt hoàn tất thực sự có q**. p càng cao nghĩa là tỷ lệ làm đúng càng cao. Độ phân biệt D lấy nhóm top/bottom khoảng 27% theo điểm toàn kỳ thi, rồi tính p_top(q) − p_bottom(q). Mẫu số mỗi nhóm chỉ gồm các lượt thực sự có câu q. Nếu một nhóm không có q, thành phần p của nhóm đó quy ước bằng 0 để tránh chia 0; cần thận trọng khi diễn giải mẫu nhỏ/thiếu nhóm. not_started_count trừ số student_id duy nhất đã bắt đầu, completed_students_count đếm học sinh hoàn tất; completed_count vẫn đếm lượt.

Đồng bộ mức độ dùng ngưỡng p ≥ 0,85 → remember; p ≥ 0,60 → understand; p ≥ 0,35 → apply; còn lại high_apply, mặc định tối thiểu 5 lượt có câu. Đây là heuristic của code, **không chứng minh mức nhận thức của câu hỏi chỉ từ tỷ lệ đúng**. Hướng hoàn thiện là tách trường mức nhận thức do giáo viên gán với chỉ số độ khó thực nghiệm.

Sổ điểm lấy từng học sinh approved và kỳ thi published/closed của lớp. Điểm một kỳ thi chọn cao nhất, mới nhất hoặc trung bình lượt hoàn tất. Trung bình các bài đã làm chuẩn hóa về thang 10; trung bình tích lũy tính thêm 0 cho kỳ thi đã đóng nhưng chưa có điểm. Xuất bảng điểm kỳ thi liệt kê từng lượt, còn xuất sổ điểm lớp là bảng tổng hợp; không dùng hai tệp như cùng một ý nghĩa.

## 4.2 ĐẶC TẢ CÁC TRƯỜNG HỢP SỬ DỤNG
Mỗi đặc tả ghi rõ tác nhân, điều kiện thực hiện, luồng chính, luồng thay thế và ngoại lệ. Các mã UC01–UC26 được sử dụng thống nhất với bảng chức năng tại Chương 3. Hậu điều kiện phân biệt kết quả khi thành công và bảo đảm tối thiểu khi thao tác thất bại.

### 4.2.1 UC01 – Xác thực tài khoản

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Xác thực tài khoản / UC01 |
| Mô tả | Cấp phiên truy cập theo vai trò hoặc kết thúc phiên hiện tại. |
| Tác nhân (chính / hỗ trợ) | Chính: Người dùng: admin, teacher, student.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Cao |
| Sự kiện kích hoạt | Người dùng cần vào hệ thống hoặc đăng xuất. |
| Tiền điều kiện | Đăng nhập: tài khoản đã được cấp; đăng xuất: có token hợp lệ. |
| Hậu điều kiện | Khi thành công: Đăng nhập tạo personal access token và trạng thái client; đăng xuất xóa token hiện tại.<br>Bảo đảm tối thiểu: Đăng nhập lỗi không cấp token mới; tài khoản và dữ liệu nghiệp vụ không đổi. |
| Luồng chính | 1. Nhập email/mật khẩu. 2. Server kiểm tra hash và status. 3. Cấp token cùng hồ sơ. 4. Client chuyển dashboard theo role. |
| Luồng thay thế | 1a. Đăng xuất: gọi logout, thu hồi token hiện tại, xóa trạng thái client. /me đọc lại hồ sơ bằng token. |
| Luồng ngoại lệ | 1e. Thông tin sai: 422; locked: 403; token không hợp lệ: 401. |


### 4.2.2 UC02 – Quản lý hồ sơ cá nhân

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Quản lý hồ sơ cá nhân / UC02 |
| Mô tả | Cập nhật thông tin cá nhân và mật khẩu truy cập. |
| Tác nhân (chính / hỗ trợ) | Chính: Người dùng đã xác thực.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Trung bình |
| Sự kiện kích hoạt | Người dùng mở Hồ sơ và chọn cập nhật. |
| Tiền điều kiện | Token hợp lệ; đổi mật khẩu phải có mật khẩu hiện tại. |
| Hậu điều kiện | Khi thành công: Họ tên/avatar URL hoặc password hash được cập nhật.<br>Bảo đảm tối thiểu: Validation lỗi không cập nhật dữ liệu; token khác chưa bị thu hồi tự động khi đổi mật khẩu. |
| Luồng chính | 1. Mở hồ sơ. 2. Nhập thay đổi. 3. Server kiểm tra trường. 4. Lưu và trả hồ sơ cập nhật. |
| Luồng thay thế | 2a. Đổi mật khẩu: nhập mật khẩu cũ, mới và xác nhận; server kiểm tra trước khi lưu. |
| Luồng ngoại lệ | 2e. Thiếu họ tên, URL quá dài, mật khẩu cũ sai, mật khẩu mới không khớp hoặc ngắn: 422. |


### 4.2.3 UC03 – Theo dõi tổng quan

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Theo dõi tổng quan / UC03 |
| Mô tả | Cung cấp các số liệu và công việc cần chú ý theo vai trò. |
| Tác nhân (chính / hỗ trợ) | Chính: Admin, giáo viên hoặc học sinh.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Trung bình |
| Sự kiện kích hoạt | Mở dashboard sau đăng nhập hoặc điều hướng về tổng quan. |
| Tiền điều kiện | Có token và role được phép vào dashboard tương ứng. |
| Hậu điều kiện | Khi thành công: Hiển thị dữ liệu tổng hợp, không làm thay đổi bài thi.<br>Bảo đảm tối thiểu: Không có thay đổi nghiệp vụ từ thao tác chỉ đọc; giao diện báo lỗi tải dữ liệu. |
| Luồng chính | 1. Client gọi dashboard đúng role. 2. Server truy vấn dữ liệu theo phạm vi. 3. Trả thống kê và danh sách. 4. UI hiển thị biểu đồ/thẻ. |
| Luồng thay thế | 3a. Giáo viên có lối tắt duyệt thành viên/phản hồi; các thao tác ghi thuộc UC10/UC19. Học sinh no_review không được đưa điểm đó vào biểu đồ. |
| Luồng ngoại lệ | 3e. 401/403; lỗi truy vấn hoặc mạng. |


### 4.2.4 UC04 – Quản lý người dùng

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Quản lý người dùng / UC04 |
| Mô tả | Cấp và quản trị tài khoản sử dụng hệ thống. |
| Tác nhân (chính / hỗ trợ) | Chính: Admin.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Cao |
| Sự kiện kích hoạt | Admin cần thêm, điều chỉnh, khóa hoặc nhập danh sách tài khoản. |
| Tiền điều kiện | Đăng nhập với role admin; tài khoản đích tồn tại khi cập nhật. |
| Hậu điều kiện | Khi thành công: Tài khoản được tạo/cập nhật hoặc đổi trạng thái; kết quả import báo số thành công và lỗi dòng.<br>Bảo đảm tối thiểu: CRUD validation lỗi không lưu; import có thể bỏ qua dòng lỗi và vẫn lưu dòng hợp lệ. Bảo vệ admin cuối chưa áp dụng đồng đều. |
| Luồng chính | 1. Tìm/lọc tài khoản. 2. Chọn thêm hoặc sửa. 3. Nhập thông tin. 4. Server kiểm tra và lưu. 5. Tải lại danh sách. |
| Luồng thay thế | 2a. Khóa đơn/hàng loạt; đặt lại mật khẩu; tải mẫu và nhập XLSX/XLS/CSV. Không có endpoint xóa tài khoản. |
| Luồng ngoại lệ | 2e. Email/MSSV trùng, dữ liệu thiếu, file sai loại/quá giới hạn, thao tác khóa admin cuối qua toggleStatus. |


### 4.2.5 UC05 – Quản lý môn học

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Quản lý môn học / UC05 |
| Mô tả | Tổ chức danh mục môn dùng chung cho lớp, câu hỏi và kỳ thi. |
| Tác nhân (chính / hỗ trợ) | Chính: Admin; người dùng xác thực có thể đọc danh mục chung.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Trung bình |
| Sự kiện kích hoạt | Cần tạo/sửa/xóa hoặc tra cứu môn. |
| Tiền điều kiện | Quyền admin cho ghi; môn tồn tại cho sửa/xóa. |
| Hậu điều kiện | Khi thành công: Môn được lưu hoặc xóa khi không còn phụ thuộc.<br>Bảo đảm tối thiểu: Không xóa hoặc cập nhật khi kiểm tra không đạt. |
| Luồng chính | 1. Xem danh sách. 2. Nhập code/name/description. 3. Validate mã duy nhất. 4. Lưu và hiển thị kết quả. |
| Luồng thay thế | 2a. Xóa: đếm lớp, danh mục câu và kỳ thi; chỉ xóa nếu cả ba đều rỗng. Đọc chung qua /subjects. |
| Luồng ngoại lệ | 2e. Mã trùng, trường thiếu: 422; môn còn dữ liệu: 422. |


### 4.2.6 UC06 – Kiểm duyệt kho chung

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Kiểm duyệt kho chung / UC06 |
| Mô tả | Quyết định đưa câu giáo viên đề xuất vào ngân hàng chung. |
| Tác nhân (chính / hỗ trợ) | Chính: Admin.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Trung bình |
| Sự kiện kích hoạt | Có câu pending_public cần xem xét. |
| Tiền điều kiện | Admin có quyền; câu được chọn tồn tại. |
| Hậu điều kiện | Khi thành công: Duyệt đặt visibility=public; từ chối đặt private.<br>Bảo đảm tối thiểu: Thao tác lỗi không hoàn tất cập nhật. reason được validate nhưng hiện chưa được lưu vào một trường lịch sử riêng. |
| Luồng chính | 1. Xem danh sách chờ. 2. Đọc nội dung và đáp án. 3. Chọn duyệt. 4. Server cập nhật phạm vi. |
| Luồng thay thế | 3a. Từ chối đưa về private. UI làm việc trên danh sách pending, nhưng endpoint hiện chưa cưỡng chế trạng thái đầu vào pending. |
| Luồng ngoại lệ | 3e. Không có quyền hoặc câu không tồn tại; reason nếu gửi quá dài bị validation. |


### 4.2.7 UC07 – Điều phối lớp và kỳ thi

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Điều phối lớp và kỳ thi / UC07 |
| Mô tả | Điều chuyển lớp hoặc đóng kỳ thi khẩn cấp. |
| Tác nhân (chính / hỗ trợ) | Chính: Admin.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Trung bình |
| Sự kiện kích hoạt | Cần đổi người phụ trách hoặc dừng kỳ thi. |
| Tiền điều kiện | Admin đăng nhập; lớp/kỳ thi tồn tại; người nhận lớp có role teacher/admin. |
| Hậu điều kiện | Khi thành công: teacher_id của lớp đổi hoặc kỳ thi closed và các lượt đang làm được chấm.<br>Bảo đảm tối thiểu: Lỗi transaction đóng kỳ thi làm rollback phần cập nhật DB; không có audit đầy đủ cho thao tác. |
| Luồng chính | 1. Tra cứu lớp. 2. Chọn chuyển giáo viên phụ trách. 3. Server kiểm tra đối tượng. 4. Cập nhật và trả xác nhận. |
| Luồng thay thế | 2a. Đóng khẩn qua API: GradingService khóa kỳ thi, đặt closed và thu các lượt in_progress trong transaction; chưa có nút riêng gọi API này trên AdminSystemPage. Admin có thể dùng chức năng đóng tại phân hệ giáo viên. Đổi giáo viên lớp không tự chuyển chủ sở hữu mọi kỳ thi cũ. |
| Luồng ngoại lệ | 2e. Người nhận lớp sai role, đối tượng không tồn tại, thiếu quyền hoặc lỗi DB. |


### 4.2.8 UC08 – Tra cứu nhật ký tổng hợp

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Tra cứu nhật ký tổng hợp / UC08 |
| Mô tả | Xem các sự kiện vi phạm, nhập tài liệu và báo lỗi. |
| Tác nhân (chính / hỗ trợ) | Chính: Admin.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Trung bình |
| Sự kiện kích hoạt | Admin cần kiểm tra hoạt động gần đây. |
| Tiền điều kiện | Token admin hợp lệ. |
| Hậu điều kiện | Khi thành công: Hiển thị danh sách tổng hợp, không ghi sự kiện mới.<br>Bảo đảm tối thiểu: Không thay đổi dữ liệu nguồn. |
| Luồng chính | 1. Chọn loại all/cheat/import/feedback. 2. Server lấy tối đa 50 bản ghi mỗi nguồn. 3. Gộp/sắp theo thời gian. 4. Cắt theo per_page và trả kết quả. |
| Luồng thay thế | 2a. Chỉ xem một nguồn; trả các số đếm từng nguồn. Không có phân trang page đầy đủ trên dữ liệu gộp. |
| Luồng ngoại lệ | 2e. Thiếu quyền, lỗi tải dữ liệu. |


### 4.2.9 UC09 – Cấu hình hệ thống

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Cấu hình hệ thống / UC09 |
| Mô tả | Điều chỉnh các tham số được SystemSetting hỗ trợ. |
| Tác nhân (chính / hỗ trợ) | Chính: Admin.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Trung bình |
| Sự kiện kích hoạt | Admin mở tab cấu hình và lưu giá trị mới. |
| Tiền điều kiện | Quyền admin; khóa cấu hình thuộc tập DEFAULTS. |
| Hậu điều kiện | Khi thành công: Giá trị cấu hình lưu key/value và cache được làm mới.<br>Bảo đảm tối thiểu: Validation lỗi không lưu. setMany chưa bọc cả nhóm trong transaction, không khẳng định rollback toàn nhóm nếu lỗi giữa chừng. |
| Luồng chính | 1. Đọc cấu hình hiện có cùng mặc định. 2. Chỉnh giá trị. 3. Validate phạm vi/kiểu. 4. setMany lưu và xóa cache. |
| Luồng thay thế | 3a. Không có giá trị lưu thì dùng mặc định; khóa không hỗ trợ không được setMany ghi. |
| Luồng ngoại lệ | 3e. Giá trị ngoài giới hạn: 422; lỗi DB. |


### 4.2.10 UC10 – Quản lý lớp và thành viên

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Quản lý lớp và thành viên / UC10 |
| Mô tả | Tạo lớp, quản lý tình trạng lớp và danh sách học sinh. |
| Tác nhân (chính / hỗ trợ) | Chính: Giáo viên hoặc admin.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Cao |
| Sự kiện kích hoạt | Cần mở lớp, duyệt học sinh hoặc chỉnh thành viên. |
| Tiền điều kiện | Giáo viên sở hữu lớp hoặc admin; môn hợp lệ; tài khoản được thêm là student. |
| Hậu điều kiện | Khi thành công: Lớp/thành viên thay đổi theo thao tác hợp lệ.<br>Bảo đảm tối thiểu: Validation/quyền lỗi không đổi đối tượng; thêm danh sách có thể thành công một phần theo định danh. |
| Luồng chính | 1. Tạo lớp với môn, tên và yêu cầu duyệt. 2. Server sinh mã duy nhất. 3. Giáo viên chia sẻ mã. 4. Xem và duyệt thành viên. |
| Luồng thay thế | 2a. Thêm qua email/MSSV; pending/approved/blocked; remove xóa membership; xóa lớp chỉ khi chưa gắn đề. |
| Luồng ngoại lệ | 2e. Lớp người khác: 403; học sinh không tìm thấy được liệt kê; lớp có đề không xóa được. |


### 4.2.11 UC11 – Quản lý danh mục câu hỏi

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Quản lý danh mục câu hỏi / UC11 |
| Mô tả | Phân loại câu hỏi theo cây môn/chương/bài. |
| Tác nhân (chính / hỗ trợ) | Chính: Giáo viên hoặc admin.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Trung bình |
| Sự kiện kích hoạt | Cần tổ chức hoặc điều chỉnh cây danh mục. |
| Tiền điều kiện | Môn/cha nếu chọn tồn tại; giáo viên chỉ sửa/xóa danh mục của mình. |
| Hậu điều kiện | Khi thành công: Danh mục được tạo/đổi tên/đổi cha hoặc xóa khi rỗng.<br>Bảo đảm tối thiểu: Kiểm tra không đạt giữ nguyên. Chu kỳ nhiều nút và cha khác môn chưa được chặn đầy đủ. |
| Luồng chính | 1. Xem cây. 2. Nhập tên và môn/cha. 3. Server kiểm tra dữ liệu. 4. Lưu và nạp lại cây. |
| Luồng thay thế | 2a. Xóa danh mục rỗng; server không cho xóa khi còn câu hoặc con. |
| Luồng ngoại lệ | 2e. Cha tự trỏ chính nó bị từ chối khi update; thiếu quyền, không tồn tại, còn dữ liệu. |


### 4.2.12 UC12 – Quản lý ngân hàng câu hỏi

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Quản lý ngân hàng câu hỏi / UC12 |
| Mô tả | Soạn, phân loại, tái sử dụng và đề xuất chia sẻ câu hỏi. |
| Tác nhân (chính / hỗ trợ) | Chính: Giáo viên hoặc admin.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Cao |
| Sự kiện kích hoạt | Giáo viên cần câu cho đề thi hoặc cập nhật kho. |
| Tiền điều kiện | Teacher được xem public và câu của mình; sửa/xóa câu do mình tạo; admin được phép rộng hơn. |
| Hậu điều kiện | Khi thành công: Câu/options được lưu, nhân bản hoặc thay đổi phạm vi/trạng thái.<br>Bảo đảm tối thiểu: Validation lỗi không lưu; lỗi trong CRUD transaction rollback. Sửa câu đã dùng giữ số lượng và ID options; không thay selected_option_id/options_order. Chưa lưu phiên bản nội dung. |
| Luồng chính | 1. Chọn danh mục. 2. Nhập nội dung, mức độ, giải thích, tags và 2–6 phương án. 3. Chọn đúng một đáp án đúng. 4. Server lưu transaction. |
| Luồng thay thế | 2a. Tìm/lọc; nhân bản về private; request-public/withdraw; bulk; xóa câu đã dùng chuyển inactive. |
| Luồng ngoại lệ | 2e. Thiếu nội dung, không đúng một đáp án đúng, thiếu quyền hoặc câu không tồn tại. |


### 4.2.13 UC13 – Nhập ngân hàng từ tài liệu

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Nhập ngân hàng từ tài liệu / UC13 |
| Mô tả | Chuyển DOCX/PDF có cấu trúc sang câu hỏi có thể hiệu chỉnh. |
| Tác nhân (chính / hỗ trợ) | Chính: Giáo viên hoặc admin.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Cao |
| Sự kiện kích hoạt | Người dùng chọn tài liệu để nhập. |
| Tiền điều kiện | Có quyền; file DOCX/PDF trong giới hạn; danh mục tồn tại khi xác nhận. |
| Hậu điều kiện | Khi thành công: Bản nháp được lưu hoặc câu/options được tạo và import thành completed.<br>Bảo đảm tối thiểu: Lỗi parse được ghi failed; chưa tạo câu. Lỗi transaction confirm rollback DB. Kiểm tra draft dưới lock và đúng một đáp án đúng/câu; confirm lặp trả 422. |
| Luồng chính | 1. Upload. 2. Extract blocks (kèm OMML sang LaTeX, bảng đáp án, dời ảnh neo đầu dòng tiêu đề) và parse (tách câu, đáp án, lời giải, ngữ cảnh dùng chung). 3. Rà soát trên giao diện Split-Screen đồng bộ 2 chiều (thẻ câu hỏi `ExamReviewCard` bên trái + trình soạn thảo văn bản cấu trúc CodeMirror 6 `ExamTextEditor` bên phải + `Drawer` xem file gốc). 4. Sửa nội dung/chuẩn hóa số thứ tự, click chọn đáp án đúng và gán danh mục/mức độ. 5. Xác nhận. 6. Lưu câu/options trong transaction. |
| Luồng thay thế | 3a. Lưu nháp và mở lại; xóa bản nhập; UC14 mở rộng khi chọn tạo kỳ thi tại điểm Xác nhận bản nhập. |
| Luồng ngoại lệ | 3e. File hỏng, PDF không text, sai định dạng, thiếu dữ liệu xác nhận, không sở hữu bản nhập. |


### 4.2.14 UC14 – Tạo kỳ thi từ bản nhập

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Tạo kỳ thi từ bản nhập / UC14 |
| Mô tả | Tạo ngay một đề fixed từ các câu vừa xác nhận. |
| Tác nhân (chính / hỗ trợ) | Chính: Người xác nhận bản nhập: giáo viên hoặc admin.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Cao |
| Sự kiện kích hoạt | Tại UC13, người dùng chọn tùy chọn tạo kỳ thi. |
| Tiền điều kiện | Dữ liệu câu nhập hợp lệ theo validator hiện có; thông tin kỳ thi được gửi kèm. |
| Hậu điều kiện | Khi thành công: Đề fixed published được tạo, gắn các câu vừa nhập và lớp tùy chọn.<br>Bảo đảm tối thiểu: Validation không tạo kỳ thi; lỗi DB rollback nhóm tạo câu/đề. Quyền lớp vẫn thiếu kiểm tra. |
| Luồng chính | 1. Nhập tên, môn, thời lượng, lịch và lớp tùy chọn. 2. Xác nhận bản nhập. 3. Tạo câu, kỳ thi, liên kết và điểm mỗi câu trong cùng transaction. 4. Trả exam. |
| Luồng thay thế | 3a. Không chọn tùy chọn: UC13 vẫn hoàn tất nhập ngân hàng mà không có exam. |
| Luồng ngoại lệ | 3e. Lịch không hợp lệ, thiếu thuộc tính kỳ thi, đối tượng liên kết không tồn tại, lỗi DB. |


### 4.2.15 UC15 – Thiết lập và phát hành kỳ thi

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Thiết lập và phát hành kỳ thi / UC15 |
| Mô tả | Xây dựng cấu hình đề, nguồn câu và chính sách tổ chức thi. |
| Tác nhân (chính / hỗ trợ) | Chính: Giáo viên hoặc admin.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Cao |
| Sự kiện kích hoạt | Cần tạo kỳ thi mới hoặc chỉnh/phát hành kỳ thi hiện có. |
| Tiền điều kiện | Giáo viên sở hữu kỳ thi hoặc admin; dữ liệu môn, câu và ma trận tồn tại. |
| Hậu điều kiện | Khi thành công: Đề được lưu nháp, cập nhật hoặc published/closed theo thao tác.<br>Bảo đảm tối thiểu: Mỗi endpoint transaction bảo vệ phần ghi tương ứng; luồng tạo nháp rồi lưu câu là nhiều request, lỗi bước sau có thể để lại nháp. publish chưa chặn closed. |
| Luồng chính | 1. Tạo nháp với lịch/thời lượng/chính sách. 2. Chọn fixed hoặc matrix. 3. Lưu câu/ma trận. 4. Xem thử. 5. Phát hành khi có đủ cấu hình. |
| Luồng thay thế | 3a. Nhân bản tạo nháp mới; đóng đề thu các lượt; đã có attempt chỉ cho sửa một số thông tin, không sửa danh sách câu/ma trận; preview không lưu lượt. |
| Luồng ngoại lệ | 3e. Thiếu câu, ma trận thiếu nguồn, lịch sai, không sở hữu, xóa đề có lượt bị chặn. |


### 4.2.16 UC16 – Giám sát và can thiệp lượt thi

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Giám sát và can thiệp lượt thi / UC16 |
| Mô tả | Theo dõi bài đang làm và xử lý sự cố ca thi. |
| Tác nhân (chính / hỗ trợ) | Chính: Giáo viên phụ trách kỳ thi hoặc admin.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Cao |
| Sự kiện kích hoạt | Mở báo cáo/giám sát hoặc cần hỗ trợ một lượt thi. |
| Tiền điều kiện | Có quyền kỳ thi; lượt thuộc đúng kỳ thi; cộng giờ/thu cưỡng chế đòi lượt in_progress. |
| Hậu điều kiện | Khi thành công: Hiển thị snapshot hoặc cập nhật expires_at, chấm/nộp, xóa lượt lỗi.<br>Bảo đảm tối thiểu: Lỗi kiểm tra không can thiệp; reset thành công là xóa thật và cascade answers/logs. Cần audit và chính sách gia hạn. |
| Luồng chính | 1. Nạp monitor. 2. Chọn học sinh. 3. Chọn cộng giờ hoặc thu bài. 4. Server kiểm tra quyền/trạng thái. 5. Làm mới dữ liệu. |
| Luồng thay thế | 3a. Thu với as_violated; reset xóa lượt và đánh lại số thứ tự còn lại. Chỉ đọc không làm thay đổi dữ liệu. |
| Luồng ngoại lệ | 3e. Không đúng kỳ thi/quyền, phút ngoài 1–60, lượt đã kết thúc. |


### 4.2.17 UC17 – Phân tích kết quả kỳ thi

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Phân tích kết quả kỳ thi / UC17 |
| Mô tả | Cung cấp tổng quan, phân bố điểm và chỉ số câu hỏi. |
| Tác nhân (chính / hỗ trợ) | Chính: Giáo viên phụ trách hoặc admin.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Trung bình |
| Sự kiện kích hoạt | Cần đánh giá kỳ thi, xuất điểm hoặc xem chất lượng câu. |
| Tiền điều kiện | Có quyền kỳ thi; chỉ số chi tiết cần các lượt hoàn tất. |
| Hậu điều kiện | Khi thành công: Báo cáo hiển thị hoặc XLSX được tải; đồng bộ mức độ chỉ sửa câu trong phạm vi cho phép.<br>Bảo đảm tối thiểu: Đọc/xuất không đổi DB; syncDifficulty có thể cập nhật từng câu, chưa là transaction chung. Mẫu số D và số chưa thi đã sửa vấn đề đã ghi nhận; nhóm không có câu dùng p=0, cần lưu ý thiếu mẫu. |
| Luồng chính | 1. Mở báo cáo. 2. Server tổng hợp lượt/điểm. 3. Xem histogram, p/D và phương án nhiễu. 4. Xuất bảng điểm nếu cần. |
| Luồng thay thế | 3a. Đồng bộ mức độ từ p với ngưỡng mẫu; xem chi tiết từng lượt; thay mức độ thủ công. |
| Luồng ngoại lệ | 3e. Thiếu quyền; lỗi mạng; không đủ mẫu để đồng bộ thì bỏ qua câu. |


### 4.2.18 UC18 – Quản lý sổ điểm lớp

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Quản lý sổ điểm lớp / UC18 |
| Mô tả | Tổng hợp điểm một học sinh theo các kỳ thi đã giao cho lớp. |
| Tác nhân (chính / hỗ trợ) | Chính: Giáo viên phụ trách lớp hoặc admin.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Trung bình |
| Sự kiện kích hoạt | Mở sổ điểm hoặc yêu cầu xuất Excel. |
| Tiền điều kiện | Có quyền lớp; thành viên được tính là approved. |
| Hậu điều kiện | Khi thành công: Bảng học sinh × kỳ thi và số liệu trung bình được hiển thị/tải.<br>Bảo đảm tối thiểu: Thao tác chỉ đọc không ghi lại điểm hoặc sửa lượt thi. |
| Luồng chính | 1. Lấy lớp và kỳ thi published/closed. 2. Lấy các lượt của thành viên. 3. Resolve highest/latest/average. 4. Chuẩn hóa trung bình về thang 10. 5. Hiển thị. |
| Luồng thay thế | 3a. Xuất XLSX; kỳ thi đã đóng chưa có điểm đóng góp 0 cho cumulative_average. Không có điểm và chưa đóng không tự tính 0 vào average. |
| Luồng ngoại lệ | 3e. Thiếu quyền hoặc lớp không tồn tại, lỗi tạo tệp. |


### 4.2.19 UC19 – Xử lý phản hồi câu hỏi

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Xử lý phản hồi câu hỏi / UC19 |
| Mô tả | Trao đổi và xử lý báo lỗi do học sinh gửi. |
| Tác nhân (chính / hỗ trợ) | Chính: Giáo viên là tác giả câu hoặc phụ trách kỳ thi; admin.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Trung bình |
| Sự kiện kích hoạt | Có phản hồi pending hoặc cần cập nhật phản hồi cũ. |
| Tiền điều kiện | Feedback tồn tại; actor có một trong các quyền liên quan. |
| Hậu điều kiện | Khi thành công: teacher_reply, status và replied_by được cập nhật.<br>Bảo đảm tối thiểu: Không cập nhật khi validation/quyền không đạt. Không tự sửa câu hỏi hay chấm lại kết quả. |
| Luồng chính | 1. Xem/lọc phản hồi. 2. Đọc nội dung. 3. Nhập trả lời. 4. Chọn pending/resolved/dismissed. 5. Server lưu. |
| Luồng thay thế | 3a. Không nhập lời trả lời mới có thể giữ nội dung cũ; học sinh đọc các phản hồi gần đây ở dashboard. |
| Luồng ngoại lệ | 3e. Thiếu quyền, trạng thái không hợp lệ, lời trả lời quá dài. |


### 4.2.20 UC20 – Tham gia lớp học

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Tham gia lớp học / UC20 |
| Mô tả | Gửi yêu cầu hoặc trở thành thành viên thông qua mã lớp. |
| Tác nhân (chính / hỗ trợ) | Chính: Học sinh.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Trung bình |
| Sự kiện kích hoạt | Học sinh nhập mã lớp nhận được từ giáo viên. |
| Tiền điều kiện | Đăng nhập student; lớp active và mã tồn tại. |
| Hậu điều kiện | Khi thành công: Tạo ClassroomMember pending hoặc approved; không tạo trùng khi đã tham gia.<br>Bảo đảm tối thiểu: Không có membership mới khi mã sai hoặc bị chặn. |
| Luồng chính | 1. Nhập mã. 2. Chuẩn hóa mã. 3. Tìm lớp đang active. 4. Kiểm tra membership. 5. Tạo theo require_approval. |
| Luồng thay thế | 2a. Đã approved trả trạng thái hiện có; đã pending thông báo chờ; đã blocked từ chối. |
| Luồng ngoại lệ | 2e. Mã không có/lớp đóng: 404; blocked: 403. |


### 4.2.21 UC21 – Tra cứu kỳ thi

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Tra cứu kỳ thi / UC21 |
| Mô tả | Tìm kỳ thi được giao hoặc tìm theo mã và xem thông tin lượt đã làm. |
| Tác nhân (chính / hỗ trợ) | Chính: Học sinh.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Trung bình |
| Sự kiện kích hoạt | Mở danh sách bài thi hoặc nhập exam_code. |
| Tiền điều kiện | Student; với đề có lớp phải là thành viên approved ít nhất một lớp được giao. |
| Hậu điều kiện | Khi thành công: Hiển thị thông tin kỳ thi và tóm tắt lượt theo review_mode.<br>Bảo đảm tối thiểu: Không tạo lượt thi hay thay đổi dữ liệu. Kỳ thi closed chưa xuất hiện đầy đủ ở danh sách. |
| Luồng chính | 1. Lấy lớp approved. 2. Tải đề published. 3. Gắn lịch sử của chính học sinh. 4. Hiển thị lịch, điểm được phép và khả năng bắt đầu. |
| Luồng thay thế | 3a. Tìm theo mã; đề không gắn lớp không yêu cầu membership. no_review ẩn điểm/số đúng trong tóm tắt. |
| Luồng ngoại lệ | 3e. Mã không tồn tại/chưa published, không thuộc lớp, lỗi truy vấn. |


### 4.2.22 UC22 – Thực hiện bài thi

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Thực hiện bài thi / UC22 |
| Mô tả | Hoàn thành một lượt trắc nghiệm có thời gian và đề cá nhân hóa. |
| Tác nhân (chính / hỗ trợ) | Chính: Học sinh.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Cao |
| Sự kiện kích hoạt | Chọn bắt đầu/tiếp tục một kỳ thi. |
| Tiền điều kiện | Published, trong cửa sổ mở, đủ quyền lớp nếu có; mật khẩu và số lượt hợp lệ khi tạo lượt mới. |
| Hậu điều kiện | Khi thành công: Lượt được tạo/khôi phục, đáp án lưu; khi nộp có trạng thái hoàn tất và điểm.<br>Bảo đảm tối thiểu: Tạo lượt lỗi rollback transaction; sync không hợp lệ không ghi lựa chọn đó; bản máy có thể còn khi mạng lỗi. vấn đề đã ghi nhận–vấn đề đã ghi nhận đã có test hồi quy; tranh chấp start đồng thời vấn đề đã ghi nhận còn cần xử lý. |
| Luồng chính | 1. Kiểm tra quyền/lịch. 2. Khôi phục hoặc tạo lượt. 3. Nhận đề đã đảo. 4. Chọn/gắn cờ và sync. 5. Nộp. 6. Server chấm và trả kết quả theo chính sách. |
| Luồng thay thế | 3a. F5 resume; mất mạng giữ bản máy và thử lại; scheduler thu quá hạn; quá ngưỡng cảnh báo thu violated; giáo viên cộng giờ/thu bài. |
| Luồng ngoại lệ | 3e. Mật khẩu sai, hết lượt, thiếu câu matrix, sai membership, đồng bộ quá hạn hoặc lựa chọn không thuộc câu. |


### 4.2.23 UC23 – Xem kết quả được phép

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Xem kết quả được phép / UC23 |
| Mô tả | Cho học sinh đọc thông tin của lượt thi theo chính sách review. |
| Tác nhân (chính / hỗ trợ) | Chính: Học sinh sở hữu lượt.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Cao |
| Sự kiện kích hoạt | Nộp bài xong hoặc mở kết quả từ lịch sử. |
| Tiền điều kiện | Owner hợp lệ; lượt đã kết thúc, hoặc đã hết hạn/đóng kỳ thi để hệ thống thu bài trước khi trả kết quả. |
| Hậu điều kiện | Khi thành công: Trả metadata, điểm và/hoặc chi tiết đúng chính sách khi đủ điều kiện.<br>Bảo đảm tối thiểu: Lượt đang làm hợp lệ không đổi và không lộ dữ liệu kết quả; lượt hết hạn được auto_submitted trước khi review. |
| Luồng chính | 1. Yêu cầu kết quả. 2. Kiểm tra owner và trạng thái; thu bài nếu hết hạn/đóng kỳ thi. 3. Xét review_mode và isClosed. 4. Hiển thị các phần được trả về. |
| Luồng thay thế | 3a. no_review ẩn điểm; score_only không có chi tiết; after_closed vẫn hiện điểm nhưng đợi đóng/quá end_time mới có chi tiết. |
| Luồng ngoại lệ | 3e. Không sở hữu: 403; không tồn tại: 404; đang làm và chưa hết hạn: 422, không trả điểm/đáp án. |


### 4.2.24 UC24 – Gửi phản hồi câu hỏi

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Gửi phản hồi câu hỏi / UC24 |
| Mô tả | Báo nội dung/đáp án có vấn đề để người phụ trách xử lý. |
| Tác nhân (chính / hỗ trợ) | Chính: Học sinh sở hữu lượt thi.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Trung bình |
| Sự kiện kích hoạt | Phát hiện vấn đề khi xem chi tiết kết quả và chọn “Báo lỗi câu này”. API còn chấp nhận gửi trong lúc làm bài nhưng chưa có thao tác UI trong phòng thi. |
| Tiền điều kiện | Question phải thực sự nằm trong attempt của học sinh; nội dung báo lỗi hợp lệ. Trên UI hiện có, chính sách review phải cho xem chi tiết để nút theo từng câu xuất hiện. |
| Hậu điều kiện | Khi thành công: QuestionFeedback pending được tạo và gắn student/question/attempt/exam.<br>Bảo đảm tối thiểu: Không có feedback mới nếu kiểm tra không đạt. |
| Luồng chính | 1. Chọn câu. 2. Nhập nội dung. 3. Server kiểm tra owner và câu thuộc lượt. 4. Lưu phản hồi. 5. Thông báo thành công. |
| Luồng thay thế | 3a. Theo dõi lời trả lời trên dashboard; giáo viên xử lý qua UC19. |
| Luồng ngoại lệ | 3e. Question ngoài lượt: 422; thiếu quyền, nội dung trống/quá 1.000 ký tự. |


### 4.2.25 UC25 – Ôn tập câu trả lời sai

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Ôn tập câu trả lời sai / UC25 |
| Mô tả | Tập hợp câu làm sai để học sinh xem lại và củng cố. |
| Tác nhân (chính / hỗ trợ) | Chính: Học sinh.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Trung bình |
| Sự kiện kích hoạt | Mở tab sổ tay câu sai. |
| Tiền điều kiện | Có lượt hoàn tất của chính học sinh, với full_review hoặc after_closed đã đóng/quá giờ. |
| Hậu điều kiện | Khi thành công: Hiển thị câu sai, tần suất, lựa chọn gần nhất và đáp án/lời giải.<br>Bảo đảm tối thiểu: Đây là truy vấn tổng hợp; không tạo bảng sổ tay hoặc sửa điểm. |
| Luồng chính | 1. Lấy lượt đã hoàn tất. 2. Lọc quyền review. 3. Lấy câu sai. 4. Gom theo question_id. 5. Hiển thị. |
| Luồng thay thế | 3a. Không có dữ liệu phù hợp trả mảng rỗng. Tham số subject_id lọc chính xác theo category.subject_id. |
| Luồng ngoại lệ | 3e. Lỗi quyền/mạng/truy vấn; nội dung câu hiện hành vẫn có thể khác lúc thi do chưa có snapshot, dù ID phương án được giữ. |


### 4.2.26 UC26 – Tự luyện bằng bộ đề cá nhân

| Thành phần | Đặc tả |
| --- | --- |
| Tên / Mã trường hợp sử dụng | Tự luyện bằng bộ đề cá nhân / UC26 |
| Mô tả | Cho học sinh tự nhập bộ câu hỏi và luyện tập riêng. |
| Tác nhân (chính / hỗ trợ) | Chính: Học sinh.<br>Hỗ trợ: Không có tác nhân hỗ trợ độc lập. |
| Mức ưu tiên | Trung bình |
| Sự kiện kích hoạt | Chọn nhập file, lưu bộ đề hoặc bắt đầu luyện bộ đã có. |
| Tiền điều kiện | Đăng nhập; chỉ dùng deck của mình; parse-file cần student_practice_enabled và file hợp lệ. |
| Hậu điều kiện | Khi thành công: Deck được lưu/xóa hoặc số lượt, best_score và last_score được cập nhật sau chấm.<br>Bảo đảm tối thiểu: Parse lỗi không tạo deck; validation lỗi không lưu. API deck trả đáp án cho chủ bộ đề và không có lịch sử từng lượt luyện độc lập. |
| Luồng chính | 1. Upload và kiểm tra câu. 2. Đặt tên và lưu deck. 3. Mở bộ đề có thể đảo. 4. Trả lời theo question_idx/label. 5. Nộp và xem kết quả thang 10. |
| Luồng thay thế | 3a. Xem/xóa deck; lỗi parse xóa file tạm; bộ đã lưu vẫn dùng được khi chỉ tắt chức năng nhập file. |
| Luồng ngoại lệ | 3e. Deck của người khác không tìm thấy theo scope, file lỗi/quá giới hạn, dữ liệu thiếu hoặc câu không có đúng một đáp án đúng. |

## 4.3 CÁC SƠ ĐỒ PHÂN TÍCH VÀ THIẾT KẾ
Bộ sơ đồ gồm các góc nhìn chức năng, cấu trúc lớp, tương tác, hoạt động, trạng thái và triển khai. Các tên lớp, dịch vụ và trạng thái tương ứng với mã nguồn; các định danh trong sơ đồ đối tượng là dữ liệu minh họa (Phạm Trọng Tính, 2026b).

### 4.3.1 Use Case dùng chung và quản trị

Người dùng là vai trò trừu tượng. Các dashboard thay đổi dữ liệu theo role; không nối đăng nhập vào mọi Use Case bằng include.

![Hình 4.1. Use Case dùng chung và quản trị](docs/bao_cao_ra_soat_2026_11_06/uml/01_uc_chung_quan_tri.png)



### 4.3.2 Use Case giảng dạy và mở rộng tạo kỳ thi từ bản nhập

UC14 mở rộng UC13 tại thời điểm xác nhận. Admin và teacher cùng thực hiện vai trò quản lý giảng dạy, với phạm vi dữ liệu theo các kiểm tra server.

![Hình 4.2. Use Case giảng dạy và mở rộng tạo kỳ thi từ bản nhập](docs/bao_cao_ra_soat_2026_11_06/uml/02_uc_giang_day.png)



### 4.3.3 Use Case học sinh

UC22 gom các bước làm bài. Scheduler và parser không nằm ngoài biên như actor nghiệp vụ.

![Hình 4.3. Use Case học sinh](docs/bao_cao_ra_soat_2026_11_06/uml/03_uc_hoc_sinh.png)



### 4.3.4 Lớp tài khoản, môn học, lớp học và cấu hình

Vai trò được biểu diễn bằng enum; ClassroomMember là lớp nối có unique theo cặp. SystemSetting độc lập với các FK nghiệp vụ.

![Hình 4.4. Lớp tài khoản, môn học, lớp học và cấu hình](docs/bao_cao_ra_soat_2026_11_06/uml/04_cd_tai_khoan_lop.png)



### 4.3.5 Lớp ngân hàng câu hỏi, nhập tài liệu và tự luyện

DocumentImport có thể bị xóa mà câu vẫn tồn tại. Các câu tự luyện lưu trong JSON của deck, không có liên kết Question.

![Hình 4.5. Lớp ngân hàng câu hỏi, nhập tài liệu và tự luyện](docs/bao_cao_ra_soat_2026_11_06/uml/05_cd_ngan_hang.png)



### 4.3.6 Lớp kỳ thi, lượt thi và câu trả lời

Một cặp học sinh–kỳ thi có thể có nhiều lượt. Lựa chọn option là tùy chọn; answer và cheat log phụ thuộc lượt thi. Các liên kết đến Subject/DocumentImport/Feedback xem đầy đủ trong ERD.

![Hình 4.6. Lớp kỳ thi, lượt thi và câu trả lời](docs/bao_cao_ra_soat_2026_11_06/uml/06_cd_ky_thi.png)



### 4.3.7 Các lớp dịch vụ và phụ thuộc xử lý

Các tên operation lấy từ code. Controller điều phối extractor và parser; không tự tạo lớp/interface không tồn tại.

![Hình 4.7. Các lớp dịch vụ và phụ thuộc xử lý](docs/bao_cao_ra_soat_2026_11_06/uml/07_cd_dich_vu.png)



### 4.3.8 Đối tượng: một lượt thi đang làm với phương án đã đảo

Ví dụ giả lập cho thấy nhãn A hiển thị không nhất thiết là option có label A gốc. Các object chỉ chứa giá trị, không chứa operation.

![Hình 4.8. Đối tượng: một lượt thi đang làm với phương án đã đảo](docs/bao_cao_ra_soat_2026_11_06/uml/08_od_luot_thi.png)



### 4.3.9 Tuần tự đăng nhập

Nhánh sai thông tin và tài khoản bị khóa khác nhau; bearer token chỉ được cấp sau khi kiểm tra hợp lệ.

![Hình 4.9. Tuần tự đăng nhập](docs/bao_cao_ra_soat_2026_11_06/uml/09_sd_dang_nhap.png)



### 4.3.10 Tuần tự nhập tài liệu và xác nhận

Bản nháp được lưu trước confirm. Nhánh create_exam là tùy chọn; transaction khóa import, kiểm tra draft và đúng một đáp án đúng trước khi tạo câu/kỳ thi.

![Hình 4.10. Tuần tự nhập tài liệu và xác nhận](docs/bao_cao_ra_soat_2026_11_06/uml/10_sd_nhap_tai_lieu.png)



### 4.3.11 Tuần tự bắt đầu hoặc tiếp tục lượt thi

Resume trả đúng lượt cũ; tạo lượt mới chọn fixed/matrix và lưu thứ tự. Kiểm tra max_attempts ngoài transaction là điểm review vấn đề đã ghi nhận.

![Hình 4.11. Tuần tự bắt đầu hoặc tiếp tục lượt thi](docs/bao_cao_ra_soat_2026_11_06/uml/11_sd_bat_dau_luot_thi.png)



### 4.3.12 Tuần tự lưu đáp án và nộp bài

Mô tả luồng sau khắc phục: submit khóa exam/attempt, kiểm tra hạn cộng grace; quá hạn chỉ chấm đáp án đã lưu. Chấm điểm kiểm tra options_order và JOIN theo cả option.id lẫn question_id.

![Hình 4.12. Tuần tự lưu đáp án và nộp bài](docs/bao_cao_ra_soat_2026_11_06/uml/12_sd_luu_nop_bai.png)



### 4.3.13 Tuần tự thu bài quá hạn bằng scheduler

Quét theo lịch là trigger thời gian nội bộ. Chỉ lượt còn in_progress sau khi khóa mới được cập nhật kết quả.

![Hình 4.13. Tuần tự thu bài quá hạn bằng scheduler](docs/bao_cao_ra_soat_2026_11_06/uml/13_sd_thu_bai_tu_dong.png)



### 4.3.14 Hoạt động rút câu theo ma trận

Ưu tiên nhánh hẹp, loại ID đã lấy và phục hồi thứ tự dòng gốc. Thiếu câu gây lỗi thay vì âm thầm rút thiếu.

![Hình 4.14. Hoạt động rút câu theo ma trận](docs/bao_cao_ra_soat_2026_11_06/uml/14_ad_rut_ma_tran.png)



### 4.3.15 Trạng thái lượt thi theo triển khai

submitted, auto_submitted và violated là các trạng thái được lưu và vẫn tra cứu được. Xóa lượt không tạo trạng thái reset.

![Hình 4.15. Trạng thái lượt thi theo triển khai](docs/bao_cao_ra_soat_2026_11_06/uml/15_sm_luot_thi.png)



### 4.3.16 Trạng thái kỳ thi theo triển khai

Có đường khởi tạo published từ import và mở lại closed qua publish ở code hiện hành; thời gian đóng là điều kiện dẫn xuất.

![Hình 4.16. Trạng thái kỳ thi theo triển khai](docs/bao_cao_ra_soat_2026_11_06/uml/16_sm_ky_thi.png)



### 4.3.17 Triển khai trong môi trường phát triển

Chỉ biểu diễn cấu hình local xác định từ Vite và hướng dẫn chạy; cấu hình production nằm trong phần đề xuất.

![Hình 4.17. Triển khai trong môi trường phát triển](docs/bao_cao_ra_soat_2026_11_06/uml/17_deployment.png)

# CHƯƠNG 5
PHÂN TÍCH VÀ THIẾT KẾ CƠ SỞ DỮ LIỆU

## 5.1 PHÂN LOẠI VÀ SỐ LƯỢNG BẢNG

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

## 5.2 QUAN HỆ, KHÓA VÀ GIỚI HẠN TOÀN VẸN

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

Quan hệ phản thân không tự loại trừ chu kỳ. Chưa có CHECK/trigger bảo đảm cây danh mục không vòng, question/category cùng môn kỳ thi hay selected_option thuộc question. ERD mô tả các FK thật; các ràng buộc mong muốn được ghi riêng tại Chương 7.

## 5.3 MIỀN GIÁ TRỊ VÀ CHÍNH SÁCH XEM LẠI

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

Mục này mô tả chính xác chính sách đang lập trình: `after_closed` không có nghĩa ẩn cả điểm đến khi kết thúc. Lỗi vấn đề đã ghi nhận làm tiền điều kiện lượt hoàn tất chưa được cưỡng chế ở API result.

## 5.4 ERD VẬT LÝ

### 5.4.1 ERD tài khoản, lớp và cấu hình

Có các bảng tham chiếu Exam để thể hiện phân phối đề cho lớp. SystemSetting không có FK.

![Hình 5.1. ERD tài khoản, lớp và cấu hình](docs/bao_cao_ra_soat_2026_11_06/uml/18_erd_tai_khoan_lop.png)



### 5.4.2 ERD ngân hàng câu hỏi và nhập tài liệu

Quan hệ phản hồi giữ đầy đủ student, replier và các liên kết tùy chọn đến lượt/đề.

![Hình 5.2. ERD ngân hàng câu hỏi và nhập tài liệu](docs/bao_cao_ra_soat_2026_11_06/uml/19_erd_ngan_hang.png)



### 5.4.3 ERD tổ chức thi, bài làm và phản hồi

Các FK được hợp nhất từ migration gốc và nâng cấp. Dùng từ điển dữ liệu để đọc các cột nghiệp vụ được lược bớt trong hình.

![Hình 5.3. ERD tổ chức thi, bài làm và phản hồi](docs/bao_cao_ra_soat_2026_11_06/uml/20_erd_to_chuc_thi.png)




Từ điển chi tiết của cả 26 bảng nằm ở Phụ lục A, bao gồm cột, kiểu, null, mặc định, khóa và hành vi khi xóa. Những bảng lặp giữa các hình là cùng một bảng tham chiếu, không phải bản sao dữ liệu.

## 5.5 TỔ CHỨC VÀ TÍNH NHẤT QUÁN DỮ LIỆU
Các bảng nối tách quan hệ nhiều–nhiều giữa lớp và học sinh, đề và lớp, đề cố định và câu hỏi. Phương án được tách thành question_options; lượt thi và câu trả lời được tách thành exam_attempts và attempt_answers. Cách tổ chức này giảm việc lặp lại thông tin tài khoản, môn học và nội dung câu hỏi trong dữ liệu bài làm.
Một số cột JSON giữ cấu trúc có thứ tự, chẳng hạn thứ tự các phương án, cấu hình bản nháp và bộ câu hỏi tự luyện. Đây là lựa chọn phục vụ nghiệp vụ; không xem toàn bộ các cấu trúc JSON như dữ liệu đã chuẩn hóa hoàn toàn. Hệ thống chưa lưu bản chụp nội dung câu hỏi theo từng lượt nên việc chỉnh sửa câu đã dùng vẫn cần chính sách quản lý phiên bản.
Từ điển dữ liệu đầy đủ của 18 bảng nghiệp vụ và 8 bảng hạ tầng được trình bày trong Phụ lục A. Mô tả được tổng hợp từ migrations và models, không chứa dữ liệu cá nhân hay giá trị cấu hình bí mật.

# CHƯƠNG 6
ĐẶC TẢ GIAO DIỆN VÀ KIỂM THỬ
## 6.1 TỔ CHỨC GIAO DIỆN
Ứng dụng cung cấp các trang theo vai trò, sử dụng chung bố cục điều hướng và hồ sơ cá nhân. Phòng thi có bố cục riêng để tập trung vào câu hỏi, thời gian và trạng thái bài làm. Danh mục sau được đối chiếu từ frontend/src/router.jsx; nội dung chương này là đặc tả theo mã nguồn, không phải biên bản kiểm thử giao diện với máy chủ thật.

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

## 6.2 GIAO DIỆN DÙNG CHUNG VÀ QUẢN TRỊ
### 6.2.1 Đăng nhập và hồ sơ cá nhân
Trang đăng nhập tiếp nhận email và mật khẩu, hiển thị lỗi xác thực và chuyển đến trang tổng quan tương ứng với vai trò. Trang hồ sơ cho phép cập nhật họ tên, địa chỉ ảnh đại diện và đổi mật khẩu khi cung cấp đúng mật khẩu hiện tại. Hệ thống hiện không có màn hình tự đăng ký hoặc khôi phục mật khẩu qua email.
### 6.2.2 Quản lý người dùng và môn học
Quản trị viên tìm kiếm, lọc và phân trang danh sách tài khoản; mở biểu mẫu thêm hoặc sửa, khóa/mở khóa và đặt lại mật khẩu. Luồng nhập tài khoản sử dụng tệp bảng tính. Trang môn học quản lý danh mục chung; việc xóa phải tuân thủ ràng buộc dữ liệu liên quan.
### 6.2.3 Quản trị hệ thống
Trang quản trị tập hợp chức năng kiểm duyệt câu hỏi, điều phối giáo viên phụ trách lớp, xem nhật ký tổng hợp và cấu hình. Các thao tác cần phản hồi kết quả rõ ràng sau yêu cầu API. Chức năng đóng khẩn cấp kỳ thi hiện có API nhưng chưa có nút chuyên biệt tại trang này.
## 6.3 GIAO DIỆN GIÁO VIÊN
### 6.3.1 Lớp học và ngân hàng câu hỏi
Trang lớp học cung cấp thao tác tạo mã tham gia, quản lý thành viên, duyệt yêu cầu và xem sổ điểm. Trang ngân hàng câu hỏi hỗ trợ lọc theo nội dung, danh mục, mức độ, thẻ và phạm vi; người dùng mở biểu mẫu câu hỏi để chỉnh nội dung, phương án và lời giải, đồng thời theo dõi phản hồi.
### 6.3.2 Nhập tài liệu và tạo kỳ thi
Trang nhập tài liệu (`ImportPage.jsx`) tổ chức quá trình tải tệp `.docx`/`.pdf`, bóc tách câu hỏi (hỗ trợ công thức toán OMML sang LaTeX, bảng đáp án Word ngang/dọc, xử lý ảnh neo đầu dòng tiêu đề và tách đoạn dẫn ngữ cảnh dùng chung) và rà soát trên giao diện **Split-Screen đồng bộ hai chiều thời gian thực**: cột trái hiển thị danh sách thẻ câu hỏi tương tác (`ExamReviewCard.jsx`) kèm bảng nút số câu điều hướng nhanh, bộ lọc câu lỗi và cho phép click trực tiếp phương án A/B/C/D để đổi đáp án đúng; cột phải là trình soạn thảo văn bản cấu trúc trực tiếp trên nền CodeMirror 6 (`ExamTextEditor.jsx`) với tô màu cú pháp đề thi, tìm/thay thế, chèn nhanh mẫu công thức LaTeX, thêm câu mới và chuẩn hóa đánh lại số thứ tự `Câu 1..N` thông qua bộ đồng bộ `examTextParser.js`. Tài liệu `.docx`/`.pdf` gốc có thể mở đối chiếu bất cứ lúc nào qua ngăn kéo (`Drawer`). Bản nháp có thể lưu lại trước khi nhập chính thức, đồng thời giữ cảnh báo câu thiếu hoặc xung đột đáp án để giáo viên thẩm định.
Trang tạo/sửa kỳ thi cho phép chọn loại fixed hoặc matrix, cấu hình lịch, thời lượng, số lượt, đảo câu/phương án, chính sách xem lại và cách tổng hợp điểm. Với ma trận, kết quả kiểm tra số câu khả dụng giúp người dùng điều chỉnh yêu cầu trước khi phát hành.
### 6.3.3 Báo cáo kỳ thi
Trang báo cáo hiển thị lượt thi, tiến độ, vi phạm và các thống kê kết quả. Giáo viên có thể can thiệp theo quyền, xem chi tiết lượt thi và xuất Excel. Dữ liệu giám sát được tải lại khi người dùng làm mới hoặc thao tác; không mô tả giao diện này là hệ thống giám sát WebSocket theo thời gian thực.
## 6.4 GIAO DIỆN HỌC SINH
### 6.4.1 Tham gia lớp và tra cứu kỳ thi
Học sinh nhập mã lớp, theo dõi trạng thái thành viên và xem kỳ thi được công bố. Trang kỳ thi cung cấp thông tin lịch, thời lượng, lịch sử lượt và thao tác bắt đầu hoặc tiếp tục. Thông báo không đủ điều kiện phải phản ánh kết quả kiểm tra của API.
### 6.4.2 Phòng thi
Phòng thi hiển thị nội dung, các phương án, điều hướng câu, gắn cờ, thời gian còn lại và nút nộp bài. Lựa chọn được lưu cục bộ và đồng bộ lên máy chủ; thao tác tải lại trang phải giữ thứ tự đề và dữ liệu đã lưu. Khi kết nối gián đoạn, cần phân biệt dữ liệu đang chờ gửi với dữ liệu đã được máy chủ xác nhận.
### 6.4.3 Kết quả và tự luyện
Trang kết quả hiển thị điểm và chi tiết theo review_mode. Đáp án đúng, lời giải và chức năng phản hồi chỉ xuất hiện khi API cho phép dữ liệu tương ứng. Trang tự luyện cung cấp sổ tay câu sai và các bộ đề cá nhân nhập từ tài liệu, cùng số lượt và kết quả tự luyện đã lưu.
## 6.5 KIỂM THỬ VÀ ĐÁNH GIÁ
Kết quả dưới đây được cập nhật từ kết quả chạy kiểm thử thực tế ngày 14/11/2026 (nâng cấp từ hồ sơ ngày 09/11/2026) và đối chiếu toàn bộ luồng chấm điểm, ma trận, phân quyền, điều hướng giao diện cũng như bộ bóc tách tài liệu.

### 6.5.1 Phạm vi bộ kiểm thử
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

### 6.5.2 Truy vết kịch bản và giới hạn kiểm chứng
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

### 6.5.3 Đánh giá kết quả
Hồ sơ dự án ghi nhận backend đạt **90 kiểm thử với 670 assertions**; kiểm tra `npm run lint` (0 lỗi, 0 cảnh báo trên 46 tệp nguồn) và `npm run build` (`3.606` modules) ở frontend hoàn tất, cùng kiểm tra giao diện trên 15 route ở 3 kích thước màn hình (`1366×768`, `1024×768`, `390×768`). Các lỗi liên quan xem đáp án trước khi nộp, phương án của câu khác, nộp quá hạn, bảo toàn ID phương án, xác nhận nhập lặp, cũng như bóc tách ảnh đầu tiêu đề câu hỏi và đoạn dẫn ngữ cảnh dùng chung đã có kiểm thử tự động bảo vệ.
Chưa có số liệu độ phủ dòng/nhánh hoặc kiểm thử tải đồng thời quy mô lớn. Vì vậy, kết quả hiện có chứng minh các kịch bản đã thực hiện trong phạm vi kiểm thử, chưa đủ để kết luận hệ thống đáp ứng mọi yêu cầu của một kỳ thi chính thức.

# CHƯƠNG 7
KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN
## 7.1 KẾT QUẢ ĐẠT ĐƯỢC
Đồ án hiện thực chuỗi nghiệp vụ từ quản lý tài khoản, môn học và lớp học đến xây dựng ngân hàng câu hỏi, nhập tài liệu, tạo đề cố định hoặc ma trận, tổ chức làm bài, chấm điểm và báo cáo. Cấu trúc dữ liệu tách kỳ thi, lượt thi và câu trả lời, đồng thời giữ thứ tự đề cho từng lượt. Hệ thống giao diện theo vai trò đã được chuẩn hóa theo Design System (`design-system/exam-system/`) kết hợp trình soạn thảo đề thi đồng bộ hai chiều thời gian thực (`ExamReviewCard` + CodeMirror 6 `ExamTextEditor`) giúp tập trung chức năng và nâng cao tốc độ biên tập đề.
Các dịch vụ tách xử lý nhập tài liệu, sinh đề, chấm điểm và thống kê giúp làm rõ trách nhiệm trong mã nguồn. Bộ kiểm thử hiện có (90 bài kiểm thử, 670 assertions) và hồ sơ rà soát tạo cơ sở kiểm tra khi sửa đổi các nghiệp vụ quan trọng. Báo cáo đã tổng hợp đặc tả chức năng, sơ đồ, cấu trúc dữ liệu và các giới hạn của triển khai.
## 7.2 ƯU ĐIỂM
Hệ thống hỗ trợ tái sử dụng câu hỏi và kiểm duyệt kho chung; nhập DOCX hỗ trợ chuyển đổi công thức toán OMML sang LaTeX, đọc bảng đáp án Word ngang/dọc, xử lý ảnh neo đầu tiêu đề câu hỏi, tách đoạn dẫn ngữ cảnh dùng chung và chỉnh sửa đồng bộ hai chiều trực tiếp trên trình duyệt; đề ma trận loại trùng câu; việc lưu bài và chấm điểm dựa trên trạng thái máy chủ. Báo cáo kết quả, sổ điểm và tự luyện tạo sự liên kết giữa tổ chức đánh giá và ôn tập.
## 7.3 HẠN CHẾ
Nội dung câu hỏi và đáp án chưa có bản chụp theo lượt thi. Luồng bắt đầu đồng thời, quyền giao đề cho lớp, tính hợp lệ của cây danh mục và cách bảo vệ tệp nguồn đề cần tiếp tục hoàn thiện theo hồ sơ rà soát. Các ghi nhận vi phạm trình duyệt chỉ là tín hiệu hỗ trợ, không đủ để kết luận gian lận.
PDF quét ảnh cần OCR bên ngoài; hệ thống chưa hỗ trợ tự luận/chấm tay, giám sát đẩy hoặc sinh đề bằng AI. Thống kê mẫu nhỏ và việc suy mức nhận thức từ tỷ lệ đúng cần được diễn giải thận trọng. Kết quả thử nghiệm hiện tại chưa bao gồm tải lớn và vận hành thực tế dài hạn.
## 7.4 HƯỚNG PHÁT TRIỂN VÀ KIẾN NGHỊ
Ưu tiên hoàn thiện ràng buộc quyền và tính nhất quán dữ liệu trước khi mở rộng tính năng. Cần bổ sung cơ chế lưu phiên bản câu hỏi, kiểm soát truy cập tệp nguồn, thống nhất xử lý hết hạn và bảo vệ việc tạo lượt thi trước các yêu cầu đồng thời.
Giai đoạn tiếp theo có thể bổ sung kiểm thử giao diện với máy chủ thật, kiểm thử mất mạng và tải đồng thời; tách mức nhận thức do giáo viên thẩm định khỏi chỉ số độ khó thực nghiệm; cải thiện nhật ký thao tác và hướng dẫn sử dụng. OCR, xuất báo cáo PDF và các dạng câu hỏi mới là các hướng nghiên cứu sau khi hoàn thiện nền tảng hiện có.

# TÀI LIỆU THAM KHẢO
Phạm Trọng Tính (2026a), Báo cáo đồ án cơ sở 1: Hệ thống quản lý khóa học tích hợp đặt phòng trực tuyến cho trung tâm đào tạo, Trường Đại học Nam Cần Thơ, tài liệu Word do sinh viên cung cấp.
Phạm Trọng Tính (2026b), Báo cáo đồ án 2: Hệ thống quản lý ngân hàng câu hỏi và tổ chức thi trắc nghiệm trực tuyến, hồ sơ rà soát ngày 06/11/2026, cập nhật 09/11/2026 và 14/11/2026; tệp bao_cao_du_an_ra_soat_2026_11_06.md và bộ tài liệu trong docs/bao_cao_ra_soat_2026_11_06.
Phạm Trọng Tính (2026c), Mã nguồn dự án DoAn2, bản làm việc được đối chiếu ngày 14/11/2026; các thư mục backend/app, backend/routes, backend/database, backend/tests, frontend/src và design-system/exam-system; manifests backend/composer.json, frontend/package.json.
Trường Đại học Nam Cần Thơ (2016), Quy định tạm thời về cách trình bày chuyên đề, tiểu luận, khóa luận tốt nghiệp, đồ án tốt nghiệp, ban hành kèm Quyết định số 309/QĐ-ĐHNCT ngày 08/12/2016, Cần Thơ, bản PDF do sinh viên cung cấp.

# PHỤ LỤC A
TỪ ĐIỂN DỮ LIỆU

Quy ước: PK = khóa chính; FK = khóa ngoại; UQ = duy nhất; IDX = chỉ mục. NULL “Có” nghĩa cột cho phép null. Dấu “—” ở mặc định nghĩa migration không chỉ định default; không tự suy thành giá trị rỗng/0. Các kiểu bên dưới biểu diễn đích MySQL từ Schema Builder. `timestamps()` tạo created_at/updated_at nullable; `id()` là BIGINT UNSIGNED tự tăng. Kiểu JSON được phân biệt với LONGTEXT có cast.

## A.1 `users`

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



## A.2 `subjects`

Danh mục môn học dùng chung.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `code` | VARCHAR(30) | Không | — | UQ |
| `name` | VARCHAR(150) | Không | — | — |
| `description` | TEXT | Có | — | — |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |



## A.3 `classrooms`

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



## A.4 `classroom_members`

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



## A.5 `question_categories`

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



## A.6 `document_imports`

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



## A.7 `questions`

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



## A.8 `question_options`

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



## A.9 `exams`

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



## A.10 `exam_classrooms`

Bảng nối giao kỳ thi cho lớp.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | Không | — | PK, AUTO_INCREMENT |
| `exam_id` | BIGINT UNSIGNED | Không | — | FK → exams.id; ON DELETE CASCADE |
| `classroom_id` | BIGINT UNSIGNED | Không | — | FK → classrooms.id; ON DELETE CASCADE |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |

Chỉ mục/ràng buộc bổ sung: `UNIQUE: ['exam_id', 'classroom_id']`.



## A.11 `exam_questions`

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



## A.12 `exam_matrices`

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



## A.13 `exam_attempts`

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



## A.14 `attempt_answers`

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



## A.15 `cheat_logs`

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



## A.16 `question_feedbacks`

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



## A.17 `student_practice_decks`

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



## A.18 `system_settings`

PK là key; value được chuyển kiểu theo DEFAULTS trong model khi đọc. Có cache 300 giây và xóa cache khi setMany.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `key` | VARCHAR(100) | Không | — | PK |
| `value` | TEXT | Có | — | — |
| `created_at` | TIMESTAMP | Có | — |  |
| `updated_at` | TIMESTAMP | Có | — |  |



## A.19 `password_reset_tokens`

Bảng hạ tầng reset mật khẩu; chưa có API quên mật khẩu trong ứng dụng.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `email` | VARCHAR(255) | Không | — | PK |
| `token` | VARCHAR(255) | Không | — | — |
| `created_at` | TIMESTAMP | Có | — | — |



## A.20 `sessions`

Session hạ tầng. user_id có index nhưng migration không khai báo FK.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `id` | VARCHAR(255) | Không | — | PK |
| `user_id` | BIGINT UNSIGNED | Có | — | IDX |
| `ip_address` | VARCHAR(45) | Có | — | — |
| `user_agent` | TEXT | Có | — | — |
| `payload` | LONGTEXT | Không | — | — |
| `last_activity` | INT | Không | — | IDX |



## A.21 `cache`

Giá trị cache khi dùng database cache store.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `key` | VARCHAR(255) | Không | — | PK |
| `value` | MEDIUMTEXT | Không | — | — |
| `expiration` | INT | Không | — | IDX |



## A.22 `cache_locks`

Khóa cache của database store; không đồng nghĩa nghiệp vụ start đã dùng khóa này.

| Cột | Kiểu SQL | NULL | Mặc định | Khóa / ràng buộc |
| --- | --- | --- | --- | --- |
| `key` | VARCHAR(255) | Không | — | PK |
| `owner` | VARCHAR(255) | Không | — | — |
| `expiration` | INT | Không | — | IDX |



## A.23 `jobs`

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



## A.24 `job_batches`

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



## A.25 `failed_jobs`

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



## A.26 `personal_access_tokens`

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




`migrations` là bảng hạ tầng Laravel tạo để lưu id, tên migration và batch, không được định nghĩa bởi các migration nghiệp vụ đã liệt kê. Báo cáo không tự thêm bảng roles, permissions, tags, answers_key, scores, reports hoặc practice_attempts vì không có migration tương ứng.

# PHỤ LỤC B
DANH MỤC API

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

# PHỤ LỤC C
HƯỚNG DẪN CÀI ĐẶT VÀ VẬN HÀNH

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
