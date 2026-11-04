# ĐỒ ÁN 2: XÂY DỰNG HỆ THỐNG QUẢN LÝ NGÂN HÀNG CÂU HỎI VÀ TỔ CHỨC THI TRẮC NGHIỆM TRỰC TUYẾN

* **Công nghệ sử dụng:** ReactJS (Frontend), Laravel (Backend RESTful API), MySQL (Database).
* **Mô hình tham khảo:** Kết hợp **Azota** (bóc tách nhanh đề thi từ Word/PDF, giao bài tinh gọn, giám sát chống gian lận) và **Moodle** (quản lý ngân hàng câu hỏi phân cấp chuẩn sư phạm, rút đề tự động theo ma trận nhận thức Bloom, phân tích chất lượng câu hỏi).

---

# PHẦN I: PHÂN TÍCH CHỨC NĂNG & LUỒNG HOẠT ĐỘNG HỆ THỐNG

## 1.1. Ma trận kế thừa tính năng từ Azota và Moodle

| Phân hệ | Học hỏi từ **Azota** (Tính tiện lợi, tốc độ) | Học hỏi từ **Moodle** (Tính chặt chẽ, chuẩn sư phạm) |
| :--- | :--- | :--- |
| **Nhập liệu đề thi** | Bóc tách tự động file Word/PDF bằng nhận diện cấu trúc văn bản (Regex); giao diện chia đôi màn hình vừa xem file gốc vừa sửa lỗi trực tiếp. | Nhập câu hỏi thủ công với đầy đủ thuộc tính: Chủ đề, Mức độ nhận thức (Bloom), Giải thích đáp án. |
| **Ngân hàng câu hỏi** | Lưu trữ nhanh các câu hỏi từ một đề thi đã tải lên vào kho cá nhân. | Tổ chức dạng cây thư mục (Môn học $\rightarrow$ Chương $\rightarrow$ Bài); gắn thẻ (Tags) và phân loại 4 mức độ (Nhận biết, Thông hiểu, Vận dụng, Vận dụng cao). |
| **Tạo đề & Giao đề** | Tạo đề nguyên bản từ 1 file tải lên; chia sẻ nhanh qua mã lớp/link thi; cấu hình giám sát chống gian lận (chuyển tab, thoát toàn màn hình). | Sinh đề tự động từ **Ma trận đề thi** (bốc ngẫu nhiên số câu theo từng chương và độ khó); cấu hình chi tiết thời gian mở/đóng đề, số lần làm bài, chế độ xem lại bài. |
| **Thống kê & Đánh giá** | Xuất bảng điểm Excel, xem chi tiết lịch sử làm bài và số lần vi phạm quy chế của từng thí sinh. | Biểu đồ phổ điểm (Score Distribution), phân tích chất lượng câu hỏi (tỉ lệ $\%$ học sinh chọn từng phương án A, B, C, D để đánh giá câu hỏi quá dễ hoặc quá khó). |

---

## 1.2. Phân tích Chức năng theo Phân quyền (Actors)

Hệ thống sử dụng cơ chế phân quyền **RBAC (Role-Based Access Control)** kết hợp xác thực **Laravel Sanctum / JWT** cho 3 nhóm tác nhân chính:

* **Quản trị viên (Admin):**
  * Quản lý người dùng (Giáo viên, Học sinh): Thêm/sửa/khóa tài khoản, import danh sách tài khoản qua Excel.
  * Quản lý danh mục hệ thống: Khối lớp, Môn học chung, Cấu hình tham số hệ thống (dung lượng file tối đa, định dạng cho phép).
  * Thống kê tổng quan toàn hệ thống (số lượng đề thi, lượt thi đang diễn ra, nhật ký hoạt động).
* **Giáo viên (Teacher):**
  * **Quản lý lớp học:** Tạo lớp, cấp mã tham gia lớp (Class Code), duyệt học sinh vào lớp hoặc thêm học sinh bằng danh sách Email/MSSV.
  * **Quản lý ngân hàng câu hỏi:** Tạo danh mục chương/bài, CRUD câu hỏi đơn lẻ, import hàng loạt câu hỏi từ Word/PDF vào ngân hàng.
  * **Quản lý đề thi:** Tạo đề thi cố định (từ file hoặc chọn tay) hoặc tạo đề thi động theo ma trận; cấu hình thông số ca thi.
  * **Giám sát & Thống kê:** Xem tiến độ thi theo thời gian thực, xem báo cáo điểm số, phổ điểm và xuất file Excel/PDF.
* **Học sinh / Sinh viên (Student):**
  * **Lớp học & Ca thi:** Tham gia lớp bằng mã lớp, xem danh sách các bài thi sắp diễn ra / đang mở / đã kết thúc.
  * **Làm bài thi:** Thực hiện bài thi trực tuyến, đánh dấu câu hỏi cần xem lại (Flag), tự động lưu đáp án tạm thời, nộp bài.
  * **Kết quả:** Xem điểm ngay sau khi nộp, xem đáp án chi tiết và lời giải (nếu giáo viên cho phép trong cấu hình đề).

---

## 1.3. Luồng hoạt động và Xử lý Kỹ thuật các Chức năng Cốt lõi

### Phân hệ A: Trích xuất câu hỏi từ Word/PDF (Luồng Azota)

**1. Quy ước nhận diện văn bản (Syntax Rules):**
* **Bắt đầu câu hỏi:** Nhận diện qua từ khóa đầu dòng `Câu 1:`, `Câu 1.`, `Question 1:`.
* **Các phương án lựa chọn:** Nhận diện qua ký tự `A.`, `B.`, `C.`, `D.` có khoảng trắng theo sau.
* **Nhận diện đáp án đúng (hỗ trợ 2 cách như Azota):**
  * *Cách 1 (Đánh dấu trực tiếp):* Ký tự đầu phương án có dấu sao `*A.` hoặc gạch chân/in đậm (đối với file `.docx` đọc qua XML) hoặc từ khóa `[Đáp án: A]` ngay dưới câu hỏi.
  * *Cách 2 (Bảng đáp án cuối bài):* Đặt từ khóa `---HẾT---` hoặc `BẢNG ĐÁP ÁN` ở cuối file theo định dạng `1A 2B 3C 4D` hoặc `1.A 2.B`.
* **Lời giải chi tiết:** Nhận diện qua từ khóa `Lời giải:` hoặc `Giải thích:` nằm sau phương án `D.` hoặc dưới bảng đáp án.

**2. Luồng hoạt động (Workflow):**
1. Giáo viên chọn file `.docx` hoặc `.pdf` trên giao diện ReactJS.
2. Hệ thống gửi file lên API Laravel $\rightarrow$ trả về dữ liệu dạng mảng JSON (Draft Questions).
3. **Giao diện Split-Screen (Chia đôi màn hình trên ReactJS):**
   * *Cột trái:* Hiển thị nội dung file gốc (hoặc bản xem trước PDF/Word).
   * *Cột phải:* Hiển thị danh sách các thẻ câu hỏi (Question Cards) đã bóc tách. Hệ thống tự động cảnh báo màu đỏ ở những câu bị lỗi cấu trúc (ví dụ: chỉ nhận diện được 3 đáp án A, B, C hoặc chưa xác định được đáp án đúng).
4. Giáo viên chỉnh sửa nhanh các câu lỗi trên cột phải, gán **Mức độ (Nhận biết/Thông hiểu/...)** và **Chủ đề**, sau đó bấm **Lưu đề thi / Đẩy vào Ngân hàng câu hỏi**.

**3. Xử lý kỹ thuật (ReactJS + Laravel):**
* **Xử lý file Word (`.docx`):** File `.docx` là gói nén ZIP chứa `word/document.xml`. Trong Laravel, sử dụng thư viện `PhpOffice\PhpWord` hoặc đọc trực tiếp XML để giữ lại thẻ định dạng (`<w:u>` cho gạch chân, `<w:color>` cho chữ tô màu làm dấu hiệu đáp án đúng) và trích xuất ảnh (`word/media/*`) lưu lên `storage/public/questions` rồi thay bằng thẻ `<img src="..." />`.
* **Xử lý file PDF (`.pdf`):** Dùng thư viện `spatie/pdf-to-text` hoặc `smalot/pdfparser` ở Laravel (hoặc `pdfjs-dist` ở ReactJS) để lấy chuỗi văn bản thô (Raw Text), sau đó đẩy qua bộ lọc **Regular Expression (Regex)** để tách khối câu hỏi, phương án và bảng đáp án.
* **Lưu trữ cơ sở dữ liệu:** Trả về JSON cho React State để giáo viên duyệt (Preview). Khi giáo viên ấn "Xác nhận lưu", Laravel dùng **Database Transaction (`DB::transaction`)** để `insert` hàng loạt vào bảng `questions` và `question_options`.

