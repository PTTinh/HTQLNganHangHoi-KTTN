# Hướng Dẫn Triển Khai (Deploy) Lên cPanel & Tự Động Hóa CI/CD Với GitHub Actions

GitHub Actions kiểm thử và đóng gói Laravel cùng React. Có thể cập nhật website từ Git™ Version Control trong trình duyệt, tự động qua SSH hoặc FTP/FTPS, hoặc đưa gói đã build lên qua File Manager.

**Bản nâng cấp ca thi 11/12/2026:** xem [runbook triển khai, API và nghiệm thu dưới 100 người](nang_cap_thi_duoi_100_nguoi_2026_12_11.md). Backend và bốn migration ngày 11/12 cần lên trước frontend; chỉ tạo kỳ thi mới sau khi frontend hỗ trợ UUID phiên ghi đã lên. Giữ APP_KEY và cấu hình hiện có. Đóng đề khóa đáp án ngay, cron `attempts:auto-submit` chấm tiếp theo nhóm nên phải xác nhận cron mỗi phút hoạt động. AI rà đề mặc định tắt, chỉ bật sau nghiệm thu tải và cấu hình ngân sách.

Trước khi mở ca, kiểm tra `php artisan migrate:status` có đủ các bước `000001` đến `000004` ngày 11/12. Thử bằng một lượt thử trên staging. Gửi nhắc nhở, bấm **Đã đọc** ở máy sinh viên, kiểm tra giờ xác nhận ở máy giám thị, sau đó thu bài và đối chiếu lý do công khai trên biên nhận. Cả hai thao tác ghi thành công khi máy chủ trả kết quả. Nếu cần lùi frontend, giữ schema mở rộng cùng nhật ký đã phát sinh.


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
4. **Bảo vệ đề gốc và dự phòng `symlink()`**: Tệp Word/PDF mới do giáo viên tải lên được lưu trong `storage/app/private/imports/` và chỉ phục vụ qua API đã xác thực quyền; đồng thời route `/storage/{path}` trong `backend/routes/web.php` chỉ phục vụ thư mục ảnh câu hỏi (`questions/*`) và file mẫu (`samples/*`) khi Hosting khóa hàm `symlink()`.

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
# Giữ khóa đã cấp cho môi trường này. Chỉ sinh khóa cho lần khởi tạo mới.
APP_KEY=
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

Nếu `.env` đã tồn tại, cập nhật từng biến cần thiết và giữ `APP_KEY` hiện có. Mẫu minh họa để trống trường khóa cho bản cài mới. Sau khi điền database, áp dụng migration theo phương án triển khai đang dùng ở mục 3.

### Bước 2.4. Lập lịch thu bài và xử lý thư tài khoản
Hệ thống có lệnh `php artisan attempts:auto-submit` được lập lịch chạy mỗi phút để tự động thu bài và chấm điểm các lượt thi đã hết giờ (kể cả khi thí sinh tắt trình duyệt). Cùng lịch đó, worker `account-mail` chạy mỗi phút, `auth:prune-pending-registrations` dọn đăng ký chưa xác minh mỗi 15 phút và `auth:clear-resets` dọn token đặt lại mật khẩu hằng ngày.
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

Workflow kiểm tra pull request vào `main`/`master`, push lên hai nhánh này và yêu cầu chạy thủ công. [Cấu hình GitHub Actions](../.github/workflows/deploy-cpanel.yml)

- **Kiểm tra và build.** Job `test-and-build` chạy PHPUnit với MySQL 8.0 và PHP 8.2, sau đó chạy `npm ci`, `npm run lint` và `npm run build` với Node 22. Ba bài test frontend cho đề tự luyện hiện được chạy riêng bằng `node --test tests/practiceExamText.test.js` trong `frontend/`.
- **Đóng gói và cập nhật.** Job `deploy-cpanel` tạo artifact `cpanel-release` sau khi kiểm tra thành công trên push vào `main`/`master` hoặc khi chạy thủ công. Chế độ `git` xuất bản gói của nhánh `main` lên `cpanel-release` để cPanel lấy qua HTTPS. Chế độ `ftp` chọn FTP/FTPS, `ssh` chọn SSH và `manual` chỉ đóng gói. Với `auto` hoặc để trống, job chọn FTP/FTPS nếu có `CPANEL_FTP_SERVER`. Khi thiếu secret host FTP, job chọn SSH nếu có secret host SSH. Khi thiếu cả hai, job chỉ đóng gói. Artifact được tải lên trước bước kết nối hosting.

