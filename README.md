# Hệ thống Quản lý Ngân hàng Câu hỏi & Thi Trắc nghiệm Trực tuyến

Ứng dụng web tổ chức thi trắc nghiệm trực tuyến với quy trình khép kín từ quản lý tài khoản, môn học, lớp học, xây dựng ngân hàng câu hỏi (nhập thủ công hoặc bóc tách từ Word/PDF), tạo đề thi cố định/ma trận, làm bài chống gian lận theo thời gian thực phía máy chủ đến chấm điểm, phân tích chất lượng đề và tự luyện.

---

## 1. Tổng quan kiến trúc & Công nghệ

Dự án gồm hai ứng dụng độc lập giao tiếp qua REST API:

| Thành phần | Công nghệ chính | Thư mục |
| --- | --- | --- |
| **Backend API** | PHP 8.2+, Laravel 12, Laravel Sanctum 4 (Bearer Token), MySQL | `backend/` |
| **Xử lý tài liệu & Excel** | `ZipArchive` + `DOMDocument`/`DOMXPath` (DOCX + OMML → LaTeX), `smalot/pdfparser` (PDF có lớp text), `maatwebsite/excel` | `backend/app/Services/DocumentParser/` |
| **Lập lịch tự động** | Laravel Scheduler (thu bài, xử lý thư tài khoản và dọn đăng ký/mã đặt lại mật khẩu hết hạn) | `backend/routes/console.php` |
| **Frontend SPA** | React 19, Vite 8, React Router 7, Ant Design 6, Zustand, Axios, Recharts | `frontend/` |
| **Soạn thảo & Công thức** | CodeMirror 6 (`@uiw/react-codemirror`), `docx-preview`, KaTeX, DOMPurify | `frontend/src/components/` |
| **Kiểm thử & Lint** | PHPUnit 11, Laravel Pint (`backend/`); Oxlint (`frontend/`) | `backend/tests/`, `frontend/.oxlintrc.json` |

---

## 2. Vai trò & Chức năng chính

### Quản trị viên (`admin`)
- **Dashboard tổng quan**: Theo dõi số lượng người dùng, môn học, lớp học, câu hỏi, kỳ thi và lượt thi.
- **Quản lý người dùng**: Duyệt giáo viên đã xác minh email, thêm/sửa/khóa tài khoản, đổi trạng thái hàng loạt, đặt lại mật khẩu, tải file mẫu và nhập danh sách người dùng từ Excel (`.xlsx`).
- **Quản lý môn học**: CRUD danh mục môn học.
- **Quản trị & vận hành hệ thống**: Điều phối giáo viên phụ trách lớp học, đóng khẩn cấp kỳ thi qua API, duyệt hoặc từ chối câu hỏi đề xuất đưa lên ngân hàng chung, theo dõi nhật ký (vi phạm phòng thi, bóc tách tài liệu, phản hồi câu hỏi) và cấu hình tham số hệ thống (`SystemSetting`: dung lượng upload tối đa, thời gian ân hạn nộp bài, số cảnh báo vi phạm mặc định, học kỳ, tên đơn vị, bật/tắt mục tự luyện).
- Quản trị viên đồng thời có quyền truy cập các chức năng nghiệp vụ của giáo viên.

### Giáo viên (`teacher`)

