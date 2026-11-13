> Cập nhật 09/11/2026: R01–R04 đã được sửa. Các probe dưới đây được giữ nguyên làm bằng chứng lịch sử và cố ý mong hành vi lỗi; chúng không phải bộ nghiệm thu hiện tại. Chạy `chay_hoi_quy.ps1` để kiểm tra kỳ vọng an toàn trong `backend/tests/Feature/BusinessRulesRegressionTest.php`. Kết quả toàn bộ sản phẩm: **87 tests, 651 assertions**; riêng regression mới: **18 tests, 92 assertions**.

# Bằng chứng kiểm chứng review ngày 06/11/2026

Các tệp ở đây thuộc báo cáo, không nằm trong bộ test chuẩn của sản phẩm.

**PASS nghĩa là đã xác nhận hành vi lỗi đang tồn tại.** Sau khi vá ứng dụng, các probe này cần thất bại hoặc được viết lại thành regression test với kỳ vọng an toàn; không sửa ứng dụng để làm các probe tiếp tục PASS.

| Probe | Quan sát | Vấn đề |
| --- | --- | --- |
| result_exposes_correct_options_during_active_attempt | Lượt in_progress/full_review nhận can_view_details=true và option.is_correct | R01 |
| submit_accepts_correct_option_from_another_question | Cùng payload bị sync bỏ qua nhưng submit chấm 10 | R02 |
| submit_accepts_new_answer_after_deadline | Lượt quá hạn 5 phút nhận đáp án cuối và chấm 10 | R03 |
| editing_question_loses_historic_option_reference | Sau sửa câu, selected_option_id=null, options_order không còn ID khớp | R04 |

Kết quả ban đầu: **4 tests, 19 assertions, không failure/error**, chạy bằng PHPUnit 11.5.57, PHP 8.2.12. Bộ test sản phẩm chạy riêng: **69 tests, 559 assertions**, không failure/error. Không cộng 4 probe vào tổng test bảo đảm chất lượng sản phẩm.

Chạy từ PowerShell tại thư mục dự án:

```powershell
& '.\docs\bao_cao_ra_soat_2026_11_06\kiem_chung\chay_kiem_chung.ps1'
```

Script dùng `backend/phpunit.xml`, khôi phục biến môi trường sau chạy. Probe kiểm tra connection `mysql`, database cấu hình và database kết nối thực tế đều là `doan2_exam_test` trước khi Laravel chạy DatabaseMigrations. Database kiểm thử này có thể bị tạo lại/xóa bảng; không lưu dữ liệu cần giữ trong đó. Script không tạo database, không chỉnh `.env`, không xuất token/mật khẩu và không chạy trên database ứng dụng.

Các nhận xét R05–R16 dựa trên đọc mã, chưa được các probe này tái hiện. Chưa kiểm thử tải đồng thời, kiểm thử UI xuyên suốt hay triển khai production.