---

### Phân hệ B: Ngân hàng câu hỏi & Sinh đề theo Ma trận (Luồng Moodle)

**1. Luồng hoạt động (Workflow):**
1. Giáo viên tạo cấu trúc danh mục câu hỏi theo từng Môn học $\rightarrow$ Chương/Chủ đề.
2. Khi tạo một kỳ thi mới, giáo viên có 2 lựa chọn nguồn câu hỏi:
   * **Đề cố định (Giống Azota):** Chọn một đề vừa trích xuất từ file Word/PDF, toàn bộ học sinh làm chung bộ câu hỏi đó (có thể đảo thứ tự câu và thứ tự đáp án A, B, C, D).
   * **Đề sinh từ Ma trận (Giống Moodle):** Giáo viên thiết lập cấu hình ma trận, ví dụ: *Chương 1 lấy 5 câu Nhận biết + 3 câu Thông hiểu; Chương 2 lấy 4 câu Vận dụng + 2 câu Vận dụng cao*.
3. Hệ thống kiểm tra số lượng câu hỏi khả dụng trong ngân hàng. Nếu kho câu hỏi đủ đáp ứng ma trận, hệ thống cho phép lưu cấu hình đề thi.

**2. Xử lý kỹ thuật:**
* **Thiết kế bảng Ma trận (`exam_matrices`):** Lưu trữ `exam_id`, `category_id` (chương/bài), `difficulty` (mức độ), `question_count` (số câu cần rút), `score_per_question` (điểm mỗi câu).
* **Thuật toán rút đề & Đảo đáp án:**
  * Khi học sinh bấm "Bắt đầu làm bài", Backend Laravel đọc cấu hình từ `exam_matrices`, truy vấn bảng `questions` theo từng cặp `(category_id, difficulty)` với `inRandomOrder()->limit($count)` để lấy ra danh sách câu hỏi riêng biệt cho ca làm bài (`exam_attempt`) của học sinh đó.
  * **Bảo mật thứ tự đáp án:** Khi khởi tạo lượt làm bài (`exam_attempts`), hệ thống sinh ra mảng thứ tự ID đáp án đã xáo trộn (ví dụ: `[104, 102, 101, 103]`) và lưu vào bảng chi tiết bài làm (`attempt_answers`) để đảm bảo nếu học sinh F5 tải lại trang, thứ tự câu hỏi và đáp án vẫn giữ nguyên.

---

### Phân hệ C: Tổ chức thi, Làm bài & Giám sát chống gian lận (Kết hợp Azota & Moodle)

**1. Luồng hoạt động (Workflow):**
1. **Vào phòng thi:** Học sinh truy cập vào lớp học hoặc nhập mã đề thi. Hệ thống kiểm tra thời gian `start_time`, `end_time`, số lượt làm bài tối đa `max_attempts` và mật khẩu phòng thi (nếu có).
2. **Trong khi làm bài:**
   * Màn hình ReactJS hiển thị đồng hồ đếm ngược, nội dung câu hỏi và bảng điều hướng câu hỏi (Question Palette).
   * Tự động lưu đáp án tạm thời khi học sinh chọn đáp án.
   * Nếu học sinh chuyển tab trình duyệt, thu nhỏ cửa sổ hoặc thoát chế độ toàn màn hình, hệ thống hiện cảnh báo và ghi nhận số lần vi phạm. Nếu vượt ngưỡng cho phép, hệ thống tự động thu bài.
3. **Nộp bài:** Học sinh bấm "Nộp bài" hoặc đồng hồ đếm ngược về `00:00`, hệ thống tự động khóa giao diện và gửi yêu cầu chấm điểm.

**2. Xử lý kỹ thuật:**
* **Đồng bộ thời gian (Chống gian lận chỉnh giờ máy tính):** Khi tạo bản ghi `exam_attempts`, Laravel lưu `started_at = now()` và `expires_at = min(now() + duration, exam.end_time)`, trả về `remaining_seconds` cho ReactJS đếm ngược. Mọi request gửi đáp án lên sau mốc `expires_at` (cộng thêm khoảng trễ mạng 5–10 giây Grace Period) sẽ bị Backend từ chối.
* **Cơ chế Auto-save (Lưu bài làm liên tục):**
  * *Tại ReactJS:* Lưu ngay lập tức đáp án vừa chọn vào `localStorage`.
  * *Đồng bộ lên Server:* Dùng kỹ thuật **Debounce (3–5 giây)** gọi API `PUT /api/attempts/{id}/sync-answers` để cập nhật vào bảng `attempt_answers`.
* **Giám sát chống gian lận trên ReactJS:** Lắng nghe sự kiện `visibilitychange`, `blur` và **Fullscreen API** (`fullscreenchange`). Mỗi lần phát hiện vi phạm, ReactJS gọi API ghi log vào bảng `cheat_logs`.

---

### Phân hệ D: Tự động chấm điểm & Thống kê kết quả (Moodle Analytics + Azota Report)

**1. Luồng hoạt động (Workflow):**
1. Ngay khi học sinh bấm "Nộp bài" (hoặc hệ thống tự thu bài khi hết giờ), Backend chuyển trạng thái lượt thi sang `submitted` và chạy bộ máy chấm điểm.
2. Hệ thống trả kết quả về cho học sinh dựa trên **Chế độ xem lại (`review_mode`)**: `no_review` (Không xem), `score_only` (Chỉ hiện điểm), `full_review` (Hiện điểm + đáp án ngay), hoặc `after_closed` (Hiện sau khi đóng ca thi).
3. Giáo viên mở trang Thống kê của đề thi để xem bảng xếp hạng, biểu đồ phổ điểm và phân tích độ khó câu hỏi.

**2. Xử lý kỹ thuật:**
* **Thuật toán chấm điểm tự động:** Không gửi trường `is_correct` xuống ReactJS trong lúc làm bài. Khi chấm điểm tại Laravel, hệ thống JOIN bảng `attempt_answers` với `question_options`, đối chiếu `selected_option_id` với phương án có `is_correct = 1`, tính điểm từng câu và cập nhật `total_score`, `correct_count` vào bảng `exam_attempts`.
* **Xử lý trường hợp học sinh tắt trình duyệt không bấm nộp bài:** Sử dụng **Laravel Task Scheduling (Cronjob)** quét các bản ghi `exam_attempts` có trạng thái `in_progress` nhưng `expires_at` nhỏ hơn thời gian hiện tại $\rightarrow$ tự động chấm điểm dựa trên dữ liệu đã Auto-save và chuyển trạng thái thành `auto_submitted`.
* **Thống kê & Phân tích dữ liệu (SQL Aggregation):**
  * **Biểu đồ Phổ điểm (Histogram):** Nhóm điểm số theo các khoảng bằng `GROUP BY FLOOR(total_score)`.
  * **Phân tích chất lượng câu hỏi (Item Analysis):** Thống kê tỉ lệ phần trăm thí sinh làm đúng từng câu hỏi để gợi ý giáo viên điều chỉnh mức độ khó trong ngân hàng câu hỏi.

---

## 1.4. Kiến trúc Gói thư viện đề xuất (Tech Stack Mapping)

* **Frontend (ReactJS):**
  * **UI & Layout:** TailwindCSS + Ant Design (hoặc Material UI).
  * **Quản lý State phòng thi:** Zustand hoặc Redux Toolkit kết hợp `redux-persist`.
  * **Hiển thị công thức Toán/Lý/Hóa:** `KaTeX` hoặc `MathJax`.
  * **Biểu đồ thống kê:** `Recharts` hoặc `Chart.js`.
