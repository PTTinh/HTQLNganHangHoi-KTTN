# Hướng Dẫn Triển Khai (Deploy) Lên cPanel & Tự Động Hóa CI/CD Với GitHub Actions

Tài liệu này hướng dẫn chi tiết quy trình chuẩn bị môi trường trên **cPanel**, cấu hình **GitHub Actions CI/CD** (`.github/workflows/deploy-cpanel.yml`) để tự động kiểm thử – đóng gói – cập nhật mã nguồn lên cPanel mỗi khi `git push`, cùng danh sách rà soát (Checklist) trước và sau khi vận hành thực tế.

---

## 1. Kiến Trúc Triển Khai Trên cPanel (Unified Same-Origin)

Dự án gồm **Backend Laravel 12 (PHP 8.2+)** và **Frontend React 19 (Vite 8)**. Trên môi trường Shared Hosting / CloudLinux cPanel, mô hình tối ưu và ổn định nhất là **Unified Same-Origin** (Frontend và Backend chạy chung trên một tên miền hoặc subdomain):

```text
/home/<cpanel_user>/
├── exam_app/
│   └── backend/                  # Mã nguồn Laravel 12 nằm ngoài Document Root
│       ├── app/
│       ├── bootstrap/
│       ├── config/
│       ├── database/
│       ├── routes/
│       ├── storage/              # Dữ liệu vĩnh viễn (ảnh câu hỏi, file Word/PDF, logs)
│       ├── vendor/               # Đã được GitHub Actions đóng gói sẵn (--no-dev)
│       └── .env                  # Cấu hình môi trường Production (KHÔNG bị ghi đè khi deploy)
│
└── tracnghiem.pttinh.io.vn/        # Document Root mặc định của subdomain
    ├── assets/                   # Các gói JS/CSS/Fonts đã tách chunk từ frontend/dist
    ├── index.html                # Giao diện React SPA
    ├── index.php                 # Front Controller của Laravel (tự động trỏ về ../exam_app/backend)
    ├── .htaccess                 # Điều hướng API, giữ Bearer Token Sanctum, chống lỗi 404 khi F5
    ├── .user.ini                 # Nâng giới hạn upload file Word/PDF lên 20MB trên cPanel
    └── storage -> ../exam_app/backend/storage/app/public   # Symlink thư mục file công khai
```

### Tại sao kiến trúc này tối ưu cho cPanel?
1. **Không cần Node.js hoặc Composer trên cPanel**: Toàn bộ quá trình `npm ci && npm run build` và `composer install --no-dev` được thực thi trên máy chủ của **GitHub Actions**, tránh triệt để lỗi *Out of Memory* hoặc thiếu Node.js trên Shared Hosting.
2. **Cấu hình và mã nguồn Laravel** nằm trong `exam_app/backend`, bên ngoài Document Root.
3. **Không gặp lỗi CORS & Mixed Content**: Các lời gọi API (`/api/*`) và đường dẫn ảnh đề thi (`/storage/*`) dùng đường dẫn tương đối gốc (root-relative), hoạt động đồng nhất với SSL (`https://`) của tên miền.
4. **Bảo vệ đề gốc và dự phòng `symlink()`**: Tệp Word/PDF gốc giáo viên tải lên được lưu trong `storage/app/private/imports/` và chỉ phục vụ qua API đã xác thực quyền; đồng thời route `/storage/{path}` trong `backend/routes/web.php` chỉ phục vụ thư mục ảnh câu hỏi (`questions/*`) và file mẫu (`samples/*`) khi Hosting khóa hàm `symlink()`.

---

## 2. Chuẩn Bị Môi Trường Trên cPanel (Thực Hiện 1 Lần Đầu)

### Bước 2.1. Chọn phiên bản PHP 8.2 / 8.3 và bật PHP Extensions
1. Đăng nhập vào **cPanel** -> Tìm mục **Select PHP Version** (hoặc **MultiPHP Manager**).
2. Chuyển phiên bản PHP của tên miền sang **PHP 8.2** hoặc **PHP 8.3**.
3. Trong tab **Extensions** (nếu dùng CloudLinux PHP Selector), đảm bảo đã tích chọn các tiện ích mở rộng sau:
   - `pdo_mysql`, `mysqli`, `mysqlnd` (Kết nối cơ sở dữ liệu MySQL)
   - `zip` (Bắt buộc để giải nén và bóc tách file đề thi `.docx` và xuất/nhập Excel)
   - `xml`, `dom`, `libxml`, `simplexml` (Bắt buộc để phân tích cấu trúc XML và công thức toán OMML trong Word)
   - `gd` và `fileinfo` (Kiểm tra định dạng MIME và xử lý bảng tính Excel)
   - `mbstring`, `bcmath`, `ctype`, `json`, `openssl`, `tokenizer`