- **Tài khoản**. Giáo viên có thể tự đăng ký, xác minh email rồi chờ quản trị viên duyệt. Quản trị viên cũng có thể cấp tài khoản hoặc nhập danh sách từ Excel.
- **Lớp học & Sổ điểm**: Tạo/quản lý lớp học theo mã lớp, thêm sinh viên hoặc duyệt yêu cầu tham gia, xem và xuất bảng điểm lớp ra Excel.
- **Ngân hàng câu hỏi & Chuyên đề**: Phân loại câu hỏi theo cây chuyên đề cha–con; tạo/sửa câu hỏi trắc nghiệm chọn một đáp án đúng (2–6 phương án) với 4 mức độ Bloom (`remember`, `understand`, `apply`, `high_apply`), hỗ trợ công thức toán LaTeX/KaTeX, hình ảnh, nhân bản, thao tác hàng loạt, đề xuất công khai và trả lời phản hồi báo lỗi câu hỏi từ sinh viên.
- **Nhập đề thi từ Word / PDF**: Tải lên tệp `.docx` hoặc `.pdf` (có lớp văn bản) để tự động trích xuất văn bản, hình ảnh trong `.docx`, chuyển đổi công thức toán học OMML sang LaTeX và nhận diện cấu trúc câu hỏi/bảng đáp án; lưu bản nháp và chỉnh sửa trên màn hình Split-Screen đồng bộ hai chiều theo thời gian thực giữa danh sách thẻ câu hỏi (`ExamReviewCard`) và trình soạn thảo CodeMirror 6 (`ExamTextEditor`), kèm xem trước tài liệu gốc.
- **Tổ chức & Giám sát kỳ thi**:
  - Hỗ trợ đề **cố định** (`fixed`) và đề **ma trận** (`matrix` — rút ngẫu nhiên theo chuyên đề và mức độ Bloom).
  - Cấu hình thời gian làm bài, khung giờ mở/đóng, số lượt thi tối đa, thang điểm, đảo câu hỏi/phương án, mật khẩu vào thi, giới hạn cảnh báo vi phạm và chế độ xem lại bài (`no_review`, `score_only`, `full_review`, `after_closed`).
  - Giám sát tiến độ thí sinh, cộng giờ, buộc nộp bài, reset lượt thi, xem phổ điểm, phân tích độ khó/chất lượng câu hỏi (item analysis) và xuất báo cáo Excel.

### Sinh viên / Học sinh (`student`)
- **Đăng ký & Lớp học**: Học viên tự đăng ký, xác minh email bằng OTP rồi đăng nhập. Mã sinh viên tự khai cần được quản trị viên xác nhận trước khi dùng để thêm vào lớp theo mã sinh viên. Học viên cũng có thể tham gia bằng mã lớp và tìm kỳ thi bằng mã đề.
- **Phòng thi trực tuyến toàn màn hình**: Đếm ngược thời gian theo máy chủ, lưu nháp và đồng bộ đáp án tự động, giữ nguyên thứ tự câu hỏi/phương án khi tải lại trang, ghi nhận hành vi bất thường (`tab_switch`, `window_blur`, `exit_fullscreen`, `copy_paste`), tự động nộp bài khi hết giờ hoặc quá ngưỡng cảnh báo.
- **Kết quả & Phản hồi**: Xem điểm số, lời giải/đáp án đúng theo cấu hình `review_mode` của đề thi và gửi báo lỗi khi xem được chi tiết câu hỏi trên trang kết quả.
- **Sổ tay lỗi sai & Tự luyện**: Ôn tập lại các câu từng trả lời sai trong kỳ thi và tự tải lên tệp Word/PDF để tạo bộ đề tự luyện cá nhân (tách biệt với sổ điểm chính thức).

---

## 3. Cấu trúc thư mục