* **Backend (Laravel) & Database (MySQL):**
  * **Xác thực & Phân quyền:** `laravel/sanctum` + `spatie/laravel-permission`.
  * **Xử lý đọc file Word/PDF:** `phpoffice/phpword` (`.docx`), `smalot/pdfparser` (`.pdf`).
  * **Xuất báo cáo bảng điểm:** `maatwebsite/excel` (`.xlsx`).

---

# PHẦN II: THIẾT KẾ CHI TIẾT CƠ SỞ DỮ LIỆU MYSQL (15 BẢNG & ERD)

## 2.1. Sơ đồ Quan hệ Thực thể Tổng quát (ERD - Mã PlantUML)

```plantuml
@startuml
!theme plain
hide circle
skinparam linetype ortho

entity "users" as users {
  *id : bigint <<PK>>
  --
  full_name : varchar(100)
  email : varchar(150) <<Unique>>
  password : varchar(255)
  role : enum('admin','teacher','student')
  student_code : varchar(50) <<Unique, Nullable>>
  status : enum('active','locked')
}

entity "subjects" as subjects {
  *id : bigint <<PK>>
  --
  code : varchar(30) <<Unique>>
  name : varchar(150)
}

entity "classrooms" as classrooms {
  *id : bigint <<PK>>
  --
  *teacher_id : bigint <<FK>>
  *subject_id : bigint <<FK>>
  name : varchar(150)
  class_code : varchar(20) <<Unique>>
  academic_year : varchar(20)
}

entity "classroom_members" as cm {
  *id : bigint <<PK>>
  --
  *classroom_id : bigint <<FK>>
  *student_id : bigint <<FK>>
  status : enum('pending','approved','blocked')
}

entity "question_categories" as qcat {
  *id : bigint <<PK>>
  --
  *subject_id : bigint <<FK>>
  parent_id : bigint <<FK, Nullable>>
  *created_by : bigint <<FK>>
  name : varchar(200)
}

entity "document_imports" as doc {
  *id : bigint <<PK>>
  --
  *uploaded_by : bigint <<FK>>
  original_filename : varchar(255)
  file_path : varchar(255)
  file_type : enum('docx','pdf')
  status : enum('draft','completed','failed')
}

entity "questions" as questions {
  *id : bigint <<PK>>
  --
  *category_id : bigint <<FK>>
  *created_by : bigint <<FK>>
  import_id : bigint <<FK, Nullable>>
  content : longtext
  difficulty : enum('remember','understand','apply','high_apply')
  explanation : text
}

entity "question_options" as qopt {
  *id : bigint <<PK>>
  --
  *question_id : bigint <<FK>>
  label : char(1)
  content : text
  is_correct : boolean
}

entity "exams" as exams {
  *id : bigint <<PK>>
  --
  *teacher_id : bigint <<FK>>
  *subject_id : bigint <<FK>>
  import_id : bigint <<FK, Nullable>>
  title : varchar(255)
  exam_code : varchar(20) <<Unique>>
  exam_type : enum('fixed','matrix')
  duration_minutes : int
  start_time : datetime
  end_time : datetime
}

entity "exam_classrooms" as ec {
  *id : bigint <<PK>>
  --
  *exam_id : bigint <<FK>>
  *classroom_id : bigint <<FK>>
}

entity "exam_questions" as eq {
  *id : bigint <<PK>>
  --
  *exam_id : bigint <<FK>>
  *question_id : bigint <<FK>>
  score : decimal(5,2)
  order_index : int
}

entity "exam_matrices" as em {
  *id : bigint <<PK>>
  --
  *exam_id : bigint <<FK>>
  *category_id : bigint <<FK>>
  difficulty : enum('remember','understand','apply','high_apply')
  question_count : int
  score_per_question : decimal(5,2)
}

entity "exam_attempts" as attempts {
  *id : bigint <<PK>>
  --
  *exam_id : bigint <<FK>>
  *student_id : bigint <<FK>>
  attempt_number : int
  started_at : datetime
  expires_at : datetime
  submitted_at : datetime
  total_score : decimal(5,2)
  status : enum('in_progress','submitted','auto_submitted','violated')
}

entity "attempt_answers" as ans {
  *id : bigint <<PK>>
  --
  *attempt_id : bigint <<FK>>
  *question_id : bigint <<FK>>
  selected_option_id : bigint <<FK, Nullable>>
  options_order : json
  is_flagged : boolean
  is_correct : boolean
}

entity "cheat_logs" as cheat {
  *id : bigint <<PK>>
  --
  *attempt_id : bigint <<FK>>
  violation_type : enum('tab_switch','window_blur','exit_fullscreen')
  detected_at : datetime
}

users ||--o{ classrooms : "dạy"
subjects ||--o{ classrooms : "thuộc môn"
classrooms ||--o{ cm : "có thành viên"
users ||--o{ cm : "tham gia"

subjects ||--o{ qcat : "phân chương/bài"
qcat |o--o{ qcat : "danh mục con"
qcat ||--o{ questions : "chứa"
doc |o--o{ questions : "trích xuất thành"
questions ||--|{ qopt : "có 4 phương án"

users ||--o{ exams : "tạo đề"
exams ||--o{ ec : "giao cho lớp"
classrooms ||--o{ ec : "nhận đề"
exams ||--o{ eq : "đề cố định (Azota)"
questions ||--o{ eq : "nằm trong đề"
exams ||--o{ em : "ma trận đề (Moodle)"
qcat ||--o{ em : "rút từ chương"

exams ||--o{ attempts : "có lượt thi"
users ||--o{ attempts : "làm bài"
attempts ||--|{ ans : "chi tiết câu trả lời"
questions ||--o{ ans : "câu hỏi trong bài"
qopt |o--o{ ans : "phương án đã chọn"
attempts ||--o{ cheat : "ghi nhận vi phạm"
@enduml
```

---

## 2.2. Thiết kế Chi tiết 15 Bảng theo 4 Phân hệ

### Phân hệ 1: Quản lý Tài khoản, Phân quyền & Lớp học (4 bảng)

#### Bảng 1: `users` (Người dùng hệ thống)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính tự tăng. |
| `full_name` | `VARCHAR(100)` | `NOT NULL` | Họ và tên người dùng. |
| `email` | `VARCHAR(150)` | `UNIQUE, NOT NULL` | Email đăng nhập. |
| `password` | `VARCHAR(255)` | `NOT NULL` | Mật khẩu mã hóa Bcrypt. |
| `role` | `ENUM` | `NOT NULL` | Giá trị: `'admin'`, `'teacher'`, `'student'`. |
| `student_code` | `VARCHAR(50)` | `UNIQUE, NULLABLE` | Mã số học sinh/sinh viên (dành cho `student`). |
| `avatar_url` | `VARCHAR(255)` | `NULLABLE` | Đường dẫn ảnh đại diện. |
| `status` | `ENUM` | `DEFAULT 'active'` | `'active'` (Hoạt động), `'locked'` (Bị khóa). |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Thời gian tạo và cập nhật bản ghi. |

#### Bảng 2: `subjects` (Môn học)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `code` | `VARCHAR(30)` | `UNIQUE, NOT NULL` | Mã môn học (VD: `INT1332`, `MATH12`). |
| `name` | `VARCHAR(150)` | `NOT NULL` | Tên môn học (VD: `Toán lớp 12`, `Mạng máy tính`). |
| `description` | `TEXT` | `NULLABLE` | Mô tả môn học. |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps mặc định của Laravel. |

#### Bảng 3: `classrooms` (Lớp học học phần)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `teacher_id` | `BIGINT UNSIGNED` | `FK (users.id)` | Giáo viên phụ trách lớp. |
| `subject_id` | `BIGINT UNSIGNED` | `FK (subjects.id)` | Lớp thuộc môn học nào. |
| `name` | `VARCHAR(150)` | `NOT NULL` | Tên lớp (VD: `Lớp Toán 12A1 - HK1`). |
| `class_code` | `VARCHAR(20)` | `UNIQUE, NOT NULL` | Mã tham gia lớp 6 ký tự kiểu Azota (VD: `AZ892K`). |
| `academic_year`| `VARCHAR(20)` | `NULLABLE` | Năm học / Học kỳ (VD: `2026-2027`). |
| `is_active` | `BOOLEAN` | `DEFAULT 1` | Trạng thái mở/đóng lớp học. |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps. |

