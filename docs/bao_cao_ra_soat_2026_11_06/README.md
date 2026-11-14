# Bộ báo cáo cập nhật 09/11/2026 & 14/11/2026

Nguồn báo cáo là `bao_cao_du_an_ra_soat_2026_11_06.md` ở gốc dự án. Giữ tên tệp theo ngày rà soát ban đầu; trạng thái khắc phục, nâng cấp giao diện/trình soạn thảo đề thi 2 chiều và kết quả kiểm thử đã được cập nhật tới ngày 14/11/2026.

- Backend: `composer test` đạt **90 tests, 670 assertions** trên `doan2_exam_test` (gồm 18 test hồi quy nghiệp vụ trong `BusinessRulesRegressionTest` và các test mới cho chuyển đổi công thức OMML sang LaTeX, đọc bảng đáp án Word, xử lý ảnh neo đầu dòng tiêu đề câu hỏi và tách đoạn dẫn ngữ cảnh dùng chung).
- Frontend: `npm run lint` đạt 0 lỗi, 0 cảnh báo trên 46 tệp nguồn; `npm run build` thành công (`3.606` modules). Đã hoàn thiện hệ thống giao diện theo Design System (`design-system/exam-system/`) và nâng cấp màn hình nhập đề `ImportPage` thành giao diện Split-Screen đồng bộ hai chiều thời gian thực (`ExamReviewCard` + CodeMirror 6 `ExamTextEditor` + `Drawer` xem file `.docx`/`.pdf` gốc). Kiểm tra trình duyệt trên 15 route ở 3 kích thước màn hình (`1366×768`, `1024×768`, `390×768`) được lưu tại `design-system/exam-system/VERIFICATION.md` và `previews/`.
- UML & Báo cáo Word: 20 sơ đồ đã nhúng vào báo cáo Word (`bao_cao_du_an_ra_soat_2026_11_06.docx` và `docs/bao_cao_do_an_2/BAO_CAO_DO_AN_2_PHAM_TRONG_TINH.docx`); các tệp `.puml`/`.png`/`.svg` trung gian trong `docs/bao_cao_ra_soat_2026_11_06/uml/` đã được dọn gọn ở commit `b2a337b`.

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