```text
DoAn2/
├── .github/workflows/
│   └── deploy-cpanel.yml         # CI/CD: chạy PHPUnit, Oxlint, Vite build và deploy cPanel
├── .cpanel.yml                   # Cấu hình deploy dự phòng qua cPanel Git Version Control
├── AGENTS.md                     # Hướng dẫn kỹ thuật & quy ước phát triển trong repo
├── backend/                      # Ứng dụng Laravel 12 REST API
│   ├── app/
│   │   ├── Console/Commands/     # Lệnh Artisan attempts:auto-submit, auth:prune-pending-registrations
│   │   ├── Enums/                # Role, Difficulty, ExamType, ReviewMode, AttemptStatus, ViolationType
│   │   ├── Http/Controllers/Api/ # Controllers theo vai trò: Auth, AccountSecurity, Admin, Teacher, Student
│   │   ├── Models/               # Eloquent models
│   │   └── Services/             # Nghiệp vụ thi, chấm điểm, thống kê, bóc tách DOCX/PDF/OMML
│   ├── config/                   # Cấu hình hệ thống (exam.php, document_parser.php, cors.php, ...)
│   ├── database/
│   │   ├── migrations/           # Schema CSDL MySQL
│   │   └── seeders/              # DatabaseSeeder (tài khoản và dữ liệu mẫu)
│   ├── routes/
│   │   ├── api.php               # Toàn bộ API endpoints (/api/*)
│   │   ├── console.php           # Lịch thu bài, gửi thư, dọn đăng ký và token đặt lại mật khẩu
│   │   └── web.php               # Fallback /storage/{path} và phục vụ SPA khi build production
│   ├── storage/app/public/samples/ # File đề thi mẫu (de_thi_mau.docx)
│   ├── tests/                    # Unit & Feature tests (PHPUnit)
│   ├── .env.example              # Mẫu biến môi trường Backend
│   └── phpunit.xml               # Cấu hình test dùng DB doan2_exam_test
├── frontend/                     # Ứng dụng React 19 + Vite 8
│   ├── src/
│   │   ├── api/client.js         # Axios instance & interceptor gắn Bearer Token
│   │   ├── components/           # MathContent, RoleGuard, import/, practice/, ui/
│   │   ├── layouts/AppLayout.jsx # Layout dùng chung theo vai trò
│   │   ├── pages/                # Các trang auth/, admin/, teacher/, student/
│   │   ├── stores/authStore.js   # State đăng nhập (Zustand)
│   │   ├── styles/ & theme/      # Design tokens, CSS và cấu hình theme Ant Design
│   │   ├── utils/                # examTextParser.js, practiceDeckUtils.js, ui.js
│   │   └── router.jsx            # Định tuyến & bảo vệ route theo vai trò
│   └── vite.config.js            # Cấu hình port 5173 và proxy /api, /storage -> 127.0.0.1:8000
└── docs/                         # Tài liệu thiết kế, báo cáo rà soát và hướng dẫn deploy cPanel
```

---

## 4. Yêu cầu môi trường (Prerequisites)

- **PHP** `>= 8.2` với các extensions: `pdo_mysql`, `mbstring`, `xml`, `dom`, `libxml`, `simplexml`, `zip`, `gd`, `fileinfo`, `bcmath`, `openssl`, `ctype`, `tokenizer`
- **Composer** `2.x`
- **Node.js** `20.19.x` trở lên trong nhánh 20, hoặc `22.12.0` trở lên (CI dùng nhánh 22) và **npm**
- **MySQL** `8.0` (hoặc MariaDB tương thích)

> **Lưu ý về xử lý tài liệu**:
> - Extension `zip`, `xml`, `dom`, `libxml`, `simplexml` bắt buộc phải bật để bóc tách file `.docx` (ảnh + công thức toán OMML) và nhập/xuất Excel.
> - Tính năng đọc `.pdf` sử dụng `smalot/pdfparser`, yêu cầu tệp PDF phải có lớp văn bản (không hỗ trợ OCR file PDF dạng ảnh scan).

---

## 5. Hướng dẫn Setup & Chạy ở Local (Development)

### Bước 1: Clone mã nguồn và tạo cơ sở dữ liệu

```bash
git clone <url-repository>
cd DoAn2
```

Tạo database MySQL trống cho ứng dụng (và một database riêng nếu muốn chạy bộ test tự động):

```sql
CREATE DATABASE doan2_exam CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE doan2_exam_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### Bước 2: Cài đặt & khởi chạy Backend (`backend/`)

Từ thư mục gốc của repo, mở terminal cho backend.

```powershell
cd backend
composer install
```

Tạo tệp `.env` từ `.env.example` nếu chưa có:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Lệnh tương ứng trong Bash trên Linux hoặc macOS.

```bash
[ -f .env ] || cp .env.example .env
```

Kiểm tra và chỉnh các thông số kết nối MySQL trong `backend/.env`:

```dotenv
APP_URL=http://127.0.0.1:8000
APP_TIMEZONE=Asia/Ho_Chi_Minh

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=doan2_exam
DB_USERNAME=root
DB_PASSWORD=