#### Bảng 4: `classroom_members` (Danh sách học sinh trong lớp)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `classroom_id` | `BIGINT UNSIGNED` | `FK (classrooms.id)` | Tham chiếu lớp học (`ON DELETE CASCADE`). |
| `student_id` | `BIGINT UNSIGNED` | `FK (users.id)` | Tham chiếu tài khoản học sinh (`ON DELETE CASCADE`). |
| `status` | `ENUM` | `DEFAULT 'approved'` | `'pending'` (Chờ giáo viên duyệt), `'approved'`, `'blocked'`. |
| `joined_at` | `DATETIME` | `DEFAULT CURRENT_TIMESTAMP`| Thời điểm tham gia lớp. |

*Ràng buộc bổ sung:* `UNIQUE(classroom_id, student_id)`.

---

### Phân hệ 2: Ngân hàng câu hỏi & Trích xuất Word/PDF (4 bảng)

#### Bảng 5: `question_categories` (Danh mục chương/bài chuẩn Moodle)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `subject_id` | `BIGINT UNSIGNED` | `FK (subjects.id)` | Thuộc môn học nào. |
| `parent_id` | `BIGINT UNSIGNED` | `FK (question_categories.id), NULLABLE` | Danh mục cha (`NULL` nếu là Chương gốc). |
| `created_by` | `BIGINT UNSIGNED` | `FK (users.id)` | Giáo viên tạo danh mục. |
| `name` | `VARCHAR(200)` | `NOT NULL` | Tên chương/chủ đề (VD: `Chương 1: Khảo sát hàm số`). |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps. |

#### Bảng 6: `document_imports` (Lịch sử bóc tách file Word/PDF kiểu Azota)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `uploaded_by` | `BIGINT UNSIGNED` | `FK (users.id)` | Giáo viên tải file lên. |
| `original_filename`| `VARCHAR(255)` | `NOT NULL` | Tên file gốc (VD: `De_Thi_Thu_Toan_2026.docx`). |
| `file_path` | `VARCHAR(255)` | `NOT NULL` | Đường dẫn lưu file trên `storage/app/public/imports`. |
| `file_type` | `ENUM` | `NOT NULL` | `'docx'`, `'pdf'`. |
| `parsed_count` | `INT UNSIGNED` | `DEFAULT 0` | Số lượng câu hỏi bóc tách thành công. |
| `status` | `ENUM` | `DEFAULT 'draft'` | `'draft'` (Đang duyệt), `'completed'` (Đã lưu), `'failed'`. |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps. |

#### Bảng 7: `questions` (Ngân hàng câu hỏi)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `category_id` | `BIGINT UNSIGNED` | `FK (question_categories.id)` | Thuộc chương/bài nào. |
| `created_by` | `BIGINT UNSIGNED` | `FK (users.id)` | Giáo viên sở hữu câu hỏi. |
| `import_id` | `BIGINT UNSIGNED` | `FK (document_imports.id), NULLABLE`| Nguồn file Word/PDF (nếu được bóc tách tự động). |
| `content` | `LONGTEXT` | `NOT NULL` | Nội dung câu hỏi (chứa HTML, thẻ `<img>` và công thức KaTeX). |
| `difficulty` | `ENUM` | `DEFAULT 'remember'` | `'remember'` (Nhận biết), `'understand'` (Thông hiểu), `'apply'` (Vận dụng), `'high_apply'` (Vận dụng cao). |
| `explanation` | `TEXT` | `NULLABLE` | Lời giải chi tiết (hiển thị khi xem lại bài thi). |
| `is_active` | `BOOLEAN` | `DEFAULT 1` | Cho phép sử dụng câu hỏi này để rút đề hay không. |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps. |

*Index tối ưu:* Composite Index `idx_category_difficulty (category_id, difficulty, is_active)`.

#### Bảng 8: `question_options` (Các phương án lựa chọn A, B, C, D)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `question_id` | `BIGINT UNSIGNED` | `FK (questions.id)` | Thuộc câu hỏi nào (`ON DELETE CASCADE`). |
| `label` | `CHAR(1)` | `NOT NULL` | Nhãn gốc khi nhập/bóc tách (`A`, `B`, `C`, `D`). |
| `content` | `TEXT` | `NOT NULL` | Nội dung phương án trả lời (hỗ trợ HTML/KaTeX). |
| `is_correct` | `BOOLEAN` | `DEFAULT 0` | `1` là đáp án đúng, `0` là đáp án nhiễu. |
| `sort_order` | `TINYINT` | `DEFAULT 1` | Thứ tự sắp xếp mặc định (1, 2, 3, 4). |

---

### Phân hệ 3: Quản lý Đề thi & Ma trận đề (4 bảng)

#### Bảng 9: `exams` (Đề thi / Kỳ thi)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `teacher_id` | `BIGINT UNSIGNED` | `FK (users.id)` | Giáo viên tạo đề. |
| `subject_id` | `BIGINT UNSIGNED` | `FK (subjects.id)` | Đề thuộc môn học nào. |
| `import_id` | `BIGINT UNSIGNED` | `FK (document_imports.id), NULLABLE`| Liên kết file gốc nếu tạo đề trực tiếp từ file Word/PDF. |
| `title` | `VARCHAR(255)` | `NOT NULL` | Tên kỳ thi (VD: `Kiểm tra giữa kỳ 1 - Mạng máy tính`). |
| `exam_code` | `VARCHAR(20)` | `UNIQUE, NOT NULL` | Mã phòng thi để học sinh tìm nhanh. |
| `exam_type` | `ENUM` | `NOT NULL` | `'fixed'` (Đề cố định - Azota), `'matrix'` (Đề ma trận động - Moodle). |
| `duration_minutes`| `INT UNSIGNED` | `NOT NULL` | Thời gian làm bài tính bằng phút (VD: `45`, `60`, `90`). |
| `start_time` | `DATETIME` | `NOT NULL` | Thời điểm bắt đầu mở đề. |
| `end_time` | `DATETIME` | `NOT NULL` | Thời điểm đóng đề. |
| `max_attempts` | `INT UNSIGNED` | `DEFAULT 1` | Số lần làm bài tối đa cho phép mỗi học sinh (`0` = Không giới hạn). |
| `total_score_scale`| `DECIMAL(5,2)` | `DEFAULT 10.00` | Thang điểm quy đổi (mặc định thang điểm 10). |
| `shuffle_questions`| `BOOLEAN` | `DEFAULT 1` | Có đảo thứ tự câu hỏi giữa các thí sinh không. |
| `shuffle_options` | `BOOLEAN` | `DEFAULT 1` | Có đảo thứ tự đáp án A, B, C, D không. |
| `review_mode` | `ENUM` | `DEFAULT 'after_closed'`| `'no_review'`, `'score_only'`, `'full_review'`, `'after_closed'`. |
| `max_cheat_warnings`| `INT UNSIGNED` | `DEFAULT 3` | Số lần vi phạm chuyển tab tối đa trước khi bị tự động thu bài. |
| `access_password` | `VARCHAR(100)` | `NULLABLE` | Mật khẩu vào phòng thi (nếu có). |
| `status` | `ENUM` | `DEFAULT 'draft'` | `'draft'`, `'published'`, `'closed'`. |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps. |

#### Bảng 10: `exam_classrooms` (Phân phối đề thi cho các lớp)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `exam_id` | `BIGINT UNSIGNED` | `FK (exams.id)` | Đề thi (`ON DELETE CASCADE`). |
| `classroom_id` | `BIGINT UNSIGNED` | `FK (classrooms.id)` | Lớp được giao đề (`ON DELETE CASCADE`). |

#### Bảng 11: `exam_questions` (Chi tiết câu hỏi cho Đề cố định - `exam_type = 'fixed'`)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `exam_id` | `BIGINT UNSIGNED` | `FK (exams.id)` | Thuộc đề thi nào (`ON DELETE CASCADE`). |
| `question_id` | `BIGINT UNSIGNED` | `FK (questions.id)` | Câu hỏi được gắn vào đề. |
| `score` | `DECIMAL(5,2)` | `NOT NULL` | Điểm số của câu hỏi này trong đề (VD: `0.25`). |
| `order_index` | `INT UNSIGNED` | `DEFAULT 1` | Thứ tự câu hỏi gốc trong đề (Câu 1, Câu 2...). |