### Bước 2.2. Tạo Cơ Sở Dữ Liệu MySQL
1. Trên cPanel, mở **MySQL® Database Wizard**.
2. Tạo một Database mới (ví dụ: `cpaneluser_examdb`).
3. Tạo một Database User (ví dụ: `cpaneluser_examuser`) với mật khẩu mạnh.
4. Gán quyền **ALL PRIVILEGES** cho User vào Database vừa tạo và ghi nhớ 3 thông tin: `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`.

### Bước 2.3. Tạo file `.env` trên cPanel
Sau lần chạy CI/CD đầu tiên (hoặc bạn có thể tạo trước qua **cPanel File Manager** / **Terminal**), hãy mở file `/home/<cpanel_user>/exam_app/backend/.env` và cấu hình theo mẫu Production dưới đây:

```dotenv
APP_NAME="Hệ thống Thi Trắc nghiệm"
APP_ENV=production
APP_KEY=base64:... # Sinh tự động bằng lệnh: php artisan key:generate --force
APP_DEBUG=false
APP_URL=https://tracnghiem.pttinh.io.vn
FRONTEND_URL=https://tracnghiem.pttinh.io.vn
APP_TIMEZONE=Asia/Ho_Chi_Minh

APP_LOCALE=vi
APP_FALLBACK_LOCALE=en
APP_FAKER_LOCALE=vi_VN

BCRYPT_ROUNDS=12

LOG_CHANNEL=stack
LOG_STACK=single
LOG_LEVEL=error

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=cpaneluser_examdb
DB_USERNAME=cpaneluser_examuser
DB_PASSWORD="Mat_Khau_Database_Cua_Ban"

SESSION_DRIVER=file
SESSION_LIFETIME=120
SESSION_ENCRYPT=false
SESSION_PATH=/
SESSION_DOMAIN=null

BROADCAST_CONNECTION=log
FILESYSTEM_DISK=public
PUBLIC_STORAGE_URL=/storage
QUEUE_CONNECTION=sync
CACHE_STORE=file

MAIL_MAILER=smtp
MAIL_SCHEME=smtp
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=hop-thu-du-an@gmail.com
MAIL_PASSWORD="mat-khau-ung-dung-google"
MAIL_FROM_ADDRESS=hop-thu-du-an@gmail.com
MAIL_FROM_NAME="Exam System"

EXAM_MAX_UPLOAD_SIZE_KB=15360
```

> **Lưu ý quan trọng**: Trên môi trường Production, luôn đặt `APP_ENV=production` và `APP_DEBUG=false` để không lộ stack trace khi có lỗi. Sau khi sửa `.env`, chạy `php artisan config:cache` trong thư mục `~/exam_app/backend`.

> **Lưu ý về `.cpanel.yml` và `.env` lần đầu**:
> - Kênh triển khai chuẩn là **GitHub Actions** (`.github/workflows/deploy-cpanel.yml`), vì thư mục `backend/vendor/` và `frontend/dist/` được bỏ qua trong `.gitignore` và sẽ được CI runner đóng gói tự động.
> - Khi deploy lần đầu qua SSH, workflow tự sao chép `.env.example` sang `.env` với `APP_ENV=production`, `APP_DEBUG=false`, sinh `APP_KEY` mới và tạm bỏ qua `migrate` cho tới khi bạn điền thông tin database cPanel vào `.env`.

### Bước 2.4. Thiết lập Cron Job tự động thu bài thi hết giờ
Hệ thống có lệnh `php artisan attempts:auto-submit` được lập lịch chạy mỗi phút để tự động thu bài và chấm điểm các lượt thi đã hết giờ (kể cả khi thí sinh tắt trình duyệt).
1. Trên cPanel, mở mục **Cron Jobs** (trong nhóm *Advanced*).
2. Tại phần **Add New Cron Job**:
   - **Common Settings**: Chọn `Once Per Minute (* * * * *)`.
   - **Command**:
     ```bash
     /usr/local/bin/php /home/<cpanel_user>/exam_app/backend/artisan schedule:run >> /dev/null 2>&1
     ```
     *(Thay `<cpanel_user>` bằng tên tài khoản cPanel thực tế của bạn).*