FILESYSTEM_DISK=public
PUBLIC_STORAGE_URL=/storage
EXAM_MAX_UPLOAD_SIZE_KB=15360
```

Ở lần cài mới, chỉ chạy `php artisan key:generate` khi `APP_KEY` còn trống. Khi cài lại, giữ khóa của môi trường hiện tại. Sau khi đã định cấu hình đúng database, chạy migration và tạo liên kết tới tài nguyên công khai.

```powershell
php artisan migrate
php artisan storage:link   # Tạo liên kết public/storage -> storage/app/public
```

Nếu cần dữ liệu trình diễn, chạy `php artisan db:seed` trên database phát triển đã chọn.

Khởi chạy Laravel API trên cổng `8000` cùng tiến trình gửi email xác minh, đổi email và đặt lại mật khẩu.

```powershell
composer run dev:api
```

Cấu hình mẫu dùng Mailpit trên cổng SMTP `1025`, hộp thư thử nghiệm mở tại `http://127.0.0.1:8025` khi Mailpit đang chạy. Nếu đã có SMTP trong `backend/.env`, giữ cấu hình đó. Đặt `FRONTEND_URL` thành địa chỉ React đang chạy để liên kết đặt lại mật khẩu mở đúng trang.

Để chạy cả lịch thu bài, mở API và scheduler ở hai terminal riêng bằng các lệnh dưới đây. Scheduler thu bài và xử lý hàng đợi `account-mail` mỗi phút, dọn đăng ký chờ hết hạn mỗi 15 phút và dọn token đặt lại mật khẩu hằng ngày.

```powershell
php artisan serve --host=127.0.0.1 --port=8000
php artisan schedule:work
```

### Bước 3: Cài đặt & khởi chạy Frontend (`frontend/`)

Mở terminal thứ hai ở thư mục gốc của repo cho frontend.

```powershell
cd frontend
npm ci
npm run dev
```

Mặc định Vite chạy ở địa chỉ `http://localhost:5173` và tự động proxy các request `/api` và `/storage` sang `http://127.0.0.1:8000` (cấu hình trong `frontend/vite.config.js`).

> **Lưu ý**:
> - Không dùng `composer run dev` trong `backend/` để khởi chạy giao diện React vì lệnh đó chạy cấu hình Vite mặc định của Laravel, trong khi ứng dụng React nằm tách riêng trong `frontend/`.
> - Khi build tách rời ở domain/API khác, có thể khai báo biến môi trường `VITE_API_BASE_URL` (mặc định là `/api` trong `frontend/src/api/client.js`).

---

## 6. Tài khoản mẫu sau khi chạy Seeder

`DatabaseSeeder` sẽ tự động bỏ qua nếu tài khoản `admin@demo.vn` đã tồn tại để tránh trùng lặp dữ liệu. Toàn bộ tài khoản mẫu đều dùng chung mật khẩu `password`:

| Vai trò | Email | Ghi chú dữ liệu mẫu |
| --- | --- | --- |
| **Quản trị viên (`admin`)** | `admin@demo.vn` | Quản trị toàn hệ thống |
| **Giáo viên (`teacher`)** | `teacher@demo.vn`, `teacher2@demo.vn` | Bộ dữ liệu có 3 môn học dùng chung. Giáo viên thứ nhất phụ trách 18 câu hỏi, 2 lớp (`MMT001`, `WEB002`), 1 đề cố định (`EXAMFIX01`) và 1 đề ma trận (`EXAMMTX02`) |
| **Sinh viên (`student`)** | `student1@demo.vn` … `student30@demo.vn` | Mã sinh viên `SV0001`–`SV0030` (25 sinh viên đã duyệt vào lớp `MMT001`, 5 sinh viên đang chờ duyệt) |

---

## 7. Kiểm thử, Lint & Build