#### Bảng 12: `exam_matrices` (Cấu hình rút đề động theo Ma trận - `exam_type = 'matrix'`)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `exam_id` | `BIGINT UNSIGNED` | `FK (exams.id)` | Thuộc đề thi nào (`ON DELETE CASCADE`). |
| `category_id` | `BIGINT UNSIGNED` | `FK (question_categories.id)` | Rút từ Chương/Chủ đề nào. |
| `difficulty` | `ENUM` | `NOT NULL` | Mức độ cần rút: `'remember'`, `'understand'`, `'apply'`, `'high_apply'`. |
| `question_count` | `INT UNSIGNED` | `NOT NULL` | Số lượng câu hỏi cần bốc ngẫu nhiên (VD: `5` câu). |
| `score_per_question`| `DECIMAL(5,2)` | `NOT NULL` | Điểm cho mỗi câu thuộc nhóm này (VD: `0.20`). |

---

### Phân hệ 4: Tổ chức thi, Làm bài, Chấm điểm & Chống gian lận (3 bảng)

#### Bảng 13: `exam_attempts` (Lượt làm bài của học sinh)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `exam_id` | `BIGINT UNSIGNED` | `FK (exams.id)` | Đề thi học sinh tham gia. |
| `student_id` | `BIGINT UNSIGNED` | `FK (users.id)` | Học sinh làm bài. |
| `attempt_number` | `INT UNSIGNED` | `DEFAULT 1` | Lượt làm bài thứ mấy của học sinh này (1, 2...). |
| `started_at` | `DATETIME` | `NOT NULL` | Thời điểm bắt đầu bấm nút làm bài (giờ Server). |
| `expires_at` | `DATETIME` | `NOT NULL` | Thời điểm hết hạn bắt buộc nộp bài (`started_at + duration`). |
| `submitted_at` | `DATETIME` | `NULLABLE` | Thời điểm nộp bài thực tế. |
| `total_questions` | `INT UNSIGNED` | `NOT NULL` | Tổng số câu hỏi của đề. |
| `correct_count` | `INT UNSIGNED` | `DEFAULT 0` | Số câu trả lời đúng (cập nhật sau khi nộp). |
| `total_score` | `DECIMAL(5,2)` | `NULLABLE` | Điểm số đạt được (VD: `8.50`). |
| `violation_count` | `INT UNSIGNED` | `DEFAULT 0` | Tổng số lần vi phạm quy chế trong ca thi. |
| `ip_address` | `VARCHAR(45)` | `NULLABLE` | Địa chỉ IP của thiết bị dự thi. |
| `status` | `ENUM` | `DEFAULT 'in_progress'` | `'in_progress'`, `'submitted'`, `'auto_submitted'`, `'violated'`. |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps. |

#### Bảng 14: `attempt_answers` (Chi tiết câu trả lời & Đề thi cá nhân hóa của từng lượt thi)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `attempt_id` | `BIGINT UNSIGNED` | `FK (exam_attempts.id)` | Thuộc lượt thi nào (`ON DELETE CASCADE`). |
| `question_id` | `BIGINT UNSIGNED` | `FK (questions.id)` | Câu hỏi được phân bổ cho lượt thi này. |
| `question_order` | `INT UNSIGNED` | `NOT NULL` | Thứ tự hiển thị câu hỏi trên màn hình của riêng học sinh này. |
| `options_order` | `JSON` | `NOT NULL` | Mảng lưu thứ tự ID đáp án đã đảo (VD: `[104, 101, 103, 102]`). |
| `selected_option_id`| `BIGINT UNSIGNED` | `FK (question_options.id), NULLABLE` | Phương án học sinh đã chọn (`NULL` nếu bỏ trống). |
| `is_flagged` | `BOOLEAN` | `DEFAULT 0` | Học sinh gắn cờ màu vàng đánh dấu câu cần xem lại. |
| `max_score` | `DECIMAL(5,2)` | `NOT NULL` | Điểm tối đa của câu này theo cấu hình đề/ma trận. |
| `is_correct` | `BOOLEAN` | `NULLABLE` | `1` nếu đúng, `0` nếu sai (chỉ cập nhật khi chấm điểm). |
| `score_earned` | `DECIMAL(5,2)` | `DEFAULT 0.00` | Điểm thực nhận được ở câu này. |
| `updated_at` | `TIMESTAMP` | `NULLABLE` | Thời điểm lưu đáp án gần nhất (Auto-save). |

*Ràng buộc bổ sung:* `UNIQUE(attempt_id, question_id)`.

#### Bảng 15: `cheat_logs` (Nhật ký giám sát gian lận)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `attempt_id` | `BIGINT UNSIGNED` | `FK (exam_attempts.id)` | Thuộc lượt làm bài nào (`ON DELETE CASCADE`). |
| `violation_type` | `ENUM` | `NOT NULL` | `'tab_switch'`, `'window_blur'`, `'exit_fullscreen'`, `'copy_paste'`. |
| `details` | `VARCHAR(255)` | `NULLABLE` | Mô tả chi tiết (VD: `Rời màn hình thi trong 12 giây`). |
| `detected_at` | `DATETIME` | `DEFAULT CURRENT_TIMESTAMP`| Thời điểm phát hiện hành vi. |

---

## 2.3. Điểm nhấn Kỹ thuật trong Thiết kế CSDL (Dùng khi bảo vệ Đồ án)

1. **Giải quyết bài toán "F5 tải lại trang bị đảo lại đề" nhờ cột `options_order` (JSON) trong `attempt_answers`:**
   * Sinh trước toàn bộ các dòng `attempt_answers` ngay tại thời điểm khởi tạo `exam_attempts` và lưu cứng mảng ID đáp án đã xáo trộn vào cột `options_order` (ví dụ `[402, 404, 401, 403]`). Dù học sinh rớt mạng, tắt máy bật lại hay đổi thiết bị, đề thi và vị trí các phương án A, B, C, D vẫn giữ nguyên $100\%$.
2. **Hỗ trợ song song Đề cố định (Azota) và Đề sinh tự động (Moodle) trên cùng 1 bảng `attempt_answers`:**
   * Dù đề thi có `exam_type = 'fixed'` hay `exam_type = 'matrix'`, khi học sinh bắt đầu thi, đầu ra đều hội tụ về bảng `attempt_answers`. Luồng Auto-save, Chấm điểm tự động và Thống kê tỉ lệ đúng/sai chỉ cần truy vấn duy nhất trên bảng này.
3. **Tối ưu hiệu năng chấm điểm và thống kê (Indexing):**
   * Bảng `attempt_answers` có khóa `UNIQUE(attempt_id, question_id)` vừa ngăn chặn lỗi sinh trùng câu hỏi trong 1 đề thi của học sinh, vừa đóng vai trò là **B-Tree Index** giúp câu lệnh `UPDATE` khi Auto-save và câu lệnh `JOIN` khi chấm điểm thực thi dưới $5\text{ ms}$.

---

# PHẦN III: ĐẶC TẢ HỆ THỐNG BẰNG BIỂU ĐỒ UML (PLANTUML)

## 3.1. Sơ đồ Use Case Tổng quát (General Use Case Diagram)