3. Nhấn **Add New Cron Job**.

### Gửi thư xác minh và khôi phục tài khoản

- Bật Xác minh 2 bước cho hộp thư gửi, tạo mật khẩu ứng dụng Google và lưu trong `MAIL_PASSWORD` trên cPanel. Đặt `FRONTEND_URL` là URL HTTPS mà người dùng dùng để truy cập React. [Mật khẩu ứng dụng Google](https://support.google.com/accounts/answer/185833) · [Cấu hình Gmail SMTP](https://support.google.com/mail/answer/7104828)
- Chạy migration trước khi bật luồng email. Dùng `php artisan schedule:list` để kiểm tra lịch `queue:work database --queue=account-mail`. Cron `schedule:run` chạy mỗi phút để xử lý hàng đợi, kể cả khi `QUEUE_CONNECTION=sync`. Cấu hình SMTP trên cPanel lấy từ nhà cung cấp gửi thư. Trên máy phát triển, dùng `composer run dev:api` trong `backend/` và cấu hình SMTP của Mailpit hoặc hộp thư thử nghiệm.
- Sau khi triển khai, dùng tài khoản thử và các hộp thư bạn kiểm soát để thử **Xác minh email**, **Đổi email** và **Quên mật khẩu**. Kiểm tra liên kết đặt lại mật khẩu mở đúng tên miền. Nếu tác vụ vẫn chờ, kiểm tra cron và đường dẫn PHP CLI. Nếu tác vụ đã thất bại, kiểm tra `php artisan queue:failed` và cấu hình SMTP. Yêu cầu mã hoặc liên kết mới nếu thư cũ đã hết hạn.
- Nếu Gmail trả `SMTP 535`, tạo mật khẩu ứng dụng mới cho đúng tài khoản trong `MAIL_USERNAME` rồi cập nhật `MAIL_PASSWORD`. Đặt `MAIL_FROM_ADDRESS` thành cùng địa chỉ hoặc địa chỉ gửi thay đã xác minh. Tải lại cấu hình và khởi động lại tiến trình gửi thư nếu đang chạy liên tục.

---

## 3. Cấu Hình GitHub Actions CI/CD Tự Động Cập Nhật Qua cPanel

File workflow đã được thiết lập sẵn tại [.github/workflows/deploy-cpanel.yml](file:///.github/workflows/deploy-cpanel.yml), gồm **2 giai đoạn (Jobs)**:
- **Job 1 (`test-and-build`)**: Tự động khởi tạo MySQL 8.0, chạy toàn bộ **132 bài kiểm thử PHPUnit** ở Backend, kiểm tra `oxlint` và chạy `vite build` ở Frontend. Nếu bất kỳ bài test nào lỗi, quá trình deploy sẽ dừng lại ngay để bảo vệ server.
- **Job 2 (`deploy-cpanel`)**: Tự động chạy khi code được gộp/đẩy lên nhánh `main` (hoặc `master`), hoặc khi kích hoạt thủ công trong tab **Actions**. Hỗ trợ **2 chế độ kết nối cPanel**:
  - **Phương án A (Khuyên dùng): Qua SSH + Rsync** (Tự động đồng bộ file + tự động chạy `migrate --force` và `config:cache`).
  - **Phương án B (Dự phòng): Qua FTP/FTPS** (Dành cho các gói Shared Hosting không cấp quyền SSH).

---

### Phương Án A (Khuyên Dùng): Cấu hình Deploy tự động qua SSH + Rsync

#### Bước 1: Tạo SSH Key trên cPanel
1. Đăng nhập **cPanel** -> Mở mục **SSH Access** (trong nhóm *Security*) -> Nhấn **Manage SSH Keys**.
2. Nhấn **Generate a New Key**:
   - **Key Name**: `github_actions`
   - **Key Password**: **Để trống (Không đặt passphrase)** để GitHub Actions có thể kết nối tự động, hoặc dùng `ssh-keygen -t ed25519 -C "github-actions" -f ~/.ssh/id_cpanel -N ""` trong mục **Terminal** của cPanel rồi chạy `cat ~/.ssh/id_cpanel.pub >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys`.
   - Nếu tạo bằng giao diện *Generate a New Key*, sau khi tạo xong hãy bấm **Manage** ở dòng Public Key `github_actions` -> Nhấn nút **Authorize** để kích hoạt khóa.
3. Tại mục **Private Keys**, nhấn **View/Download** ở dòng `github_actions` và sao chép toàn bộ nội dung Private Key (bao gồm cả dòng `-----BEGIN ... PRIVATE KEY-----` đến `-----END ... PRIVATE KEY-----`).

#### Bước 2: Thêm Secrets vào GitHub Repository
Truy cập kho mã nguồn trên GitHub -> **Settings** -> **Secrets and variables** -> **Actions** -> Tab **Secrets** -> Nhấn **New repository secret** và thêm các biến sau:

| Tên Secret | Bắt buộc | Giá trị ví dụ / Giải thích |
| :--- | :---: | :--- |
| `CPANEL_SSH_HOST` | Có | Địa chỉ IP hoặc tên miền server cPanel (ví dụ: `103.xxx.xxx.xxx` hoặc `sv1.tenmien.com`) |
| `CPANEL_SSH_USER` | Có | Tên đăng nhập cPanel của bạn (ví dụ: `nhomdoan2`) |
| `CPANEL_SSH_KEY` | Có | Toàn bộ nội dung **Private Key** vừa sao chép ở Bước 1 |
| `CPANEL_SSH_PORT` | Tùy chọn | Cổng SSH của hosting (mặc định là `22`; một số nhà cung cấp tại VN dùng cổng `2222` hoặc `2210`) |

---

### Phương Án B (Dự Phòng): Cấu hình Deploy qua FTP / FTPS (Khi Hosting khóa SSH)

Nếu gói cPanel của bạn không bật SSH Access, bạn chỉ cần bỏ trống `CPANEL_SSH_HOST` và thêm các **Secrets** sau trong GitHub (**Settings -> Secrets and variables -> Actions**):

| Tên Secret | Bắt buộc | Giá trị ví dụ / Giải thích |
| :--- | :---: | :--- |
| `CPANEL_FTP_SERVER` | Có | Địa chỉ máy chủ FTP (ví dụ: `ftp.tenmien.com` hoặc IP server) |
| `CPANEL_FTP_USERNAME` | Có | Tài khoản FTP chính của cPanel |
| `CPANEL_FTP_PASSWORD` | Có | Mật khẩu tài khoảncPanel / FTP |
| `CPANEL_FTP_PORT` | Tùy chọn | Mặc định là `21` |

> **Lưu ý khi dùng FTP**: Vì giao thức FTP không thể thực thi lệnh dòng lệnh từ xa, trong lần deploy đầu tiên hoặc khi có file migration mới trong `backend/database/migrations/`, hãy mở **cPanel Terminal** (hoặc thiết lập 1 Cron Job chạy 1 lần) để chạy lệnh:
> ```bash
> cd ~/exam_app/backend && php artisan migrate --force && php artisan optimize
> ```

---

### Document Root và GitHub Actions Variables

Trong **cPanel → Domains**, xem **Document Root** của `tracnghiem.pttinh.io.vn`. Workflow mặc định dùng thư mục `tracnghiem.pttinh.io.vn` ngay trong home của tài khoản cPanel. [Hướng dẫn xem Document Root](https://docs.cpanel.net/cpanel/domains/domains/manage-the-domain/#domain-information)

Kiểm tra các biến hiện có trong **GitHub → Settings → Secrets and variables → Actions → Variables**. Giá trị đã lưu được ưu tiên hơn mặc định của workflow.

| Biến | Mặc định | Khi cần chỉnh |
| :--- | :--- | :--- |
| `CPANEL_PUBLIC_DIR` | `~/tracnghiem.pttinh.io.vn` | Dùng Document Root chính xác cho SSH, ví dụ `~/public_html/tracnghiem.pttinh.io.vn` nếu subdomain nằm dưới `public_html`. |
| `CPANEL_FTP_PUBLIC_DIR` | `/tracnghiem.pttinh.io.vn/` | Dùng đường dẫn Document Root nhìn từ thư mục gốc của tài khoản FTP, có dấu `/` cuối. |
| `CPANEL_APP_DIR` | `~/exam_app/backend` | Đường dẫn Laravel cho SSH. Bố cục ở trên dùng giá trị mặc định để `index.php` tìm được backend. |
| `CPANEL_PHP_BIN` | `php` | Đặt đường dẫn PHP CLI nếu hosting yêu cầu, ví dụ `/opt/alt/php82/usr/bin/php`. |

Nếu chạy bằng cPanel Git Version Control, `.cpanel.yml` dùng biến `PUBLIC_DIR`. Đặt biến này theo Document Root thực tế của subdomain.

---

## 4. Vận Hành Thực Tế & Khởi Tạo Dữ Liệu Lần Đầu

### 4.1. Khởi tạo dữ liệu mẫu (Seed Data) trên cPanel
Sau khi cấu hình xong file `.env` trên cPanel và thiết lập GitHub Secrets:
1. Trên GitHub, mở tab **Actions** -> Chọn workflow **CI/CD - Test & Deploy to cPanel**.
2. Nhấn nút **Run workflow** -> Tích chọn ô **`Chạy php artisan db:seed --force sau khi migrate`** -> Nhấn **Run workflow**.
3. Hệ thống sẽ tự động tạo cấu trúc bảng và nạp dữ liệu mẫu (chỉ nạp 1 lần, nếu đã tồn tại tài khoản `admin@demo.vn` thì Seeder sẽ tự động bỏ qua để không tạo trùng dữ liệu):
   - **Quản trị viên (Admin)**: `admin@demo.vn` / Mật khẩu: `password`
   - **Giáo viên (Teacher)**: `teacher@demo.vn` / Mật khẩu: `password`
   - **Sinh viên (Student)**: `student1@demo.vn` .. `student30@demo.vn` / Mật khẩu: `password`

> **Khuyến nghị bảo mật**: Ngay sau khi đăng nhập thành công bằng `admin@demo.vn` trên môi trường Production, hãy vào mục **Hồ sơ cá nhân** để **Đổi mật khẩu** ngay lập tức!

### 4.2. Quy trình cập nhật code hàng ngày
Mỗi khi bạn sửa code ở máy cá nhân và muốn cập nhật lên website cPanel:
```bash
git add .
git commit -m "feat: cap nhat tinh nang moi"
git push origin main
```
GitHub Actions sẽ tự động chạy toàn bộ 132 bài test, build lại giao diện React, đồng bộ lên cPanel, chạy migration mới (nếu có) và làm mới cache mà **không làm mất ảnh câu hỏi, không làm mất file `.env` và không làm gián đoạn dữ liệu đang thi**.

---

## 5. Xử Lý Sự Cố Thường Gặp Trên cPanel (Troubleshooting)

| Triệu chứng / Lỗi | Nguyên nhân phổ biến | Cách khắc phục nhanh |
| :--- | :--- | :--- |
| **Lỗi 500 Internal Server Error** ngay khi mở trang | Chưa có file `.env`, thiếu `APP_KEY`, hoặc sai quyền ghi thư mục `storage`. | Kiểm tra file `~/exam_app/backend/storage/logs/laravel.log`. Chạy `chmod -R 775 ~/exam_app/backend/storage ~/exam_app/backend/bootstrap/cache` và `php artisan key:generate --force`. |
| **Đăng nhập xong nhưng gọi API báo 401 Unauthenticated** | Apache CGI/FastCGI trên cPanel cắt bỏ header `Authorization: Bearer ...`. | Kiểm tra `.htaccess` trong Document Root có dòng `RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]`. |
| **Bấm F5 tại trang `/login` hoặc `/teacher/exams` bị báo lỗi 404** | Thiếu `.htaccess` trong Document Root hoặc `index.php` chưa trỏ đúng về Laravel. | Kiểm tra `.htaccess` trong Document Root và bật *Show Hidden Files (dotfiles)* trong cPanel File Manager nếu cần. |
| **Upload file Word/PDF báo lỗi dung lượng hoặc lỗi 500 khi bóc tách** | Giới hạn `upload_max_filesize` mặc định của cPanel là 2MB hoặc chưa bật extension `zip`, `dom`, `xml`. | Kiểm tra `.user.ini` trong Document Root và bật `zip`, `xml`, `dom`, `gd`, `fileinfo` trong **Select PHP Version → Extensions**. |
| **Ảnh trong câu hỏi Word không hiển thị** | Thiếu symlink `storage` trong Document Root hoặc cache route dự phòng đã cũ. | Chạy `cd ~/exam_app/backend && php artisan optimize:clear`. Route `/storage/{path}` phục vụ ảnh và file mẫu khi hosting giới hạn symlink. |
