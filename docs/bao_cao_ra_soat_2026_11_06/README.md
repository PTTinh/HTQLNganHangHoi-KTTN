# Bộ báo cáo cập nhật 09/11/2026

Nguồn báo cáo là `bao_cao_du_an_ra_soat_2026_11_06.md` ở gốc dự án. Giữ tên tệp theo ngày rà soát ban đầu; trạng thái khắc phục và kết quả kiểm thử đã cập nhật ngày 09/11/2026. Hai tài liệu thiết kế cũ được giữ nguyên.

- Backend: `composer test` đạt 87 tests, 651 assertions trên `doan2_exam_test`; 18 test mới kiểm tra các bản vá nghiệp vụ.
- Frontend: lint không có lỗi/cảnh báo; build thành công, còn cảnh báo kích thước bundle. Kiểm tra trình duyệt với API giả lập xác nhận sửa đề có lượt, lọc môn/thử lưu lại không trùng đề và HTML/LaTeX trong sổ tay. Chưa kiểm tra E2E với backend thật hoặc tải đồng thời.
- UML: 20 nguồn PlantUML, 20 PNG, 20 SVG; đã render và xem lại các ảnh. Các guard tuần tự được PlantUML tự đặt trong ngoặc vuông; không thêm ngoặc vuông vào nhãn `alt/else/opt/loop` vì có thể bị hiểu thành hyperlink và mất từ đầu điều kiện.
- Báo cáo Word: 71 bảng, 20 hình; 26 Use Case có 10 nhóm thông tin, bao gồm Name/ID, Priority, Primary/Secondary, hậu điều kiện thành công/tối thiểu và nhánh thay thế/ngoại lệ.

Chạy lại regression từ PowerShell tại gốc dự án:

```powershell
& '.\docs\bao_cao_ra_soat_2026_11_06\kiem_chung\chay_hoi_quy.ps1'
```

Script áp dụng cấu hình `backend/phpunit.xml` trong tiến trình hiện tại và khôi phục môi trường sau chạy. `Tests\TestCase` kiểm tra cả database cấu hình lẫn `SELECT DATABASE()` trước migration. Không dùng probe lịch sử làm bộ nghiệm thu; xem `kiem_chung/README.md`.

Để xuất lại sơ đồ, dùng Java và PlantUML JAR cục bộ (đặt đường dẫn thực tế vào `$plantUmlJar`):

```powershell
$plantUmlJar = 'C:\tools\plantuml.jar'
java -jar $plantUmlJar -charset UTF-8 -checkonly 'docs/bao_cao_ra_soat_2026_11_06/uml/*.puml'
java -jar $plantUmlJar -charset UTF-8 -tpng 'docs/bao_cao_ra_soat_2026_11_06/uml/*.puml'
java -jar $plantUmlJar -charset UTF-8 -tsvg 'docs/bao_cao_ra_soat_2026_11_06/uml/*.puml'
```

Để xuất Word sau khi cập nhật Markdown và PNG, cần Python với `python-docx` và `Pillow`:

```powershell
python docs/bao_cao_ra_soat_2026_11_06/xuat_word.py
```

Các điểm R05, R07, R08 và những mục còn mở trong báo cáo nằm ngoài phạm vi bản vá hiện tại. Nội dung câu hỏi chưa có snapshot theo lượt; bản vá giữ tham chiếu phương án và cho phép sửa nội dung tại chỗ theo chính sách đã chọn.