```plantuml
@startuml
left to right direction
skinparam packageStyle rectangle
skinparam actorStyle awesome
skinparam usecase {
    BackgroundColor #F8FAFC
    BorderColor #334155
    ArrowColor #475569
}

actor "Quản trị viên\n(Admin)" as Admin
actor "Giáo viên\n(Teacher)" as Teacher
actor "Học sinh / Sinh viên\n(Student)" as Student
actor "Người dùng\n(User)" as User

Admin --|> User
Teacher --|> User
Student --|> User

rectangle "Hệ thống Quản lý Ngân hàng Câu hỏi & Thi Trắc nghiệm Trực tuyến" {

    package "1. Xác thực & Quản trị hệ thống" {
        usecase "Đăng nhập / Đăng xuất" as UC_Auth
        usecase "Cập nhật hồ sơ cá nhân" as UC_Profile
        usecase "Quản lý tài khoản & Phân quyền" as UC_Users
        usecase "Quản lý danh mục Môn học chung" as UC_Subjects
    }

    package "2. Quản lý Lớp học" {
        usecase "Tạo & Quản lý lớp học" as UC_ManageClass
        usecase "Duyệt / Thêm học sinh vào lớp" as UC_ApproveStudent
        usecase "Tham gia lớp bằng Mã lớp (Class Code)" as UC_JoinClass
    }

    package "3. Ngân hàng câu hỏi & Bóc tách Word/PDF (Azota + Moodle)" {
        usecase "Quản lý danh mục Chương / Chủ đề" as UC_Category
        usecase "Quản lý câu hỏi (CRUD, phân loại độ khó)" as UC_QuestionCRUD
        usecase "Trích xuất câu hỏi từ Word / PDF" as UC_ExtractDoc
        usecase "Duyệt & Sửa lỗi câu hỏi nháp\n(Split-Screen Preview)" as UC_PreviewDraft
    }

    package "4. Quản lý Đề thi & Tổ chức thi" {
        usecase "Tạo đề thi cố định (Luồng Azota)" as UC_FixedExam
        usecase "Tạo đề thi động theo Ma trận (Luồng Moodle)" as UC_MatrixExam
        usecase "Cấu hình thông số ca thi & Chống gian lận" as UC_ConfigExam
        usecase "Thống kê phổ điểm & Phân tích câu hỏi" as UC_Analytics
        usecase "Xuất bảng điểm Excel" as UC_ExportExcel
    }

    package "5. Làm bài thi & Chấm điểm tự động" {
        usecase "Làm bài thi trực tuyến" as UC_TakeExam
        usecase "Tự động lưu đáp án (Auto-save)" as UC_AutoSave
        usecase "Ghi nhận vi phạm chuyển tab / thoát toàn màn hình" as UC_AntiCheat
        usecase "Nộp bài & Tự động chấm điểm" as UC_SubmitGrade
        usecase "Xem điểm & Giải thích đáp án chi tiết" as UC_ReviewResult
    }
}

User --> UC_Auth
User --> UC_Profile

Admin --> UC_Users
Admin --> UC_Subjects

Teacher --> UC_ManageClass
Teacher --> UC_ApproveStudent
Teacher --> UC_Category
Teacher --> UC_QuestionCRUD
Teacher --> UC_ExtractDoc
Teacher --> UC_FixedExam
Teacher --> UC_MatrixExam
Teacher --> UC_Analytics
Teacher --> UC_ExportExcel

UC_ExtractDoc ..> UC_PreviewDraft : <<include>>
UC_FixedExam ..> UC_ConfigExam : <<include>>
UC_MatrixExam ..> UC_ConfigExam : <<include>>
UC_ExportExcel ..> UC_Analytics : <<extend>>

Student --> UC_JoinClass
Student --> UC_TakeExam
Student --> UC_ReviewResult

UC_TakeExam ..> UC_AutoSave : <<include>>
UC_TakeExam ..> UC_SubmitGrade : <<include>>
UC_AntiCheat ..> UC_TakeExam : <<extend>>\n(khi chuyển tab / mất focus)

@enduml
```

---

## 3.2. Luồng 1: Trích xuất đề thi từ Word/PDF (Luồng Azota)

### 3.2.1. Sơ đồ Hoạt động (Activity Diagram) – Trích xuất Word/PDF

```plantuml
@startuml
skinparam ConditionEndStyle hline
skinparam ActivityBackgroundColor #F8FAFC
skinparam ActivityBorderColor #0F172A
skinparam SwimlaneTitleFontStyle bold

|Giáo viên|
start
:Chọn chức năng "Tạo đề / Nhập câu hỏi từ Word/PDF";
:Tải lên file đề thi (.docx hoặc .pdf);

|ReactJS Frontend|
:Kiểm tra định dạng và dung lượng file;
if (File hợp lệ?) then (Không)
    :Hiển thị thông báo lỗi định dạng;
    stop
else (Có)
    :Gửi file lên API Backend (multipart/form-data);
endif

|Laravel Backend|
:Lưu file gốc vào storage và tạo bản ghi\ndocument_imports (status = 'draft');
if (Loại file là .docx?) then (Đúng)
    :Đọc cấu trúc XML (PhpWord)\nTrích xuất văn bản, định dạng gạch chân/in đậm và hình ảnh;
else (File .pdf)
    :Trích xuất Raw Text (PdfParser);
endif
:Chạy bộ lọc Regex tách từng khối:\n- Câu hỏi (Câu 1, Câu 2...)\n- Phương án (A., B., C., D.)\n- Đáp án đúng (*A hoặc Bảng đáp án cuối bài)\n- Lời giải chi tiết;
:Đánh dấu cờ cảnh báo (has_error = true)\ncho các câu thiếu phương án hoặc thiếu đáp án đúng;
:Trả về mảng JSON Draft Questions;

|ReactJS Frontend|
:Hiển thị giao diện Split-Screen:\n- Cột trái: File gốc đề thi\n- Cột phải: Danh sách thẻ câu hỏi bóc tách;
if (Có câu hỏi bị cảnh báo lỗi?) then (Có)
    :Highlight màu đỏ các câu bị lỗi cú pháp;
endif

|Giáo viên|
repeat
    :Rà soát, sửa nội dung câu hỏi/đáp án bị lỗi trên cột phải;
    :Gán Chương/Chủ đề (category_id) và Mức độ khó (difficulty);
repeat while (Tất cả câu hỏi đã hợp lệ?) is (Chưa) not (Đã hợp lệ)
:Bấm "Xác nhận lưu Ngân hàng / Tạo đề thi";

|Laravel Backend|
:Mở Database Transaction (DB::beginTransaction);
:Insert hàng loạt vào bảng questions và question_options;
if (Giáo viên chọn tạo đề cố định ngay?) then (Có)
    :Tạo bản ghi bảng exams (exam_type = 'fixed')\nvà liên kết vào bảng exam_questions;
endif
:Cập nhật document_imports (status = 'completed');
:Commit Transaction (DB::commit);
:Trả về kết quả lưu thành công;

|ReactJS Frontend|
:Hiển thị thông báo thành công & Chuyển hướng sang trang Quản lý;
stop
@enduml
```

### 3.2.2. Sơ đồ Tuần tự (Sequence Diagram) – Trích xuất Word/PDF

```plantuml
@startuml
autonumber
skinparam sequenceMessageAlign center
skinparam responseMessageBelowArrow true

actor "Giáo viên" as Teacher
boundary "ReactJS\n(SplitScreenImportUI)" as UI
control "ImportController\n(Laravel API)" as Controller
control "DocumentParserService\n(PhpWord / PdfParser + Regex)" as Parser
database "MySQL Database" as DB

Teacher -> UI : Chọn file .docx / .pdf và bấm "Tải lên"
activate UI
UI -> Controller : POST /api/imports/parse (file)
activate Controller

Controller -> Controller : Validate định dạng (.docx, .pdf) & kích thước
Controller -> DB : INSERT INTO document_imports\n(file_path, status = 'draft')
activate DB
DB --> Controller : Trả về import_id
deactivate DB

Controller -> Parser : parseDocument(file_path, file_type)
activate Parser
Parser -> Parser : Trích xuất Text, Ảnh & Định dạng (XML/PDF)
Parser -> Parser : Thực thi Regex tách Câu hỏi, Đáp án A-D, Lời giải
Parser -> Parser : Kiểm tra hợp lệ từng câu (đủ 4 đáp án, có 1 đáp án đúng)
Parser --> Controller : Trả về mảng DraftQuestions[] kèm danh sách lỗi
deactivate Parser

Controller --> UI : 200 OK (import_id, original_file_url, draft_questions[])
deactivate Controller

UI --> Teacher : Hiển thị Split-Screen (Trái: File gốc | Phải: Form câu hỏi)

loop Chỉnh sửa các câu bị cảnh báo lỗi trên React State
    Teacher -> UI : Sửa nội dung, chọn đáp án đúng, gán Chương & Độ khó
    UI -> UI : Cập nhật State & Xóa cờ cảnh báo lỗi
end

Teacher -> UI : Bấm "Lưu vào Ngân hàng / Tạo đề thi"
UI -> Controller : POST /api/imports/{import_id}/confirm\n(questions[], category_id, create_exam_flag)
activate Controller

Controller -> DB : BEGIN TRANSACTION
activate DB
Controller -> DB : INSERT INTO questions (category_id, import_id, content, difficulty...)
Controller -> DB : INSERT INTO question_options (question_id, label, content, is_correct)

opt Nếu giáo viên chọn Tạo đề thi cố định ngay (Luồng Azota)
    Controller -> DB : INSERT INTO exams (exam_type = 'fixed', import_id...)
    Controller -> DB : INSERT INTO exam_questions (exam_id, question_id, score)
end

Controller -> DB : UPDATE document_imports SET status = 'completed'
Controller -> DB : COMMIT TRANSACTION
DB --> Controller : Xác nhận lưu thành công
deactivate DB

Controller --> UI : 201 Created (Thông tin bộ câu hỏi / đề thi mới)
deactivate Controller
UI --> Teacher : Thông báo thành công & chuyển trang
deactivate UI
@enduml
```