### Backend (`backend/`)
> **Quan trọng**: `backend/phpunit.xml` cấu hình MySQL tại `127.0.0.1:3306` với database `doan2_exam_test`. Feature tests chạy migration và có thể làm mới toàn bộ database test, vì vậy hãy đảm bảo PHPUnit luôn trỏ đúng tới `doan2_exam_test`, tuyệt đối không trỏ vào database dữ liệu chính.

```powershell
cd backend
composer test                              # Xóa config cache và chạy toàn bộ Unit + Feature tests
php artisan test --filter=AttemptFlowTest  # Chạy riêng một lớp/nhóm test
./vendor/bin/pint --dirty                  # Chuẩn hóa style code PHP cho các file đã sửa
```

### Frontend (`frontend/`)
```powershell
cd frontend
node --test tests/practiceExamText.test.js  # Kiểm tra bộ phân tích văn bản đề tự luyện
npm run lint     # Kiểm tra mã nguồn bằng Oxlint
npm run build    # Đóng gói bản production vào frontend/dist/
```

---

## 8. Triển khai Production (cPanel & GitHub Actions)

Dự án hỗ trợ đóng gói theo mô hình **Unified Same-Origin** thông qua GitHub Actions (`.github/workflows/deploy-cpanel.yml`):
- Pull request vào `main`/`master` chạy PHPUnit, lint và build. Sau khi các kiểm tra đạt, push vào hai nhánh này hoặc chạy thủ công qua `workflow_dispatch` sẽ đóng gói backend và frontend. Job chuyển tệp qua SSH/Rsync hoặc FTP/FTPS khi đã cấu hình kết nối cPanel.
  - Backend Laravel đặt ngoài web root tại `~/exam_app/backend` (bảo vệ `.env` và `storage/`).
  - Bản build React (`frontend/dist`) cùng `index.php`, `.htaccess`, `.user.ini` đặt tại `~/tracnghiem.pttinh.io.vn` theo mặc định. Nếu cPanel hiển thị Document Root khác, đặt biến GitHub Actions `CPANEL_PUBLIC_DIR` cho SSH hoặc `CPANEL_FTP_PUBLIC_DIR` cho FTP.
- Thiết lập Cron Job chạy mỗi phút trên cPanel để thực hiện các tác vụ của scheduler, gồm thu bài và gửi thư tài khoản.
  ```bash
  /usr/local/bin/php /home/<cpanel_user>/exam_app/backend/artisan schedule:run >> /dev/null 2>&1
  ```

Xem hướng dẫn chi tiết từng bước tại [docs/HUONG_DAN_DEPLOY_CPANEL_CICD.md](docs/HUONG_DAN_DEPLOY_CPANEL_CICD.md).

---

## 9. Tài liệu tham khảo trong repository

- [AGENTS.md](AGENTS.md) — Bản đồ mã nguồn, quy ước phát triển và kiểm thử.
- [docs/HUONG_DAN_DEPLOY_CPANEL_CICD.md](docs/HUONG_DAN_DEPLOY_CPANEL_CICD.md) — Hướng dẫn chi tiết cấu hình cPanel và GitHub Actions CI/CD.
- [Báo cáo rà soát ngày 07/12/2026](docs/bao_cao_du_an_ra_soat_2026_12_07.md) — Kết quả kiểm tra trên mã hiện hành, trạng thái R01–R16 và các hạng mục cần xử lý.
- [Báo cáo tháng 11/2026](docs/bao_cao_du_an_ra_soat_2026_11_06.md) — Mốc lịch sử về kiến trúc, CSDL, UML, API và nghiệp vụ.
- [docs/t_i_li_u_thi_t_k_h_th_ng_thi_tr_c_nghi_m.md](docs/t_i_li_u_thi_t_k_h_th_ng_thi_tr_c_nghi_m.md) & [docs/tai_lieu_thiet_ke_he_thong_cap_nhat.md](docs/tai_lieu_thiet_ke_he_thong_cap_nhat.md) — Tài liệu thiết kế hệ thống gốc và bản cập nhật.
