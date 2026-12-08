# Hướng Dẫn Triển Khai (Deploy) Lên cPanel & Tự Động Hóa CI/CD Với GitHub Actions

GitHub Actions kiểm thử và đóng gói Laravel cùng React. Có thể cập nhật cPanel tự động qua SSH hoặc FTP/FTPS, hoặc tải gói đã build lên qua File Manager khi hosting khóa cả hai kênh.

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
- **Đóng gói và cập nhật.** Job `deploy-cpanel` tạo artifact `cpanel-release` sau khi kiểm tra thành công trên push vào `main`/`master` hoặc khi chạy thủ công. Với `CPANEL_DEPLOY_MODE=auto` hoặc để trống, job chọn SSH nếu có secret host SSH, sau đó đến FTP/FTPS nếu có secret host FTP. Khi thiếu cả hai, job chỉ đóng gói. Bước tải artifact chạy trước bước kết nối hosting, nên gói vẫn tải được nếu bước SSH hoặc FTP thất bại sau đó.

---

### Phương Án A (Khuyên Dùng): Cấu hình Deploy tự động qua SSH + Rsync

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

### Phương Án B (Dự Phòng): Cấu hình Deploy qua FTP / FTPS (Khi Hosting khóa SSH)

Nếu gói cPanel của bạn không bật SSH Access, bạn cần bỏ trống cả `SSH_HOST` và `CPANEL_SSH_HOST` và thêm các **Secrets** sau trong GitHub (**Settings -> Secrets and variables -> Actions**):

| Tên Secret | Bắt buộc | Giá trị ví dụ / Giải thích |
| :--- | :---: | :--- |
| `CPANEL_FTP_SERVER` | Có | Địa chỉ máy chủ FTP (ví dụ: `ftp.tenmien.com` hoặc IP server) |
| `CPANEL_FTP_USERNAME` | Có | Tài khoản FTP chính của cPanel |
| `CPANEL_FTP_PASSWORD` | Có | Mật khẩu tài khoản cPanel / FTP |
| `CPANEL_FTP_PORT` | Tùy chọn | Mặc định là `21` |

**Khởi tạo qua FTP/FTPS.** Action truyền tệp và loại trừ `.env`, `storage/**`. Người vận hành tạo cấu hình production trên hosting, chuẩn bị thư mục ghi của Laravel (`storage/framework/{cache/data,sessions,views}`, `storage/logs`, `bootstrap/cache`), tạo thư mục lưu trữ khi cần và cấp quyền ghi cho PHP. Với bản cài mới, chỉ sinh `APP_KEY` nếu trường khóa còn trống. Sau mỗi lần cập nhật có migration, chạy trong cPanel Terminal tại thư mục backend:

```bash
php artisan migrate --force
php artisan optimize
```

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

### Kiểm tra đường lấy mã qua cPanel Git™ Version Control

Repository GitHub hiện công khai. Trong **cPanel → Git™ Version Control**, nếu đã có bản sao của repo, chọn **Manage → Pull or Deploy → Update from Remote**. Nếu chưa có, chọn **Create**, bật **Clone a Repository**, dùng URL `https://github.com/PTTinh/HTQLNganHangHoi-KTTN.git` và đặt **Repository Path** ngoài Document Root, ví dụ `repositories/doan2`. Sau khi cập nhật, đối chiếu **HEAD Commit → Commit** với commit của nhánh `main` trên GitHub. Thao tác này chỉ cập nhật bản sao Git trên hosting. [Repository GitHub](https://github.com/PTTinh/HTQLNganHangHoi-KTTN) · [Hướng dẫn Git Version Control](https://docs.cpanel.net/cpanel/files/git-version-control/)

Nút **Deploy HEAD Commit** chạy các lệnh trong `.cpanel.yml` và có thể cập nhật website. File hiện tại chỉ sao chép React khi `frontend/dist/` đã có và chỉ cài thư viện PHP khi chạy được `composer` trên hosting. Nhánh `main` chứa mã nguồn, còn GitHub Actions tạo `frontend/dist/` và `backend/vendor/` trong job build. Để phát hành đầy đủ bằng Git Version Control, cần chuẩn bị cả hai phần trên hosting hoặc dùng một nhánh phát hành chứa gói đã build có lệnh triển khai riêng. Khi mới kiểm tra kết nối, dừng ở **Update from Remote**. Dùng gói `cpanel-release` ở phương án C nếu cần cập nhật website từ bản build đã kiểm thử. [Cấu hình triển khai cPanel](../.cpanel.yml) · [Quy trình pull deployment](https://docs.cpanel.net/knowledge-base/web-services/guide-to-git-set-up-deployment/)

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
| `CPANEL_DEPLOY_MODE` | `auto` | Đặt `manual` khi dùng File Manager. GitHub Actions sẽ tạo artifact mà không kết nối tới hosting. |
| `CPANEL_PUBLIC_DIR` | `~/tracnghiem.pttinh.io.vn` | Dùng Document Root chính xác cho SSH, ví dụ `~/public_html/tracnghiem.pttinh.io.vn` nếu subdomain nằm dưới `public_html`. |
| `CPANEL_FTP_PUBLIC_DIR` | `/tracnghiem.pttinh.io.vn/` | Dùng đường dẫn Document Root nhìn từ thư mục gốc của tài khoản FTP, có dấu `/` cuối. |
| `CPANEL_APP_DIR` | `~/exam_app/backend` | Đường dẫn Laravel cho SSH. Bố cục ở trên dùng giá trị mặc định để `index.php` tìm được backend. |
| `CPANEL_FTP_BACKEND_DIR` | `/exam_app/backend/` | Đường dẫn backend từ thư mục gốc của tài khoản FTP. |
| `CPANEL_FTP_PROTOCOL` | `ftps` | Giao thức máy chủ cung cấp cho FTP action. |
| `CPANEL_PHP_BIN` | `php` | Đặt đường dẫn PHP CLI nếu hosting yêu cầu, ví dụ `/opt/alt/php82/usr/bin/php`. |

Nếu chạy bằng cPanel Git Version Control, `.cpanel.yml` dùng biến `PUBLIC_DIR`. Đặt biến này theo Document Root thực tế của subdomain.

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