---

## 3.3. Luồng 2: Thiết lập Ma trận & Sinh đề thi tự động (Luồng Moodle)

### 3.3.1. Sơ đồ Hoạt động (Activity Diagram) – Sinh đề theo Ma trận

```plantuml
@startuml
skinparam ConditionEndStyle hline
skinparam ActivityBackgroundColor #F8FAFC
skinparam ActivityBorderColor #0F172A
skinparam SwimlaneTitleFontStyle bold

|Giáo viên|
start
:Tạo kỳ thi mới và chọn hình thức\n"Sinh đề tự động theo Ma trận" (exam_type = 'matrix');
:Thêm các dòng cấu hình ma trận:\n(Chọn Chương/Chủ đề + Mức độ khó + Số lượng câu + Điểm mỗi câu);

|ReactJS Frontend|
:Gửi cấu hình ma trận lên Server kiểm tra;

|Laravel Backend|
:Truy vấn bảng questions đếm số câu khả dụng\nứng với từng cặp (category_id, difficulty);
if (Số câu trong Ngân hàng đủ đáp ứng Ma trận?) then (Không đủ)
    :Trả về lỗi: Chương X - Mức độ Y không đủ số câu yêu cầu;
    |ReactJS Frontend|
    :Báo lỗi để Giáo viên điều chỉnh lại số lượng;
    stop
else (Đủ câu hỏi)
    |Laravel Backend|
    :Lưu thông tin kỳ thi vào bảng exams;
    :Lưu cấu hình rút đề vào bảng exam_matrices;
    :Phân phối đề cho lớp học (bảng exam_classrooms);
endif

|Học sinh|
:Truy cập vào lớp học và bấm "Bắt đầu làm bài";

|Laravel Backend|
:Kiểm tra thời gian mở đề (start_time, end_time)\nvà số lượt thi tối đa (max_attempts);
:Khởi tạo bản ghi exam_attempts\n(started_at = now(), expires_at = now() + duration);
:Đọc danh sách quy tắc từ bảng exam_matrices của đề thi;

repeat :Duyệt qua từng dòng cấu hình trong exam_matrices;
    :SELECT câu hỏi từ bảng questions\nWHERE category_id = ... AND difficulty = ...\nORDER BY RAND() LIMIT question_count;
repeat while (Còn dòng cấu hình ma trận?) is (Còn) not (Hết)

if (Cấu hình đề có đảo thứ tự câu hỏi?) then (Có)
    :Xáo trộn danh sách câu hỏi vừa rút được;
endif

:Với mỗi câu hỏi, lấy 4 phương án từ question_options\nvà xáo trộn thứ tự ID thành mảng JSON options_order;
:Lưu cố định toàn bộ câu hỏi và options_order\nvào bảng attempt_answers của lượt thi này;
:Trả về đề thi cho Học sinh (ẩn trường is_correct);

|ReactJS Frontend|
:Hiển thị giao diện làm bài thi cá nhân hóa;
stop
@enduml
```

### 3.3.2. Sơ đồ Tuần tự (Sequence Diagram) – Sinh đề theo Ma trận

```plantuml
@startuml
autonumber
skinparam sequenceMessageAlign center
skinparam responseMessageBelowArrow true

actor "Giáo viên" as Teacher
actor "Học sinh" as Student
boundary "ReactJS Client" as UI
control "ExamController\n(Laravel API)" as ExamCtrl
control "MatrixGeneratorService\n(Laravel Service)" as MatrixSvc
database "MySQL Database" as DB

== Giai đoạn 1: Giáo viên cấu hình Ma trận đề thi ==
Teacher -> UI : Nhập thông tin đề & các dòng Ma trận\n(category_id, difficulty, question_count, score)
activate UI
UI -> ExamCtrl : POST /api/exams/matrix (exam_info, matrices[])
activate ExamCtrl

loop Kiểm tra từng dòng cấu hình trong matrices[]
    ExamCtrl -> DB : SELECT COUNT(*) FROM questions\nWHERE category_id = ? AND difficulty = ? AND is_active = 1
    activate DB
    DB --> ExamCtrl : available_count
    deactivate DB
end

alt Nếu available_count < question_count ở bất kỳ dòng nào
    ExamCtrl --> UI : 422 Unprocessable Entity (Báo thiếu câu hỏi ở Chương/Mức độ tương ứng)
    UI --> Teacher : Hiển thị cảnh báo số lượng câu trong kho không đủ
else Đủ số lượng câu hỏi trong Ngân hàng
    ExamCtrl -> DB : INSERT INTO exams (exam_type = 'matrix', ...)
    activate DB
    ExamCtrl -> DB : INSERT INTO exam_matrices (exam_id, category_id, difficulty, question_count...)
    ExamCtrl -> DB : INSERT INTO exam_classrooms (exam_id, classroom_id)
    DB --> ExamCtrl : Lưu cấu hình thành công
    deactivate DB
    ExamCtrl --> UI : 201 Created
    UI --> Teacher : Thông báo phát hành đề thi thành công
end
deactivate ExamCtrl
deactivate UI

== Giai đoạn 2: Học sinh vào thi - Hệ thống rút đề động & cố định thứ tự đáp án ==
Student -> UI : Bấm "Bắt đầu làm bài"
activate UI
UI -> ExamCtrl : POST /api/exams/{exam_id}/start
activate ExamCtrl

ExamCtrl -> MatrixSvc : generateAttemptPaper(exam_id, student_id)
activate MatrixSvc

MatrixSvc -> DB : INSERT INTO exam_attempts (exam_id, student_id, started_at, expires_at, status='in_progress')
activate DB
DB --> MatrixSvc : attempt_id
deactivate DB

MatrixSvc -> DB : SELECT * FROM exam_matrices WHERE exam_id = ?
activate DB
DB --> MatrixSvc : Danh sách quy tắc ma trận
deactivate DB

loop Duyệt từng quy tắc (category_id, difficulty, question_count)
    MatrixSvc -> DB : SELECT id FROM questions\nWHERE category_id = ? AND difficulty = ?\nORDER BY RAND() LIMIT ?
    activate DB
    DB --> MatrixSvc : Danh sách question_ids ngẫu nhiên
    deactivate DB
end

MatrixSvc -> MatrixSvc : Gộp tất cả question_ids & Shuffle thứ tự câu hỏi\nShuffle thứ tự đáp án A,B,C,D -> tạo JSON options_order

MatrixSvc -> DB : Batch INSERT INTO attempt_answers\n(attempt_id, question_id, question_order, options_order, max_score)
activate DB
DB --> MatrixSvc : Hoàn tất khởi tạo đề thi cá nhân
deactivate DB

MatrixSvc --> ExamCtrl : Dữ liệu bài thi (kèm remaining_seconds, ẩn cột is_correct)
deactivate MatrixSvc

ExamCtrl --> UI : 200 OK (attempt_id, remaining_seconds, questions[])
deactivate ExamCtrl
UI --> Student : Mở giao diện phòng thi & bắt đầu đếm ngược
deactivate UI
@enduml
```

---

## 3.4. Luồng 3: Làm bài thi, Giám sát chống gian lận & Tự động chấm điểm

### 3.4.1. Sơ đồ Hoạt động (Activity Diagram) – Làm bài, Chống gian lận & Chấm điểm

