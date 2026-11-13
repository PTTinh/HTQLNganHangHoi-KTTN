# Báo cáo đồ án cơ sở 2

Sinh viên: Phạm Trọng Tính – MSSV 236642 – lớp DH23TIN08.
Giảng viên hướng dẫn: Trương Thanh Thảo (theo thông tin sinh viên xác nhận).

## Sản phẩm

- `../../BAO_CAO_DO_AN_2_PHAM_TRONG_TINH.docx`: bản Word có thể chỉnh sửa.
- `../../BAO_CAO_DO_AN_2_PHAM_TRONG_TINH.pdf`: bản xem trước, xuất bằng Microsoft Word.
- `noi_dung_bao_cao.md`: nội dung các chương và phụ lục.
- `tao_bao_cao.py`: nguồn biên soạn và định dạng bằng python-docx.
- `cap_nhat_word.ps1`: cập nhật mục lục, số trang và xuất PDF bằng Word COM.

## Căn cứ trình bày

Đã đọc 18 trang PDF QĐ309 do sinh viên cung cấp, tập trung quy định ở trang vật lý 3–9 và 12–18. Sử dụng A4; lề trái 3,5 cm, phải 2 cm, trên/dưới 2,5 cm; đầu/chân trang 1 cm; Times New Roman 13; dòng 1,2; thụt đầu dòng 1 cm; trước đoạn 6 pt, sau đoạn 0 pt. Bảng và phụ lục sử dụng dòng đơn; nội dung bảng 12 pt. Tên bảng đặt trên, tên hình đặt dưới; đánh số theo chương. Bìa không đánh số; phần đầu số La Mã thường; từ Chương 1 số Ả Rập bắt đầu tại 1. Không ghi tên đề tài hoặc sinh viên vào đầu/chân trang.

Bố cục 7 chương tham khảo BAOCAO_DOAN_CSN1.docx, bổ sung lời cam đoan theo QĐ309. Logo trường lấy từ ảnh bìa của mẫu Word. Không sao chép nội dung hệ thống quản lý khóa học của mẫu cũ vào đề tài mới. Các trang nhận xét và ngày ký để trống cho người có thẩm quyền điền; không tạo chữ ký hay nhận xét giả.

## Phạm vi nội dung

Tái biên soạn hồ sơ rà soát dự án, sử dụng 20 sơ đồ hiện có và từ điển 26 bảng. Đối chiếu thêm route, router, manifests, GradingService và MatrixGeneratorService. Chương giao diện mô tả theo mã nguồn, không chứa ảnh chụp thực thi hay tuyên bố đã kiểm thử E2E. Kết quả 87 tests/651 assertions được ghi rõ là dẫn từ hồ sơ ngày 09/11/2026, không phải kết quả chạy mới ngày biên soạn 11/11/2026.

Trước khi nộp, sinh viên đọc lại lời cảm tạ/cam đoan, nội dung và điền ngày ký thực tế. Tên học phần đang dùng “Đồ án cơ sở 2”, kế thừa cách đặt tên học phần từ mẫu cơ sở 1 và bối cảnh thư mục DoAn2; có thể sửa nếu nhà trường dùng tên chính thức khác.

## Tạo lại

Chạy ở gốc dự án (cần python-docx, Pillow và Microsoft Word):

```powershell
python docs/bao_cao_do_an_2/tao_bao_cao.py
& './docs/bao_cao_do_an_2/cap_nhat_word.ps1'
```

Script tạo lại sẽ ghi đè bản báo cáo sinh tự động cùng tên; hãy lưu bản riêng nếu đã chỉnh sửa thủ công trong Word. Không chạy script khi bản đầu ra đang được mở để chỉnh sửa.