### Phương án Git™ Version Control trên cPanel

Phương án này dùng cho website đã cài Laravel tại `~/exam_app/backend` và Document Root `~/tracnghiem.pttinh.io.vn`. GitHub Actions cài Composer và build React, rồi xuất cả hai gói lên nhánh `cpanel-release`. cPanel lấy nhánh phát hành qua HTTPS. Người vận hành bấm triển khai từ trình duyệt.

#### 1. Xuất bản nhánh phát hành trên GitHub

1. Trong **Settings → Secrets and variables → Actions → Variables**, tạo hoặc đổi biến `CPANEL_DEPLOY_MODE` thành `git`.
2. Push workflow đã cập nhật lên `main`. Hoặc nếu commit cần phát hành đã ở `main` và có cấu hình mới, mở **Actions → CI/CD - Test & Deploy to cPanel → Run workflow**, chọn `main` và để trống `manual_upload`.
3. Mở lần chạy tương ứng. Đợi **Verify Tests & Build SPA**, **Package & Deploy to cPanel** và **Publish cPanel Git Release** hoàn tất. Trên GitHub, mở **Code** và chọn nhánh `cpanel-release`. Tệp `source-commit.txt` chứa mã commit nguồn đã build. Nhánh này được GitHub Actions cập nhật bằng `GITHUB_TOKEN` và quyền `contents: write` của riêng job xuất bản. [Quyền của `GITHUB_TOKEN`](https://docs.github.com/en/actions/concepts/security/github_token)

#### 2. Chọn nhánh trên cPanel

1. Vào **Git™ Version Control → Manage** của repo `HTQLNganHangHoi-KTTN`. Trong **Basic Information**, kiểm tra **Remote URL** là `https://github.com/PTTinh/HTQLNganHangHoi-KTTN.git`.
2. Nếu đang ở `main`, vào **Pull or Deploy → Update from Remote** một lần để lấy thông tin nhánh mới. Quay lại **Basic Information → Checked-Out Branch**, chọn `cpanel-release` và bấm **Update**.
3. Kiểm tra **Currently Checked-Out Branch** là `cpanel-release`. Tại thời điểm này cPanel chỉ mới cập nhật bản sao Git. Nếu chưa thấy nhánh, kiểm tra lại job **Publish cPanel Git Release** và Remote URL. Repo do cPanel quản lý cần sạch để chuyển nhánh và triển khai. [Hướng dẫn Git™ Version Control](https://docs.cpanel.net/cpanel/files/git-version-control/)

#### 3. Cập nhật website

1. Xác nhận **Domains → Document Root** đúng với `~/tracnghiem.pttinh.io.vn`. Sao lưu website và database, rồi chọn thời điểm ngoài ca thi. Nếu `.htaccess` trên hosting có cấu hình Apache riêng, đối chiếu trước vì bản phát hành đưa `.htaccess` của dự án vào Document Root.
2. Vào **Pull or Deploy → Update from Remote**, kiểm tra HEAD của nhánh phát hành rồi chọn **Deploy HEAD Commit**. Script kiểm tra gói, cấu hình Laravel và PHP CLI 8.2 trở lên trước khi chép backend. Sau đó chạy `config:clear`, `migrate --force`, `optimize:clear` và cập nhật web root. `.env`, dữ liệu trong `storage/`, liên kết `storage` và `.user.ini` đang có được giữ lại. Khi hoàn tất, `exam_app/backend/storage/app/cpanel-release.txt` ghi commit nguồn đã triển khai. [Quy trình pull deployment](https://docs.cpanel.net/knowledge-base/web-services/guide-to-git-set-up-deployment/)
3. Kiểm tra **Last Deployment Information → Last Deployed SHA**, sau đó mở trực tiếp `/login` và đăng nhập bằng tài khoản thử. **Last Deployed SHA** là mã commit nhánh phát hành, còn `cpanel-release.txt` ghi mã trên `main`. Nếu triển khai lỗi, đọc log cPanel để biết bước dừng trước khi thử lại hoặc khôi phục từ bản sao lưu. Khi lỗi liên quan PHP CLI hoặc quyền chạy lệnh, nhờ nhà cung cấp kiểm tra tác vụ Git Deployment. [Log triển khai cPanel](https://docs.cpanel.net/knowledge-base/web-services/guide-to-git-advanced-configuration-and-troubleshooting/)

Ở các lần sau, push lên `main`, đợi job xuất bản thành công rồi bấm **Update from Remote → Deploy HEAD Commit** trên repo đã chọn `cpanel-release`.

---

### Phương án A · Triển khai qua SSH và Rsync

#### Bước 1: Tạo SSH Key trên cPanel
1. Đăng nhập **cPanel** -> Mở mục **SSH Access** (trong nhóm *Security*) -> Nhấn **Manage SSH Keys**.
2. Nhấn **Generate a New Key**:
   - **Key Name**: `github_actions`
   - **Key Password**: Nếu đặt passphrase, khai báo thêm secret `CPANEL_SSH_PASSPHRASE`. Có thể tạo khóa bằng `ssh-keygen -t ed25519 -C "github-actions" -f ~/.ssh/id_cpanel -N ""` trong mục **Terminal** của cPanel rồi chạy `cat ~/.ssh/id_cpanel.pub >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys`.
   - Nếu tạo bằng giao diện *Generate a New Key*, sau khi tạo xong hãy bấm **Manage** ở dòng Public Key `github_actions` -> Nhấn nút **Authorize** để kích hoạt khóa.
3. Tại mục **Private Keys**, nhấn **View/Download** ở dòng `github_actions` và sao chép toàn bộ nội dung Private Key (bao gồm cả dòng `-----BEGIN ... PRIVATE KEY-----` đến `-----END ... PRIVATE KEY-----`).

#### Bước 2: Thêm Secrets vào GitHub Repository
Truy cập kho mã nguồn trên GitHub -> **Settings** -> **Secrets and variables** -> **Actions** -> Tab **Secrets** -> Nhấn **New repository secret** và thêm các biến sau:

| Tên Secret | Bắt buộc | Giá trị ví dụ / Giải thích |
| :--- | :---: | :--- |
| `CPANEL_SSH_HOST` | Có | Địa chỉ IP hoặc tên miền server cPanel (ví dụ: `103.xxx.xxx.xxx` hoặc `sv1.tenmien.com`) |
| `CPANEL_SSH_USER` | Có | Tên đăng nhập cPanel của bạn (ví dụ: `nhomdoan2`) |
| `CPANEL_SSH_KEY` | Có | Toàn bộ nội dung **Private Key** vừa sao chép ở Bước 1 |
| `CPANEL_SSH_PASSPHRASE` | Khi khóa có passphrase | Passphrase của khóa SSH dùng để triển khai. |
| `CPANEL_SSH_PORT` | Tùy chọn | Cổng SSH của hosting (mặc định là `22`; một số nhà cung cấp tại VN dùng cổng `2222` hoặc `2210`) |

---

Workflow cũng nhận các secret `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, `SSH_PORT` và `SSH_PASSPHRASE`. Khi có cả hai tên cho một giá trị, workflow ưu tiên tên `SSH_*`.

Đặt `CPANEL_DEPLOY_MODE=ssh` trong **Repository variables** nếu muốn dùng SSH khi repo cũng có cấu hình FTP. Khi chạy thủ công, có thể chọn `deploy_mode=ssh` ngay trong **Run workflow**.

### Phương án B · Triển khai qua FTPS

1. Trong **cPanel → FTP Accounts**, dùng tài khoản FTP đã có nếu đăng nhập được. Nếu tạo mới cho hai thư mục của dự án, điền hai tài khoản như sau. Dùng **Password Generator** hoặc đặt mật khẩu riêng, rồi chọn **Create FTP Account**. [Hướng dẫn FTP Accounts](https://docs.cpanel.net/cpanel/files/ftp-accounts/)

   | Log In | Domain | Directory tính từ `/home/<cpanel_user>/` |
   | --- | --- | --- |
   | `deploy-backend` | `pttinh.io.vn` | `exam_app/backend` |
   | `deploy-web` | `pttinh.io.vn` | `tracnghiem.pttinh.io.vn` |

2. Bấm **Configure FTP Client** cho từng tài khoản và lấy username đầy đủ cùng cổng trong **Manual Settings**. Thử đăng nhập bằng FileZilla hoặc WinSCP với **FTP over TLS**, dùng hostname máy chủ do hosting cung cấp cho TLS. Với FTPS explicit, cổng thường là `21`. Tài khoản backend phải nhìn thấy `artisan` ở `/`, tài khoản web phải nhìn thấy `index.html` và `index.php` ở `/`. [Cách xác định thông số FTP](https://docs.cpanel.net/knowledge-base/ftp/how-to-upload-files-with-ftp/)
3. Trong **GitHub → Settings → Secrets and variables → Actions → Secrets**, khai báo các giá trị tương ứng:

   | Secret | Giá trị |
   | --- | --- |
   | `CPANEL_FTP_SERVER` | Hostname FTPS của máy chủ, ví dụ `server.example.com` |
   | `CPANEL_FTP_PORT` | Cổng trong **Manual Settings**, mặc định `21` |
   | `CPANEL_FTP_BACKEND_USERNAME` và `CPANEL_FTP_BACKEND_PASSWORD` | Tài khoản FTP giới hạn ở backend |
   | `CPANEL_FTP_PUBLIC_USERNAME` và `CPANEL_FTP_PUBLIC_PASSWORD` | Tài khoản FTP giới hạn ở Document Root |

4. Trong tab **Variables**, đặt `CPANEL_FTP_BACKEND_DIR=/` và `CPANEL_FTP_PUBLIC_DIR=/` khi hai tài khoản đã được giới hạn như trên. Nếu dùng lại một tài khoản mà `/` chứa được cả `exam_app` và `tracnghiem.pttinh.io.vn`, dùng cặp `CPANEL_FTP_USERNAME` và `CPANEL_FTP_PASSWORD` trong **Secrets** cùng hai đường dẫn mặc định `/exam_app/backend/` và `/tracnghiem.pttinh.io.vn/`. Đường dẫn luôn tính từ `/` sau khi đăng nhập FTP.
5. Nếu chuẩn bị push workflow lần đầu và muốn kiểm tra trước khi cập nhật website, đặt `CPANEL_DEPLOY_MODE=manual` trong **Variables**. Sau khi workflow mới có trên `main`, mở **Actions → CI/CD - Test & Deploy to cPanel → Run workflow**, chọn `main`, tích `ftp_dry_run` và để `manual_upload` bỏ chọn. GitHub Actions sẽ dùng FTPS để kết nối và tính danh sách thay đổi cho hai thư mục. Kiểm tra cả hai bước FTP trước khi chạy thật. [Tùy chọn dry run của FTP Deploy Action](https://github.com/SamKirkland/FTP-Deploy-Action#settings)
6. Sao lưu website và database. Để triển khai ngay, mở **Run workflow**, chọn nhánh `main` và đặt **`deploy_mode=ftp`**, với `ftp_dry_run` và `manual_upload` đều bỏ chọn. Để tự triển khai ở các lần push tiếp theo, đặt **`CPANEL_DEPLOY_MODE=ftp`** trong **Settings → Secrets and variables → Actions → Variables → Repository variables** của repo. Workflow đọc biến cấu hình ở đây. Mở **Summary** để xác nhận dòng **Chế độ triển khai: ftp** và nguồn đã chọn. Nếu báo `530`, kiểm tra username đầy đủ và mật khẩu. Nếu đăng nhập được nhưng bị timeout khi liệt kê hoặc truyền tệp, nhờ hosting kiểm tra kết nối FTPS ở chế độ passive từ GitHub Actions.

**Khởi tạo qua FTP/FTPS.** Action truyền tệp và loại trừ `.env`, `storage/**`. Người vận hành tạo cấu hình production trên hosting, chuẩn bị thư mục ghi của Laravel (`storage/framework/{cache/data,sessions,views}`, `storage/logs`, `bootstrap/cache`), tạo thư mục lưu trữ khi cần và cấp quyền ghi cho PHP. Với bản cài mới, chỉ sinh `APP_KEY` nếu trường khóa còn trống. Sau mỗi lần cập nhật có migration, chạy trong cPanel Terminal tại thư mục backend:

```bash
php artisan migrate --force
php artisan optimize
```

**Thư viện PHP.** Deploy FTPS thường dùng lại `vendor/` trên hosting. Nếu cài mới, `vendor/` đang thiếu tệp hoặc bản phát hành thay đổi `backend/composer.json` hay `backend/composer.lock`, mở **Run workflow**, chọn `deploy_mode=ftp` và tích `ftp_sync_vendor` để đồng bộ cả thư viện. Khi thay đổi dependency, chạy lần có `ftp_sync_vendor` trước khi đưa bản mới vào sử dụng. GitHub Actions vẫn cài Composer để kiểm thử và tạo gói `cpanel-release` đầy đủ.

Để cung cấp file đề mẫu qua FTP, sao chép file mẫu của repo vào `storage/app/public/samples/`. Luồng SSH có bước đồng bộ riêng thư mục này.

### Phương án C · cPanel File Manager khi SSH và FTP đều bị khóa

1. Trên GitHub, mở **Settings → Secrets and variables → Actions → Variables** và đặt `CPANEL_DEPLOY_MODE` thành `manual` để các lần push tiếp theo chỉ kiểm thử và đóng gói. Nếu chỉ làm thủ công một lần, mở **Actions → CI/CD - Test & Deploy to cPanel → Run workflow** và tích `manual_upload`. Chế độ này dùng được khi repo vẫn còn secret SSH hoặc FTP.
2. Mở lần chạy ứng với commit cần phát hành và tải **Artifacts → `cpanel-release`**. Giải nén lớp ZIP của GitHub trên máy để lấy `backend.tar.gz` và `web-root.tar.gz`. Gói backend có `vendor/`, còn gói web có React đã build, `index.php`, `.htaccess` và `.user.ini`. [Cách tải artifact từ GitHub](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts)
3. Trong cPanel, kiểm tra **Domains → Document Root** và sao lưu mã đang chạy cùng database. Mở **File Manager**, bật **Show Hidden Files (dotfiles)**, rồi tải hai tệp nén vào một thư mục tạm ngoài Document Root. Dùng **Extract** để giải nén nội dung `backend.tar.gz` vào `/home/<cpanel_user>/exam_app/backend/` và nội dung `web-root.tar.gz` vào đúng Document Root. Gói backend loại trừ `.env` và `storage/`. Nếu đây là lần cài đầu, tạo `.env` và các thư mục ghi của Laravel theo mục 2 và phần khởi tạo FTP ở trên. Sau khi xác nhận bản mới, dọn tệp nén khỏi thư mục tạm hoặc giữ bản lưu bên ngoài Document Root. [Hướng dẫn File Manager](https://docs.cpanel.net/cpanel/files/file-manager/)
4. Với bản cập nhật có migration hoặc cần làm mới cache, mở **cPanel Terminal** nếu gói hosting có tính năng này và chạy lệnh dưới đây từ backend. Nếu Terminal cũng bị tắt, nhờ nhà cung cấp chạy các lệnh trên đúng thư mục backend trước khi mở lại ca thi. [Điều kiện sử dụng cPanel Terminal](https://docs.cpanel.net/cpanel/advanced/terminal-in-cpanel/)

   ```bash
   cd ~/exam_app/backend
   php artisan optimize:clear
   php artisan migrate --force
   php artisan optimize
   ```

5. Mở trang đăng nhập và trực tiếp tải lại `/login`. Đăng nhập bằng tài khoản thử và kiểm tra một chức năng cần API. Sau khi kênh SSH hoặc FTP hoạt động lại, đặt `CPANEL_DEPLOY_MODE=auto` để tiếp tục triển khai tự động.

### Chuyển đề gốc trên hệ thống đã nâng cấp

1. Triển khai phiên bản có lệnh `imports:privatize-originals` và tệp `.htaccess` mới ở **Document Root** theo phương án phù hợp ở trên. API tải kiểm tra quyền và ưu tiên disk private. Apache chặn đường dẫn `/storage/imports/` trước khi phục vụ tệp tĩnh. Đặt một tệp mẫu vô hại vào thư mục imports công khai và xác minh URL trực tiếp trả 403 khi dùng symlink. Nếu yêu cầu đi qua route dự phòng của Laravel, kết quả là 404. Xóa tệp mẫu sau phép thử.
2. Từ thư mục backend trên cPanel Terminal hoặc SSH, chạy `php artisan imports:privatize-originals` để kiểm kê. Sao lưu database cùng `storage/app/public/imports` và `storage/app/private/imports` vào vị trí riêng trước khi chuyển. Chọn thời điểm không có thao tác thêm hoặc xóa bản nhập.
3. Chạy `php artisan imports:privatize-originals --apply`. Lệnh giữ nguyên `document_imports.file_path`, ghi tệp đích theo đường dẫn tương đối, so SHA-256 rồi mới dọn bản public. Tệp tạm và tệp đích nằm cùng thư mục trên disk private. PHP cần tạo được hard link tại đó để công bố bản đã kiểm tra mà không ghi đè bản có sẵn. Nếu hosting chặn thao tác này, lệnh báo lỗi và giữ bản public. Có thể chạy lại sau gián đoạn. Nếu tệp ở hai nơi khác nội dung, thiếu nguồn ở cả hai nơi, đường dẫn bất thường hoặc tệp public không có bản ghi, lệnh giữ nguyên mục đó, báo cần xử lý và trả mã thoát khác 0. Đối chiếu với bản sao lưu trước khi xử lý thủ công.
4. Chạy lại lệnh kiểm kê. Xác minh trên bản nhập mẫu rằng chủ bản nhập và admin tải được qua API, học viên và giáo viên khác bị từ chối. Kiểm tra ảnh câu hỏi và đề mẫu dưới `/storage/questions/`, `/storage/samples/` vẫn mở được. Khi đối chiếu còn lỗi, giữ bản sao lưu và ghi lại ID bản nhập cần kiểm tra.

### Kiểm kê đề cố định cũ còn thiếu bản chụp

Chạy truy vấn **chỉ đọc** dưới đây trên database cần rà soát. Kết quả liệt kê các câu còn thiếu bản chụp ở đề cố định có nguồn nhập file đang phát hành. Giáo viên đối chiếu từng đề với tệp gốc trước ca thi. Với đề đã có lượt làm, giữ nguyên dữ liệu và điểm đã chấm. Khi chưa xác nhận được nội dung dùng cho ca tiếp theo, lập đề mới từ tệp đã đối chiếu.

```sql
SELECT e.id AS exam_id, e.exam_code, e.import_id, eq.question_id,
       EXISTS (SELECT 1 FROM exam_attempts a WHERE a.exam_id = e.id) AS has_attempts
FROM exams e
JOIN exam_questions eq ON eq.exam_id = e.id
LEFT JOIN exam_question_snapshots s ON s.exam_id = e.id AND s.question_id = eq.question_id
WHERE e.exam_type = 'fixed' AND e.status = 'published'
  AND e.import_id IS NOT NULL AND s.id IS NULL
ORDER BY e.id, eq.order_index;
```

---

### Document Root và GitHub Actions Variables

Trong **cPanel → Domains**, xem **Document Root** của `tracnghiem.pttinh.io.vn`. Workflow mặc định dùng thư mục `tracnghiem.pttinh.io.vn` ngay trong home của tài khoản cPanel. [Hướng dẫn xem Document Root](https://docs.cpanel.net/cpanel/domains/domains/manage-the-domain/#domain-information)

Kiểm tra các biến hiện có trong **GitHub → Settings → Secrets and variables → Actions → Variables**. Giá trị đã lưu được ưu tiên hơn mặc định của workflow.

| Biến | Mặc định | Khi cần chỉnh |
| :--- | :--- | :--- |
| `CPANEL_DEPLOY_MODE` | `auto` | Đặt `ftp` hoặc `ssh` để chọn kênh truyền cố định, `git` để xuất bản nhánh `cpanel-release`, hoặc `manual` để tải gói qua File Manager. |
| `CPANEL_PUBLIC_DIR` | `~/tracnghiem.pttinh.io.vn` | Dùng Document Root chính xác cho SSH, ví dụ `~/public_html/tracnghiem.pttinh.io.vn` nếu subdomain nằm dưới `public_html`. |
| `CPANEL_FTP_PUBLIC_DIR` | `/tracnghiem.pttinh.io.vn/` | Dùng đường dẫn Document Root nhìn từ thư mục gốc của tài khoản FTP, có dấu `/` cuối. |
| `CPANEL_APP_DIR` | `~/exam_app/backend` | Đường dẫn Laravel cho SSH. Bố cục ở trên dùng giá trị mặc định để `index.php` tìm được backend. |
| `CPANEL_FTP_BACKEND_DIR` | `/exam_app/backend/` | Đường dẫn backend từ thư mục gốc của tài khoản FTP. |
| `CPANEL_FTP_PROTOCOL` | `ftps` | Giao thức máy chủ cung cấp cho FTP action. |
| `CPANEL_PHP_BIN` | `php` | Đặt đường dẫn PHP CLI nếu hosting yêu cầu, ví dụ `/opt/alt/php82/usr/bin/php`. |

Git Version Control dùng đường dẫn trong `scripts/cpanel/deploy-release.sh`. Các biến thư mục SSH và FTP trong bảng chỉ áp dụng cho kênh tương ứng.

---

## 4. Vận Hành Thực Tế & Khởi Tạo Dữ Liệu Lần Đầu

### 4.1. Khởi tạo dữ liệu mẫu (Seed Data) trên cPanel
Với môi trường trình diễn triển khai qua SSH, sau khi cấu hình database trên cPanel và thiết lập GitHub Secrets:
1. Trên GitHub, mở tab **Actions** -> Chọn workflow **CI/CD - Test & Deploy to cPanel**.
2. Nhấn nút **Run workflow** -> Tích chọn ô **`Chạy php artisan db:seed --force sau khi migrate`** -> Nhấn **Run workflow**.
3. Hệ thống sẽ tự động tạo cấu trúc bảng và nạp dữ liệu mẫu (chỉ nạp 1 lần, nếu đã tồn tại tài khoản `admin@demo.vn` thì Seeder sẽ tự động bỏ qua để không tạo trùng dữ liệu):
   - **Quản trị viên (Admin)**: `admin@demo.vn` / Mật khẩu: `password`
   - **Giáo viên (Teacher)**: `teacher@demo.vn` / Mật khẩu: `password`
   - **Sinh viên (Student)**: `student1@demo.vn` .. `student30@demo.vn` / Mật khẩu: `password`

Chỉ nạp bộ tài khoản dùng chung mật khẩu vào môi trường trình diễn. Khi triển khai qua FTP, việc nạp dữ liệu mẫu do người vận hành thực hiện trên máy chủ sau migration.

### 4.2. Quy trình cập nhật code hàng ngày
Mỗi khi bạn sửa code ở máy cá nhân và muốn cập nhật lên website cPanel:
```bash
git add .
git commit -m "feat: cap nhat tinh nang moi"
git push origin main
```
Sau khi push, kiểm tra kết quả PHPUnit, lint và build rồi mở log của job triển khai. Ở chế độ SSH, khi database đã cấu hình, workflow chạy migration và làm mới các cache của Laravel. Ở chế độ FTP, thực hiện các bước Artisan trên máy chủ như ở mục 3. Trước khi mở ca thi, kiểm tra trang đăng nhập, một API cần xác thực và lịch `php artisan schedule:list`.

---

## 5. Xử Lý Sự Cố Thường Gặp Trên cPanel (Troubleshooting)

| Triệu chứng / Lỗi | Nguyên nhân phổ biến | Cách khắc phục nhanh |
| :--- | :--- | :--- |
| **Lỗi 500 Internal Server Error** ngay khi mở trang | Chưa có file `.env`, thiếu `APP_KEY`, hoặc sai quyền ghi thư mục `storage`. | Đọc log Laravel, kiểm tra quyền ghi `storage` và `bootstrap/cache`. Nếu môi trường đã vận hành bị mất khóa, khôi phục `APP_KEY` từ cấu hình đã sao lưu. Chỉ dùng `php artisan key:generate --force` cho bản cài mới chưa có khóa. |
| **Đăng nhập xong nhưng gọi API báo 401 Unauthenticated** | Apache CGI/FastCGI trên cPanel cắt bỏ header `Authorization: Bearer ...`. | Kiểm tra `.htaccess` trong Document Root có dòng `RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]`. |
| **Bấm F5 tại trang `/login` hoặc `/teacher/exams` bị báo lỗi 404** | Thiếu `.htaccess` trong Document Root hoặc `index.php` chưa trỏ đúng về Laravel. | Kiểm tra `.htaccess` trong Document Root và bật *Show Hidden Files (dotfiles)* trong cPanel File Manager nếu cần. |
| **Upload file Word/PDF báo lỗi dung lượng hoặc lỗi 500 khi bóc tách** | Giới hạn `upload_max_filesize` mặc định của cPanel là 2MB hoặc chưa bật extension `zip`, `dom`, `xml`. | Kiểm tra `.user.ini` trong Document Root và bật `zip`, `xml`, `dom`, `gd`, `fileinfo` trong **Select PHP Version → Extensions**. |
| **Ảnh trong câu hỏi Word không hiển thị** | Thiếu symlink `storage` trong Document Root hoặc cache route dự phòng đã cũ. | Chạy `cd ~/exam_app/backend && php artisan optimize:clear`. Route `/storage/{path}` phục vụ ảnh và file mẫu khi hosting giới hạn symlink. |