```plantuml
@startuml
skinparam ConditionEndStyle hline
skinparam ActivityBackgroundColor #F8FAFC
skinparam ActivityBorderColor #0F172A
skinparam SwimlaneTitleFontStyle bold

|Học sinh|
start
:Vào phòng thi trực tuyến;

|ReactJS Frontend|
:Kích hoạt chế độ Toàn màn hình (Fullscreen API);
:Khởi chạy bộ đếm ngược theo remaining_seconds từ Server;

fork
    |Học sinh|
    :Chọn đáp án A/B/C/D hoặc gắn cờ (Flag) câu hỏi;
    |ReactJS Frontend|
    :Lưu ngay vào localStorage (phản hồi tức thì);
    :Gom nhóm (Debounce 3s) gửi request đồng bộ lên Server;
    |Laravel Backend|
    if (Thời gian hiện tại <= expires_at?) then (Hợp lệ)
        :Cập nhật selected_option_id và is_flagged\nvào bảng attempt_answers;
    else (Quá hạn)
        :Từ chối cập nhật đáp án;
    endif
fork again
    |Học sinh|
    :Chuyển tab trình duyệt / Click ra ngoài cửa sổ / Thoát Fullscreen;
    |ReactJS Frontend|
    :Bắt sự kiện visibilitychange / window.blur / fullscreenchange;
    :Hiển thị Modal cảnh báo vi phạm quy chế;
    :Gửi log vi phạm lên Server;
    |Laravel Backend|
    :Thêm bản ghi vào bảng cheat_logs;
    :Tăng violation_count trong bảng exam_attempts (+1);
    if (violation_count >= max_cheat_warnings?) then (Vượt ngưỡng)
        :Chuyển trạng thái exam_attempts sang 'violated';
        :Kích hoạt luồng cưỡng chế thu bài & chấm điểm;
    else (Chưa vượt ngưỡng)
        :Cho phép tiếp tục làm bài;
    endif
fork again
    |ReactJS Frontend|
    :Học sinh bấm "Nộp bài" HOẶC Đồng hồ đếm ngược về 00:00;
end fork

|Laravel Backend|
:Khóa bài thi, ghi nhận submitted_at = now();
:Truy vấn JOIN bảng attempt_answers với question_options;
:Đối chiếu selected_option_id với phương án có is_correct = 1;
:Cập nhật is_correct và score_earned cho từng dòng trong attempt_answers;
:Tính tổng correct_count và total_score lưu vào exam_attempts;
:Kiểm tra cấu hình review_mode của đề thi;

|ReactJS Frontend|
if (review_mode == 'no_review'?) then (Không xem điểm)
    :Hiển thị thông báo "Đã nộp bài thành công";
elseif (review_mode == 'score_only'?) then (Chỉ xem điểm)
    :Hiển thị Điểm số tổng & Số câu đúng (ẩn đáp án chi tiết);
else (full_review)
    :Hiển thị Điểm số, Đáp án đúng/sai từng câu và Lời giải chi tiết;
endif

|Học sinh|
:Xem kết quả bài thi;
stop
@enduml
```

### 3.4.2. Sơ đồ Tuần tự (Sequence Diagram) – Làm bài, Chống gian lận & Chấm điểm

```plantuml
@startuml
autonumber
skinparam sequenceMessageAlign center
skinparam responseMessageBelowArrow true

actor "Học sinh" as Student
boundary "ReactJS\n(ExamRoomUI)" as UI
control "AttemptController\n(Laravel API)" as Controller
control "GradingService\n(Laravel Service)" as Grader
database "MySQL Database" as DB

activate UI
UI -> UI : Bật Fullscreen & Khởi chạy Timer đếm ngược

== 1. Quá trình làm bài & Auto-save đáp án ==
loop Mỗi khi học sinh chọn đáp án hoặc đánh dấu câu hỏi
    Student -> UI : Chọn phương án trả lời / Gắn cờ câu hỏi
    UI -> UI : Lưu tạm vào localStorage
    UI -> Controller : PUT /api/attempts/{id}/sync-answers\n(Debounce 3s: question_id, selected_option_id, is_flagged)
    activate Controller
    Controller -> DB : SELECT expires_at, status FROM exam_attempts WHERE id = ?
    activate DB
    DB --> Controller : Kiểm tra còn trong thời gian làm bài
    Controller -> DB : UPDATE attempt_answers\nSET selected_option_id = ?, is_flagged = ?\nWHERE attempt_id = ? AND question_id = ?
    DB --> Controller : Cập nhật thành công
    deactivate DB
    Controller --> UI : 200 OK (Synced)
    deactivate Controller
end

== 2. Giám sát chống gian lận (Anti-cheat) ==
opt Khi học sinh chuyển Tab / Mất focus cửa sổ / Thoát Fullscreen
    Student -> UI : Rời khỏi màn hình làm bài (blur / visibilitychange)
    UI -> Controller : POST /api/attempts/{id}/cheat-log (violation_type)
    activate Controller
    Controller -> DB : INSERT INTO cheat_logs (attempt_id, violation_type, detected_at)
    activate DB
    Controller -> DB : UPDATE exam_attempts SET violation_count = violation_count + 1
    DB --> Controller : Trả về violation_count mới & max_cheat_warnings
    deactivate DB

    alt violation_count < max_cheat_warnings
        Controller --> UI : 200 OK (warning_count, max_warnings)
        UI --> Student : Hiển thị Popup cảnh báo số lần vi phạm
    else violation_count >= max_cheat_warnings (Vượt ngưỡng cho phép)
        Controller -> Grader : gradeAttempt(attempt_id, status = 'violated')
        activate Grader
        Grader -> DB : Chấm điểm & Khóa bài thi (status = 'violated')
        deactivate Grader
        Controller --> UI : 403 Forbidden (force_submitted = true)
        UI --> Student : Thông báo đình chỉ bài thi & Chuyển sang trang kết quả
    end
    deactivate Controller
end

== 3. Nộp bài & Tự động chấm điểm ==
Student -> UI : Bấm nút "Nộp bài" (hoặc Timer về 00:00 tự động gọi API)
UI -> Controller : POST /api/attempts/{id}/submit (final_answers[])
activate Controller

Controller -> Grader : gradeAttempt(attempt_id, status = 'submitted')
activate Grader

Grader -> DB : Đồng bộ lần cuối các đáp án trong final_answers[]
activate DB
Grader -> DB : UPDATE attempt_answers aa\nJOIN question_options qo ON aa.selected_option_id = qo.id\nSET aa.is_correct = qo.is_correct,\n    aa.score_earned = IF(qo.is_correct = 1, aa.max_score, 0)\nWHERE aa.attempt_id = ?
Grader -> DB : SELECT COUNT(*) as correct_count, SUM(score_earned) as total_score\nFROM attempt_answers WHERE attempt_id = ? AND is_correct = 1
DB --> Grader : Kết quả tổng hợp (correct_count, total_score)

Grader -> DB : UPDATE exam_attempts\nSET status = 'submitted', submitted_at = NOW(),\n    correct_count = ?, total_score = ?\nWHERE id = ?
DB --> Grader : Hoàn tất lưu điểm
deactivate DB

Grader -> DB : Kiểm tra cấu hình review_mode từ bảng exams
Grader --> Controller : Trả về dữ liệu kết quả tương ứng với review_mode
deactivate Grader

Controller --> UI : 200 OK (total_score, correct_count, review_details[])
deactivate Controller

UI -> UI : Xóa cache localStorage & Thoát chế độ Fullscreen
UI --> Student : Hiển thị màn hình điểm số và giải thích đáp án
deactivate UI
@enduml
```

---

## 3.5. Hướng dẫn kết xuất hình ảnh từ mã PlantUML

* **Cách 1 (VS Code):** Cài đặt extension **PlantUML** (tác giả *jebbs*), lưu các khối mã `@startuml ... @enduml` vào file `.puml`, nhấn `Alt + D` để xem trước và chọn **Export Current Diagram** dưới định dạng **SVG** hoặc **PNG**.
* **Cách 2 (Trực tuyến):** Truy cập **planttext.com** hoặc **kroki.io**, dán từng khối mã `@startuml ... @enduml` vào để tải ảnh chất lượng cao chèn vào báo cáo Word.