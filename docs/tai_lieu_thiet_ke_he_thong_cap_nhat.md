# ĐỒ ÁN 2: XÂY DỰNG HỆ THỐNG QUẢN LÝ NGÂN HÀNG CÂU HỎI VÀ TỔ CHỨC THI TRẮC NGHIỆM TRỰC TUYẾN (BẢN CẬP NHẬT HOÀN CHỈNH)

* **Công nghệ sử dụng:**
  * **Backend:** Laravel 12 (RESTful API, PHP 8.2+, Eloquent ORM, Laravel Sanctum, Maatwebsite Excel, Smalot PdfParser, DOMDocument/XPath XML & OMML-to-LaTeX Parser).
  * **Frontend:** React 19 (Vite 8, Ant Design 6, React Router v7, Zustand, Axios, Recharts, CodeMirror 6 `@uiw/react-codemirror`, `docx-preview`, `dayjs`, KaTeX + DOMPurify, Design System `antdTheme.js` & CSS tokens).
  * **Cơ sở dữ liệu:** MySQL (18 bảng nghiệp vụ + các bảng hạ tầng Laravel).
* **Định hướng thiết kế & Mở rộng:** Tích hợp bóc tách nhanh đề thi từ Word/PDF (kèm công thức toán OMML sang LaTeX, bảng đáp án Word và ngữ cảnh dùng chung), rà soát & chỉnh sửa đồng bộ hai chiều thời gian thực trên giao diện Split-Screen (Thẻ câu hỏi tương tác + CodeMirror 6 Live Editor + Drawer xem file gốc), lưu nháp nhiều lần, giao bài tinh gọn, giám sát chống gian lận, học sinh tự tạo đề ôn tập từ file, ngân hàng câu hỏi 2 tầng có kiểm duyệt, phân cấp chương/bài đệ quy, rút đề tự động theo ma trận nhận thức Bloom chống trùng lặp cha-con, sổ điểm lớp học, phân tích chất lượng câu hỏi Item Analysis và đồng bộ ngược độ khó thực tế.

---

# PHẦN I: PHÂN TÍCH CHỨC NĂNG & LUỒNG HOẠT ĐỘNG HỆ THỐNG

## 1.1. Bảng phân tích các nhóm tính năng và mở rộng của hệ thống

| Phân hệ | Nhóm tính năng tiện lợi, tốc độ | Nhóm tính năng chặt chẽ, chuẩn sư phạm | **Nâng cấp mở rộng trong dự án** |
| :--- | :--- | :--- | :--- |
| **Nhập liệu & Bóc tách đề thi** | Bóc tách tự động file `.docx`/`.pdf` bằng nhận diện cấu trúc văn bản; giao diện chia đôi màn hình (Split-Screen) đồng bộ hai chiều thời gian thực giữa thẻ câu hỏi và trình soạn thảo văn bản cấu trúc, kèm ngăn kéo (`Drawer`) đối chiếu file gốc. | Nhập câu hỏi thủ công với đầy đủ thuộc tính: Danh mục chương/bài, Mức độ nhận thức (Bloom), Thẻ (Tags), Giải thích đáp án. | Chuyển đổi công thức Word OMML (`m:oMath`) sang LaTeX (`OmmlToLatexConverter`); đọc bảng đáp án Word ngang/dọc; tự động xử lý ảnh neo đầu tiêu đề câu hỏi và đoạn dẫn/ảnh ngữ cảnh dùng chung; lưu nháp bản bóc tách (`draft_data`) để mở lại chỉnh sửa nhiều lần; giữ số trang nguồn PDF (`source_page`); chuẩn hóa & đánh lại số thứ tự câu hỏi tự động trên CodeMirror 6. |
| **Ngân hàng câu hỏi** | Lưu nhanh các câu hỏi từ một đề thi vừa tải lên vào kho cá nhân hoặc tạo đề cố định ngay. | Tổ chức dạng cây thư mục đa cấp (Môn học $\rightarrow$ Chương $\rightarrow$ Bài); phân loại 4 mức độ Bloom (`remember`, `understand`, `apply`, `high_apply`). | Mô hình **Ngân hàng 2 tầng**: Kho cá nhân (`private`) và Kho chung toàn trường (`public`) có luồng đề xuất & kiểm duyệt bởi Admin (`pending_public`); thao tác hàng loạt (Bulk Update/Delete) và tự động ẩn câu hỏi đã từng thi để bảo toàn lịch sử. |
| **Tạo đề & Giao đề** | Tạo đề cố định (`fixed`); chia sẻ nhanh qua Mã phòng thi (`exam_code`); cấu hình chống gian lận (chuyển tab, mất focus, thoát toàn màn hình). | Sinh đề động theo **Ma trận đề thi** (`matrix`); cấu hình thời gian mở/đóng, số lượt làm bài, mật khẩu phòng thi (băm Bcrypt), chế độ xem lại bài (`review_mode`), phương thức tính điểm (`grading_method`). | Thuật toán rút đề ma trận ưu tiên nhánh con hẹp trước nhánh cha để chống trùng câu hỏi; xem thử đề (`preview`) không lưu DB; nhân bản đề thi (`duplicate`). |
| **Giám sát, Chấm điểm & Thống kê** | Xuất bảng điểm Excel, xem lịch sử làm bài và nhật ký vi phạm quy chế (`cheat_logs`) theo thời gian thực. | Biểu đồ phổ điểm (Histogram), thống kê Trung vị, Độ lệch chuẩn, phân tích câu hỏi (Độ khó $p$, Độ phân biệt $D$, hiệu quả phương án nhiễu). | Can thiệp ca thi trực tiếp (Cộng giờ `add-time`, Thu bài cưỡng chế `force-submit`, Hủy lượt thi lỗi `reset`); **Đồng bộ ngược độ khó thực tế $p$ vào Ngân hàng câu hỏi**; **Sổ điểm tổng hợp theo lớp học** (Gradebook). |
| **Tự học & Phản hồi (Student)** | Học sinh tự tải file Word/PDF cá nhân để tạo bộ đề tự luyện tập (`student_practice_decks`). | Học sinh theo dõi tiến độ điểm số qua các kỳ thi trên Dashboard cá nhân. | **Sổ tay câu hỏi sai (Mistake Notebook)** tự động tổng hợp các câu làm sai từ các kỳ thi đã cho phép xem đáp án; chức năng **Báo lỗi câu hỏi** trực tiếp từ phòng thi và nhận phản hồi từ giáo viên. |

---

## 1.2. Phân tích Chức năng theo Phân quyền (Actors)

Hệ thống sử dụng cơ chế phân quyền **RBAC (Role-Based Access Control)** qua middleware `role` kết hợp xác thực Bearer Token bằng **Laravel Sanctum** cho 3 nhóm tác nhân chính:

### 1. Quản trị viên (`admin`)
* **Dashboard toàn hệ thống:** Theo dõi số lượng người dùng (Admin, Giáo viên, Học sinh, Tài khoản bị khóa), số môn học, lớp học, câu hỏi (tổng số, kho chung, chờ duyệt), kỳ thi, xu hướng lượt thi 7 ngày gần nhất, danh sách ca thi đang diễn ra trực tiếp (`live_exams`) và các lượt nộp bài mới nhất.
* **Quản lý người dùng:** Thêm/sửa/khóa tài khoản đơn lẻ hoặc hàng loạt (`bulk-status`), đặt lại mật khẩu (`reset-password`), tải file mẫu Excel và import danh sách người dùng hàng loạt (`users/import`).
* **Quản lý danh mục Môn học chung:** CRUD môn học (`subjects`) làm gốc phân loại cho lớp học, ngân hàng câu hỏi và đề thi.
* **Kiểm duyệt & Quản trị vận hành (`admin/system`):**
  * **Kiểm duyệt câu hỏi:** Duyệt (`approve`) hoặc từ chối (`reject`) các câu hỏi do giáo viên đề xuất đưa lên Ngân hàng câu hỏi chung toàn trường.
  * **Giám sát lớp học & Điều chuyển giáo viên:** Xem toàn bộ lớp học trong trường, chuyển giao quyền phụ trách lớp cho giáo viên khác (`assign-teacher`).
  * **Đóng khẩn cấp kỳ thi (`emergency-close`):** Đóng kỳ thi ngay lập tức và tự động chấm điểm tất cả các lượt làm bài đang diễn ra.
  * **Nhật ký kiểm toán & An ninh (`audit-logs`):** Theo dõi tập trung nhật ký gian lận phòng thi, lịch sử bóc tách tài liệu và báo lỗi câu hỏi.
  * **Cấu hình tham số hệ thống (`settings`):** Chỉnh sửa dung lượng tải lên tối đa (`max_upload_size_kb`), thời gian ân hạn nộp bài (`grace_period_seconds`), ngưỡng cảnh báo gian lận mặc định (`default_max_cheat_warnings`), học kỳ hiện tại (`current_semester`), tên trường (`school_name`), và bật/tắt tính năng tự ôn tập bằng file cho học sinh (`student_practice_enabled`).
* **Quyền kế thừa:** Admin đồng thời có quyền truy cập toàn bộ các phân hệ của Giáo viên để giám sát và hỗ trợ đào tạo.

### 2. Giáo viên (`teacher`)
* **Dashboard giảng dạy:** Xem nhanh thống kê lớp học, tổng số học sinh, học sinh chờ duyệt, kỳ thi đang diễn ra, điểm trung bình theo từng lớp, biểu đồ phân phối điểm tổng hợp, duyệt nhanh học sinh vào lớp và phản hồi các báo lỗi câu hỏi mới nhất.
* **Quản lý lớp học & Sổ điểm:**
  * Tạo/sửa/xóa lớp học, cấp mã lớp 6 ký tự (`class_code`), cấu hình yêu cầu phê duyệt khi học sinh nhập mã (`require_approval`).
  * Duyệt/chặn/xóa thành viên hoặc thêm nhanh học sinh vào lớp bằng danh sách Email / Mã số sinh viên.
  * Xem **Sổ điểm tổng hợp của lớp (`gradebook`)** qua tất cả các kỳ thi đã giao (tính điểm trung bình các bài đã thi và trung bình tích lũy) và xuất Sổ điểm ra file Excel.
* **Quản lý Ngân hàng câu hỏi & Phản hồi:**
  * Quản lý cây danh mục Chương / Bài học đa cấp (`question_categories`).
  * CRUD câu hỏi trắc nghiệm (hỗ trợ HTML, hình ảnh và công thức Toán/Lý/Hóa KaTeX), gắn thẻ (`tags`), lọc theo phạm vi (`mine`, `public`, hoặc toàn bộ câu hỏi được phép dùng).
  * Nhân bản câu hỏi (`duplicate`), đề xuất câu hỏi cá nhân lên Kho chung toàn trường (`request-public`), cập nhật thuộc tính hàng loạt (`bulk-update`) và xóa hàng loạt (`bulk-delete`).
  * Xem và phản hồi các báo lỗi câu hỏi từ học sinh (`question-feedbacks`).
* **Trích xuất đề thi từ Word/PDF:**
  * Tải lên file `.docx` hoặc `.pdf`, hệ thống tự động bóc tách câu hỏi, phương án, đáp án đúng, lời giải, công thức toán OMML sang LaTeX (`$...$`), hình ảnh và số trang nguồn.
  * Rà soát trên giao diện **Split-Screen đồng bộ hai chiều thời gian thực** (cột trái: thẻ câu hỏi trực quan `ExamReviewCard` + bảng điều hướng câu hỏi + click chọn nhanh đáp án đúng; cột phải: trình soạn thảo văn bản cấu trúc `ExamTextEditor` trên nền CodeMirror 6 với tô màu cú pháp, chèn mẫu LaTeX và tự động chuẩn hóa/đánh lại số thứ tự câu hỏi; kèm `Drawer` xem file `.docx`/`.pdf` gốc), lưu nháp (`saveDraft`) để làm tiếp sau hoặc xác nhận lưu vào Ngân hàng câu hỏi / Tạo đề thi cố định ngay.
* **Quản lý Đề thi, Giám sát & Phân tích thống kê:**
  * Tạo đề thi cố định (`fixed`) hoặc đề thi ma trận (`matrix`), cấu hình thời gian, số lần thi, phương thức lấy điểm (`highest`, `latest`, `average`), mật khẩu phòng thi, đảo câu/đáp án, chế độ xem lại bài (`review_mode`).
  * Xem thử đề thi (`preview`), nhân bản đề thi (`duplicate`), phát hành (`publish`) hoặc đóng đề thi (`close`).
  * **Giám sát thời gian thực (`monitor`) & Can thiệp ca thi:** Theo dõi học sinh đang làm bài, số câu đã chọn, thời gian còn lại, số lần vi phạm; hỗ trợ **Cộng thêm giờ (`add-time`)**, **Thu bài cưỡng chế (`force-submit`)**, hoặc **Hủy lượt thi lỗi (`reset`)** để thí sinh thi lại.
  * **Phân tích chuyên sâu (`report`):** Xem thống kê tổng quan, biểu đồ phổ điểm, phân tích chất lượng từng câu hỏi (Độ khó $p$, Độ phân biệt $D$, tỉ lệ chọn từng phương án nhiễu, gợi ý sư phạm) và **Đồng bộ tự động độ khó thực tế $p$ về Ngân hàng câu hỏi (`sync-difficulty`)**. Xuất bảng điểm kỳ thi ra Excel.

### 3. Học sinh / Sinh viên (`student`)
* **Góc học tập (`student/dashboard`):** Xem thống kê cá nhân, biểu đồ tiến bộ điểm số qua các kỳ thi (`score_progression`), danh sách các kỳ thi đang mở và trạng thái các phản hồi câu hỏi đã gửi.
* **Lớp học & Kỳ thi:** Tham gia lớp bằng mã lớp (`class_code`), tìm kiếm nhanh đề thi bằng mã phòng thi (`exam_code`), xem danh sách đề thi và lịch sử các lượt làm bài.
* **Làm bài thi trực tuyến (`ExamRoomPage`):**
  * Chế độ toàn màn hình, đồng hồ đếm ngược đồng bộ theo giờ Server, bảng điều hướng câu hỏi (Question Palette), gắn cờ câu hỏi cần xem lại (`is_flagged`).
  * Tự động lưu đáp án tạm vào `localStorage` và đồng bộ ngầm lên Server (`sync-answers`).
  * Giám sát chống gian lận (`tab_switch`, `window_blur`, `exit_fullscreen`, `copy_paste`); tự động đình chỉ và thu bài khi chạm ngưỡng `max_cheat_warnings`.
  * Báo lỗi đề/câu hỏi trực tiếp ngay trong lượt thi hoặc tại trang kết quả (`report-question`).
* **Xem kết quả (`ExamResultPage`):** Xem điểm số, đáp án chi tiết và lời giải theo đúng chính sách `review_mode` (`no_review`, `score_only`, `full_review`, `after_closed`).
* **Tự ôn tập & Sổ tay câu hỏi sai (`StudentPracticePage`):**
  * **Sổ tay câu hỏi sai (Mistake Notebook):** Tự động tổng hợp các câu trả lời sai từ các bài thi đã hoàn thành (khi đề thi đã cho phép xem đáp án), hiển thị số lần sai, phương án đã chọn, đáp án đúng và lời giải.
  * **Bộ đề tự ôn tập (Practice Decks):** Tải file `.docx` hoặc `.pdf` cá nhân lên để bóc tách thành bộ câu hỏi ôn tập riêng, làm bài trắc nghiệm (hỗ trợ đảo câu hỏi/đáp án), chấm điểm tức thì và theo dõi điểm cao nhất (`best_score`).

---

## 1.3. Luồng hoạt động và Xử lý Kỹ thuật các Chức năng Cốt lõi

### Phân hệ A: Trích xuất câu hỏi từ Word/PDF & Quản lý Bản nháp

**1. Quy ước nhận diện văn bản (Syntax Rules):**
* **Bắt đầu câu hỏi:** Nhận diện qua bộ mẫu Regex cấu hình trong `config/document_parser.php`:
  * Tiếng Việt: `Câu 1:`, `Câu 1.`, `Câu 1)`, `Cau 1:`...
  * Tiếng Anh: `Question 1:`, `Question 1.`...
  * Đánh số: `1.`, `1)` (chỉ nhận diện là câu hỏi mới khi có các phương án `A.`, `B.` theo sau, giúp tránh nhận nhầm các dòng liệt kê `1.`, `2.` bên trong nội dung câu hỏi hoặc lời giải).
* **Các phương án lựa chọn:** Nhận diện qua ký tự `A.`, `B.`, `C.`, `D.` (hoặc `A)`, `B)`, `C)`, `D)`) trên một dòng hoặc nhiều dòng.
* **Nhận diện đáp án đúng (hỗ trợ đồng thời nhiều cách theo thứ tự ưu tiên):**
  * *Đánh dấu ký hiệu tường minh (ưu tiên cao nhất):* Ký tự đầu phương án có dấu sao `*A.` hoặc từ khóa nội dòng `[Đáp án: A]`, `ĐA: A`, hoặc tra từ bảng đáp án cuối bài.
  * *Định dạng văn bản trong `.docx`:* Phương án được gạch chân (`<w:u>`), tô màu chữ khác đen/xám (`<w:color>`), tô sáng nền (`<w:highlight>`), hoặc **in đậm phương án** theo 1 trong 3 quy cách chuẩn: chỉ in đậm nhãn phương án (`**A**. Nội dung`), in đậm toàn bộ phần nội dung (`A. **Nội dung**`), hoặc in đậm cả nhãn lẫn nội dung (`**A. Nội dung**`) dựa trên `bold_ranges` trực tiếp hoặc kế thừa từ Style/Paragraph. Nếu chỉ in đậm một từ khóa bên trong nội dung phương án hoặc có nhiều phương án cùng in đậm thì hệ thống giữ nguyên mà không đoán mò là đáp án đúng.
  * *Bảng đáp án cuối bài (văn bản hoặc bảng Word `w:tbl`):* Đặt sau từ khóa `---HẾT---`, `BẢNG ĐÁP ÁN`, `ĐÁP ÁN CHI TIẾT`, `ĐÁP ÁN TRẮC NGHIỆM` theo định dạng `1A 2B 3C 4D`, `1.A 2.B`, `1-A`..., hoặc nằm trong bảng Word ngang (hàng Câu / hàng Đáp án) hay bảng Word dọc (cột Câu / cột Đáp án) được trích xuất tự động qua `extractTableKeys()`.
* **Lời giải chi tiết:** Nhận diện qua từ khóa `Lời giải:`, `Giải thích:`, `Hướng dẫn giải:`.

**2. Xử lý kỹ thuật (`DocxExtractor`, `OmmlToLatexConverter`, `PdfExtractor`, `QuestionTextParser`) & Trình soạn thảo 2 chiều (`ImportPage`):**
* **Xử lý `.docx` (`DocxExtractor` & `OmmlToLatexConverter`):** Giải nén gói ZIP `.docx`, phân tích DOM trên `word/document.xml`, `word/styles.xml` và `word/_rels/document.xml.rels` với cờ bảo mật `LIBXML_NONET` (chống XXE). Duyệt đệ quy giữ đúng thứ tự văn bản qua cả đoạn văn và bảng biểu (`w:tbl`, kèm metadata ô bảng `table.id`, `row`, `cell`), chuyển đổi toàn bộ công thức toán Word OMML (`m:oMath`, `m:oMathPara`) sang LaTeX `$...$`, tính toán mảng `bold_ranges` theo byte offset, trích xuất ảnh nhúng lưu vào `storage/app/public/questions/{importId}/` và chèn thẻ `<img src="..." />`. Đặc biệt, phương thức `relocateLeadingHeadingImages()` tự động dời các ảnh nổi (floating `<w:drawing>`) neo ở đầu đoạn tiêu đề `Câu X:` ra sau nhãn tiêu đề để câu hỏi không bị gộp nhầm vào phương án D của câu liền trước.
* **Xử lý `.pdf` (`PdfExtractor`):** Sử dụng `Smalot\PdfParser\Parser` đọc từng trang, gắn metadata `source_page` cho từng khối văn bản. Tự động phát hiện PDF rỗng/ảnh scan để trả về thông báo hướng dẫn OCR rõ ràng.
* **Tách ảnh đầu dòng, ngữ cảnh dùng chung & kiểm tra lỗi (`QuestionTextParser`):**
  * `stripLeadingLineImages()` và `detachTrailingNextQuestionPrefix()`: Tự động phát hiện các dòng ảnh đứng riêng (`isStandaloneImageLine`) hoặc đoạn dẫn ngữ cảnh dùng chung cho câu sau (`isSharedContextIntroLine`, ví dụ: `Dùng ngữ liệu...`, `Đọc đoạn văn...`, `Quan sát hình... trả lời các câu hỏi...`) nằm ở cuối khối câu hỏi trước để tách và gắn vào phần dẫn của câu hỏi kế tiếp.
  * Kiểm tra và trả về danh sách lỗi cụ thể cho từng câu (`errors`, `answer_key_errors`): nội dung câu hỏi trống, thiếu phương án A/B/C/D, trùng nhãn phương án, phương án rỗng, chưa có đáp án đúng, nhiều đáp án đúng xung đột nhau, hoặc trùng số thứ tự câu hỏi (`duplicate_number`).
* **Đồng bộ hai chiều thời gian thực trên Frontend (`ExamReviewCard`, `ExamTextEditor`, `examTextParser.js`):** Giáo viên có thể vừa sửa trực tiếp văn bản cấu trúc trên trình soạn thảo CodeMirror 6 (hỗ trợ tô màu cú pháp, tìm kiếm/thay thế, chèn nhanh công thức LaTeX, thêm câu mới và chuẩn hóa đánh lại số thứ tự `Câu 1..N`), vừa click chọn đáp án đúng hoặc đổi Chương/Độ khó trên thẻ câu hỏi trực quan bên trái; bộ phân tích `examTextParser.js` tự động đồng bộ hai chiều tức thì và bảo toàn định danh câu hỏi (`temp_id`, `difficulty`, `category_id`, `source_page`).
* **Lưu nháp (`draft_data`):** Toàn bộ kết quả bóc tách ban đầu và các chỉnh sửa dở dang của giáo viên được lưu vào cột JSON `draft_data` trong bảng `document_imports`, cho phép đóng trình duyệt và mở lại chỉnh sửa bất cứ lúc nào.

---

### Phân hệ B: Ngân hàng câu hỏi 2 tầng & Sinh đề theo Ma trận

**1. Ngân hàng câu hỏi 2 tầng & Kiểm duyệt:**
* Câu hỏi do giáo viên tạo hoặc import mặc định có `visibility = 'private'` (chỉ giáo viên đó và Admin nhìn thấy/sử dụng).
* Giáo viên có thể bấm **"Đề xuất lên kho chung"** $\rightarrow$ chuyển trạng thái sang `pending_public`.
* Admin kiểm duyệt tại trang Quản trị hệ thống: nếu **Duyệt** $\rightarrow$ `visibility = 'public'` (toàn bộ giáo viên trong trường có thể sử dụng và nhân bản); nếu **Từ chối** $\rightarrow$ quay về `'private'`.
* Khi xóa câu hỏi đã từng xuất hiện trong đề thi (`exam_questions`) hoặc bài làm (`attempt_answers`), hệ thống tự động chuyển `is_active = false` (Ẩn) thay vì xóa vật lý để bảo toàn dữ liệu lịch sử.

**2. Thuật toán kiểm tra & rút đề Ma trận (`MatrixGeneratorService`):**
* Mỗi dòng ma trận (`exam_matrices`) quy định `(category_id, difficulty, question_count, score_per_question)`.
* Khi danh mục được chọn là một Chương lớn có chứa các Bài học con, hệ thống tự động lấy toàn bộ cây danh mục con (`getAllDescendantIds()`).
* **Thuật toán chống trùng lặp cha - con (`orderedRows`):** Hệ thống sắp xếp các dòng ma trận theo thứ tự độ rộng nhánh danh mục tăng dần (ưu tiên rút câu hỏi cho các danh mục con cụ thể và có ít câu khả dụng trước, sau đó mới rút cho danh mục cha tổng quát với điều kiện `whereNotIn('id', $usedIds)`), cuối cùng khôi phục lại đúng thứ tự dòng ma trận gốc của giáo viên.

---

### Phân hệ C: Tổ chức thi, Làm bài, Chống gian lận & Chấm điểm tự động

* **Bảo mật & Khôi phục phiên thi (`AttemptService`):**
  * Kiểm tra trạng thái phát hành, khung giờ `start_time` – `end_time`, quyền thành viên lớp học (`status = 'approved'`), mật khẩu phòng thi (`Hash::check`), và giới hạn số lượt thi (`max_attempts`).
  * Nếu học sinh đang có lượt thi `in_progress` chưa hết hạn, hệ thống trả về ngay đề thi đang làm (giữ nguyên thứ tự câu `question_order` và thứ tự đáp án `options_order` đã lưu trong `attempt_answers`) mà không yêu cầu nhập lại mật khẩu.
* **Đồng bộ đáp án & Khóa tương tranh (`AttemptController` & `GradingService`):**
  * Sử dụng `DB::transaction` kết hợp `lockForUpdate()` trên `exams` và `exam_attempts` khi đồng bộ đáp án (`syncAnswers`), khi nộp bài (`grade`) và khi đóng đề (`closeExam`) để ngăn chặn xung đột dữ liệu (race condition).
  * Thời gian ân hạn mạng (`grace_period_seconds`) được lấy động từ cấu hình hệ thống (`SystemSetting`).
* **Tự động thu bài quá hạn (`AutoSubmitExpiredAttempts`):**
  * Lệnh `php artisan attempts:auto-submit` chạy định kỳ mỗi phút trong `routes/console.php`, quét các lượt thi `in_progress` đã quá `expires_at + grace_period_seconds` để chấm điểm tự động và chuyển sang trạng thái `auto_submitted`.

---

### Phân hệ D: Phân tích Sư phạm (Item Analysis), Đồng bộ Độ khó & Sổ điểm Lớp học

* **Phân tích câu hỏi (`StatisticsService::getItemAnalysis`):**
  * Tính **Chỉ số độ khó thực tế** $p = \frac{\text{Số lượt trả lời đúng}}{\text{Tổng số lượt hoàn thành}}$.
  * Chia danh sách bài thi thành nhóm 27% điểm cao nhất ($p_{\text{top}}$) và 27% điểm thấp nhất ($p_{\text{bottom}}$) để tính **Chỉ số phân biệt** $D = p_{\text{top}} - p_{\text{bottom}}$.
  * Thống kê tỉ lệ chọn từng phương án A, B, C, D để phát hiện phương án nhiễu kém hiệu quả ($< 5\%$ thí sinh chọn khi số mẫu $\ge 10$) và sinh nhận xét sư phạm tự động.
* **Đồng bộ ngược độ khó về Ngân hàng (`ExamReportController::syncDifficulty`):**
  * Giáo viên có thể bấm đồng bộ để cập nhật tự động mức độ nhận thức Bloom của câu hỏi dựa trên dữ liệu thi thực tế (mặc định khi câu hỏi có tối thiểu 5 lượt làm):
    * $p \ge 0.85 \rightarrow \text{Nhận biết (`remember`)}$
    * $0.60 \le p < 0.85 \rightarrow \text{Thông hiểu (`understand`)}$
    * $0.35 \le p < 0.60 \rightarrow \text{Vận dụng (`apply`)}$
    * $p < 0.35 \rightarrow \text{Vận dụng cao (`high\_apply`)}$
* **Sổ điểm tổng hợp lớp học (`GradebookService`):**
  * Xây dựng bảng ma trận Học sinh $\times$ Kỳ thi của lớp. Điểm mỗi kỳ thi được tính theo `grading_method` (`highest`, `latest`, hoặc `average`), quy đổi về thang 10 để tính điểm trung bình các bài đã làm (`average`) và điểm trung bình tích lũy (`cumulative_average`, tính điểm 0 cho các kỳ thi đã đóng mà học sinh bỏ thi).

---

# PHẦN II: THIẾT KẾ CHI TIẾT CƠ SỞ DỮ LIỆU MYSQL (18 BẢNG & ERD)

## 2.1. Sơ đồ Quan hệ Thực thể Tổng quát (ERD - Mã PlantUML Cập nhật 18 Bảng)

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
  avatar_url : varchar(255) <<Nullable>>
  status : enum('active','locked')
}

entity "subjects" as subjects {
  *id : bigint <<PK>>
  --
  code : varchar(30) <<Unique>>
  name : varchar(150)
  description : text <<Nullable>>
}

entity "classrooms" as classrooms {
  *id : bigint <<PK>>
  --
  *teacher_id : bigint <<FK>>
  *subject_id : bigint <<FK>>
  name : varchar(150)
  class_code : varchar(20) <<Unique>>
  academic_year : varchar(20) <<Nullable>>
  is_active : boolean
  require_approval : boolean
}

entity "classroom_members" as cm {
  *id : bigint <<PK>>
  --
  *classroom_id : bigint <<FK>>
  *student_id : bigint <<FK>>
  status : enum('pending','approved','blocked')
  joined_at : datetime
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
  parsed_count : int
  status : enum('draft','completed','failed')
  draft_data : longtext <<JSON, Nullable>>
}

entity "questions" as questions {
  *id : bigint <<PK>>
  --
  *category_id : bigint <<FK>>
  *created_by : bigint <<FK>>
  import_id : bigint <<FK, Nullable>>
  content : longtext
  difficulty : enum('remember','understand','apply','high_apply')
  explanation : text <<Nullable>>
  is_active : boolean
  visibility : varchar(20) <<private|pending_public|public>>
  tags : json <<Nullable>>
}

entity "question_options" as qopt {
  *id : bigint <<PK>>
  --
  *question_id : bigint <<FK>>
  label : char(1)
  content : text
  is_correct : boolean
  sort_order : tinyint
}

entity "question_feedbacks" as qfb {
  *id : bigint <<PK>>
  --
  *question_id : bigint <<FK>>
  *student_id : bigint <<FK>>
  attempt_id : bigint <<FK, Nullable>>
  exam_id : bigint <<FK, Nullable>>
  replied_by : bigint <<FK, Nullable>>
  content : text
  teacher_reply : text <<Nullable>>
  status : varchar(20) <<pending|resolved|dismissed>>
}

entity "exams" as exams {
  *id : bigint <<PK>>
  --
  *teacher_id : bigint <<FK>>
  *subject_id : bigint <<FK>>
  import_id : bigint <<FK, Nullable>>
  title : varchar(255)
  description : text <<Nullable>>
  exam_code : varchar(20) <<Unique>>
  exam_type : enum('fixed','matrix')
  duration_minutes : int
  start_time : datetime
  end_time : datetime
  max_attempts : int
  grading_method : varchar(20) <<highest|latest|average>>
  total_score_scale : decimal(5,2)
  shuffle_questions : boolean
  shuffle_options : boolean
  review_mode : enum('no_review','score_only','full_review','after_closed')
  max_cheat_warnings : int
  access_password : varchar(100) <<Nullable>>
  status : enum('draft','published','closed')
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
  submitted_at : datetime <<Nullable>>
  total_questions : int
  correct_count : int
  total_score : decimal(5,2) <<Nullable>>
  violation_count : int
  ip_address : varchar(45) <<Nullable>>
  status : enum('in_progress','submitted','auto_submitted','violated')
}

entity "attempt_answers" as ans {
  *id : bigint <<PK>>
  --
  *attempt_id : bigint <<FK>>
  *question_id : bigint <<FK>>
  question_order : int
  options_order : json
  selected_option_id : bigint <<FK, Nullable>>
  is_flagged : boolean
  max_score : decimal(5,2)
  is_correct : boolean <<Nullable>>
  score_earned : decimal(5,2)
}

entity "cheat_logs" as cheat {
  *id : bigint <<PK>>
  --
  *attempt_id : bigint <<FK>>
  violation_type : enum('tab_switch','window_blur','exit_fullscreen','copy_paste')
  details : varchar(255) <<Nullable>>
  detected_at : datetime
}

entity "student_practice_decks" as decks {
  *id : bigint <<PK>>
  --
  *student_id : bigint <<FK>>
  title : varchar(255)
  description : text <<Nullable>>
  original_filename : varchar(255) <<Nullable>>
  questions_json : longtext <<JSON>>
  question_count : int
  attempts_count : int
  best_score : decimal(5,2) <<Nullable>>
  last_score : decimal(5,2) <<Nullable>>
}

entity "system_settings" as settings {
  *key : varchar(100) <<PK>>
  --
  value : text <<Nullable>>
}

users ||--o{ classrooms : "dạy"
subjects ||--o{ classrooms : "thuộc môn"
classrooms ||--o{ cm : "có thành viên"
users ||--o{ cm : "tham gia"

subjects ||--o{ qcat : "phân chương/bài"
qcat |o--o{ qcat : "danh mục con"
qcat ||--o{ questions : "chứa"
doc |o--o{ questions : "trích xuất thành"
questions ||--|{ qopt : "có phương án"
questions ||--o{ qfb : "nhận phản hồi"
users ||--o{ qfb : "báo lỗi / trả lời"

users ||--o{ exams : "tạo đề"
exams ||--o{ ec : "giao cho lớp"
classrooms ||--o{ ec : "nhận đề"
exams ||--o{ eq : "đề cố định"
questions ||--o{ eq : "nằm trong đề"
exams ||--o{ em : "ma trận đề"
qcat ||--o{ em : "rút từ chương"

exams ||--o{ attempts : "có lượt thi"
users ||--o{ attempts : "làm bài"
attempts ||--|{ ans : "chi tiết câu trả lời"
questions ||--o{ ans : "câu hỏi trong bài"
qopt |o--o{ ans : "phương án đã chọn"
attempts ||--o{ cheat : "ghi nhận vi phạm"
users ||--o{ decks : "tự ôn tập"
@enduml
```

---

## 2.2. Thiết kế Chi tiết 18 Bảng theo 5 Phân hệ

### Phân hệ 1: Quản lý Tài khoản, Phân quyền, Lớp học & Cấu hình Hệ thống (5 bảng)

#### Bảng 1: `users` (Người dùng hệ thống)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính tự tăng. |
| `full_name` | `VARCHAR(100)` | `NOT NULL` | Họ và tên người dùng. |
| `email` | `VARCHAR(150)` | `UNIQUE, NOT NULL` | Email đăng nhập. |
| `password` | `VARCHAR(255)` | `NOT NULL` | Mật khẩu mã hóa Bcrypt. |
| `role` | `ENUM` | `DEFAULT 'student'` | Giá trị: `'admin'`, `'teacher'`, `'student'`. |
| `student_code` | `VARCHAR(50)` | `UNIQUE, NULLABLE` | Mã số học sinh/sinh viên (dành cho `student`). |
| `avatar_url` | `VARCHAR(255)` | `NULLABLE` | Đường dẫn ảnh đại diện. |
| `status` | `ENUM` | `DEFAULT 'active'` | `'active'` (Hoạt động), `'locked'` (Bị khóa). |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Thời gian tạo và cập nhật bản ghi. |

#### Bảng 2: `subjects` (Môn học)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `code` | `VARCHAR(30)` | `UNIQUE, NOT NULL` | Mã môn học (VD: `INT1332`, `MATH12`). |
| `name` | `VARCHAR(150)` | `NOT NULL` | Tên môn học. |
| `description` | `TEXT` | `NULLABLE` | Mô tả môn học. |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps. |

#### Bảng 3: `classrooms` (Lớp học học phần)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `teacher_id` | `BIGINT UNSIGNED` | `FK (users.id)` | Giáo viên phụ trách lớp. |
| `subject_id` | `BIGINT UNSIGNED` | `FK (subjects.id)` | Lớp thuộc môn học nào. |
| `name` | `VARCHAR(150)` | `NOT NULL` | Tên lớp học. |
| `class_code` | `VARCHAR(20)` | `UNIQUE, NOT NULL` | Mã tham gia lớp 6 ký tự (loại bỏ ký tự dễ nhầm `0, O, 1, I`). |
| `academic_year`| `VARCHAR(20)` | `NULLABLE` | Năm học / Học kỳ (VD: `2026-2027`). |
| `is_active` | `BOOLEAN` | `DEFAULT 1` | Trạng thái mở/đóng lớp học. |
| `require_approval` | `BOOLEAN` | `DEFAULT 0` | *(Mới)* `1`: Học sinh nhập mã lớp phải chờ giáo viên duyệt (`pending`); `0`: Vào thẳng (`approved`). |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps. |

#### Bảng 4: `classroom_members` (Danh sách học sinh trong lớp)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `classroom_id` | `BIGINT UNSIGNED` | `FK (classrooms.id)` | Tham chiếu lớp học (`ON DELETE CASCADE`). |
| `student_id` | `BIGINT UNSIGNED` | `FK (users.id)` | Tham chiếu tài khoản học sinh (`ON DELETE CASCADE`). |
| `status` | `ENUM` | `DEFAULT 'approved'` | `'pending'` (Chờ duyệt), `'approved'` (Đã duyệt), `'blocked'` (Đã chặn). |
| `joined_at` | `DATETIME` | `DEFAULT CURRENT_TIMESTAMP`| Thời điểm tham gia lớp. |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps (`UNIQUE(classroom_id, student_id)`). |

#### Bảng 5: `system_settings` *(Mới – Cấu hình tham số hệ thống)*
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `key` | `VARCHAR(100)` | `PK` | Khóa cấu hình (`max_upload_size_kb`, `grace_period_seconds`, `default_max_cheat_warnings`, `current_semester`, `school_name`, `student_practice_enabled`). |
| `value` | `TEXT` | `NULLABLE` | Giá trị cấu hình (được ép kiểu tự động và lưu Cache 300 giây). |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps. |

---

### Phân hệ 2: Ngân hàng câu hỏi 2 tầng, Trích xuất Word/PDF & Báo lỗi câu hỏi (5 bảng)

#### Bảng 6: `question_categories` (Danh mục chương/bài đa cấp)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `subject_id` | `BIGINT UNSIGNED` | `FK (subjects.id)` | Thuộc môn học nào. |
| `parent_id` | `BIGINT UNSIGNED` | `FK (question_categories.id), NULLABLE` | Danh mục cha (`NULL` nếu là Chương gốc). Hỗ trợ truy vấn đệ quy `getAllDescendantIds()`. |
| `created_by` | `BIGINT UNSIGNED` | `FK (users.id)` | Người tạo danh mục. |
| `name` | `VARCHAR(200)` | `NOT NULL` | Tên chương/chủ đề. |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps. |

#### Bảng 7: `document_imports` (Lịch sử bóc tách file & Lưu nháp Split-Screen)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `uploaded_by` | `BIGINT UNSIGNED` | `FK (users.id)` | Giáo viên tải file lên. |
| `original_filename`| `VARCHAR(255)` | `NOT NULL` | Tên file gốc. |
| `file_path` | `VARCHAR(255)` | `NOT NULL` | Đường dẫn lưu file trên `storage/app/public/imports`. |
| `file_type` | `ENUM` | `NOT NULL` | `'docx'`, `'pdf'`. |
| `parsed_count` | `INT UNSIGNED` | `DEFAULT 0` | Số lượng câu hỏi bóc tách được. |
| `status` | `ENUM` | `DEFAULT 'draft'` | `'draft'` (Đang duyệt/lưu nháp), `'completed'` (Đã lưu vào kho), `'failed'` (Lỗi). |
| `draft_data` | `LONGTEXT` | `NULLABLE` | *(Mới)* Chuỗi JSON lưu danh sách câu hỏi nháp (`questions`, `saved_at`, `source_page`, `errors`) để mở lại chỉnh sửa tiếp. |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps. |

#### Bảng 8: `questions` (Ngân hàng câu hỏi)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `category_id` | `BIGINT UNSIGNED` | `FK (question_categories.id)` | Thuộc chương/bài nào. |
| `created_by` | `BIGINT UNSIGNED` | `FK (users.id)` | Giáo viên sở hữu câu hỏi. |
| `import_id` | `BIGINT UNSIGNED` | `FK (document_imports.id), NULLABLE`| Nguồn file Word/PDF (nếu được bóc tách tự động). |
| `content` | `LONGTEXT` | `NOT NULL` | Nội dung câu hỏi (HTML, `<img>`, công thức KaTeX). |
| `difficulty` | `ENUM` | `DEFAULT 'remember'` | `'remember'`, `'understand'`, `'apply'`, `'high_apply'`. |
| `explanation` | `TEXT` | `NULLABLE` | Lời giải chi tiết. |
| `is_active` | `BOOLEAN` | `DEFAULT 1` | `1`: Đang hoạt động; `0`: Đã ẩn (khi xóa câu hỏi đã từng dùng trong đề thi). |
| `visibility` | `VARCHAR(20)` | `DEFAULT 'public', INDEX` | *(Mới)* `'private'` (Kho cá nhân), `'pending_public'` (Chờ Admin duyệt), `'public'` (Kho chung toàn trường). |
| `tags` | `JSON` | `NULLABLE` | *(Mới)* Mảng các thẻ phân loại câu hỏi (tối đa 10 thẻ). |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps. Composite Index: `idx_category_difficulty (category_id, difficulty, is_active)`. |

#### Bảng 9: `question_options` (Các phương án lựa chọn)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `question_id` | `BIGINT UNSIGNED` | `FK (questions.id)` | Thuộc câu hỏi nào (`ON DELETE CASCADE`). |
| `label` | `CHAR(1)` | `NOT NULL` | Nhãn gốc (`A`, `B`, `C`, `D`...). |
| `content` | `TEXT` | `NOT NULL` | Nội dung phương án trả lời. |
| `is_correct` | `BOOLEAN` | `DEFAULT 0` | `1` là đáp án đúng (ẩn mặc định trên Model `QuestionOption::$hidden` để tránh lộ đáp án qua API). |
| `sort_order` | `TINYINT` | `DEFAULT 1` | Thứ tự sắp xếp mặc định. |

#### Bảng 10: `question_feedbacks` *(Mới – Báo lỗi & Phản hồi câu hỏi)*
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `question_id` | `BIGINT UNSIGNED` | `FK (questions.id)` | Câu hỏi bị báo lỗi (`ON DELETE CASCADE`). |
| `student_id` | `BIGINT UNSIGNED` | `FK (users.id)` | Học sinh gửi phản hồi (`ON DELETE CASCADE`). |
| `attempt_id` | `BIGINT UNSIGNED` | `FK (exam_attempts.id), NULLABLE` | Lượt thi phát sinh báo lỗi (`ON DELETE SET NULL`). |
| `exam_id` | `BIGINT UNSIGNED` | `FK (exams.id), NULLABLE` | Kỳ thi liên quan (`ON DELETE SET NULL`). |
| `content` | `TEXT` | `NOT NULL` | Nội dung mô tả lỗi của học sinh. |
| `teacher_reply` | `TEXT` | `NULLABLE` | Nội dung phản hồi của giáo viên/Admin. |
| `replied_by` | `BIGINT UNSIGNED` | `FK (users.id), NULLABLE` | Giáo viên/Admin đã trả lời. |
| `status` | `VARCHAR(20)` | `DEFAULT 'pending', INDEX` | `'pending'` (Chờ xử lý), `'resolved'` (Đã giải quyết), `'dismissed'` (Bác bỏ). |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps. |

---

### Phân hệ 3: Quản lý Đề thi & Ma trận đề (4 bảng)

#### Bảng 11: `exams` (Đề thi / Kỳ thi)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `teacher_id` | `BIGINT UNSIGNED` | `FK (users.id)` | Giáo viên tạo đề. |
| `subject_id` | `BIGINT UNSIGNED` | `FK (subjects.id)` | Đề thuộc môn học nào. |
| `import_id` | `BIGINT UNSIGNED` | `FK (document_imports.id), NULLABLE`| Liên kết bản bóc tách nếu tạo đề trực tiếp từ file Word/PDF. |
| `title` | `VARCHAR(255)` | `NOT NULL` | Tên kỳ thi. |
| `description` | `TEXT` | `NULLABLE` | *(Mới)* Mô tả / Hướng dẫn làm bài cho kỳ thi. |
| `exam_code` | `VARCHAR(20)` | `UNIQUE, NOT NULL` | Mã phòng thi (`EXxxxxxx`). |
| `exam_type` | `ENUM` | `NOT NULL` | `'fixed'` (Đề cố định), `'matrix'` (Đề sinh động theo ma trận). |
| `duration_minutes`| `INT UNSIGNED` | `NOT NULL` | Thời gian làm bài (phút). |
| `start_time` | `DATETIME` | `NOT NULL` | Thời điểm bắt đầu mở đề. |
| `end_time` | `DATETIME` | `NOT NULL` | Thời điểm đóng đề. |
| `max_attempts` | `INT UNSIGNED` | `DEFAULT 1` | Số lần làm bài tối đa (`0` = Không giới hạn). |
| `grading_method` | `VARCHAR(20)` | `DEFAULT 'highest'` | *(Mới)* Cách lấy điểm khi thi nhiều lần: `'highest'` (Cao nhất), `'latest'` (Lần cuối), `'average'` (Trung bình). |
| `total_score_scale`| `DECIMAL(5,2)` | `DEFAULT 10.00` | Thang điểm quy đổi. |
| `shuffle_questions`| `BOOLEAN` | `DEFAULT 1` | Đảo thứ tự câu hỏi. |
| `shuffle_options` | `BOOLEAN` | `DEFAULT 1` | Đảo thứ tự phương án trả lời. |
| `review_mode` | `ENUM` | `DEFAULT 'after_closed'`| `'no_review'`, `'score_only'`, `'full_review'`, `'after_closed'`. |
| `max_cheat_warnings`| `INT UNSIGNED` | `DEFAULT 3` | Số lần vi phạm tối đa trước khi bị tự động thu bài. |
| `access_password` | `VARCHAR(100)` | `NULLABLE` | Mật khẩu vào phòng thi (được băm bằng `Hash::make`, ẩn khỏi JSON trả về, cung cấp thuộc tính ảo `has_password`). |
| `status` | `ENUM` | `DEFAULT 'draft'` | `'draft'`, `'published'`, `'closed'`. |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps. |

#### Bảng 12: `exam_classrooms` (Phân phối đề thi cho các lớp)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `exam_id` | `BIGINT UNSIGNED` | `FK (exams.id)` | Đề thi (`ON DELETE CASCADE`). |
| `classroom_id` | `BIGINT UNSIGNED` | `FK (classrooms.id)` | Lớp được giao đề (`ON DELETE CASCADE`). |

#### Bảng 13: `exam_questions` (Chi tiết câu hỏi cho Đề cố định - `exam_type = 'fixed'`)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `exam_id` | `BIGINT UNSIGNED` | `FK (exams.id)` | Thuộc đề thi nào (`ON DELETE CASCADE`). |
| `question_id` | `BIGINT UNSIGNED` | `FK (questions.id)` | Câu hỏi trong đề. |
| `score` | `DECIMAL(5,2)` | `NOT NULL` | Điểm số của câu hỏi. |
| `order_index` | `INT UNSIGNED` | `DEFAULT 1` | Thứ tự câu hỏi gốc. |

#### Bảng 14: `exam_matrices` (Cấu hình rút đề động theo Ma trận - `exam_type = 'matrix'`)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `exam_id` | `BIGINT UNSIGNED` | `FK (exams.id)` | Thuộc đề thi nào (`ON DELETE CASCADE`). |
| `category_id` | `BIGINT UNSIGNED` | `FK (question_categories.id)` | Rút từ Chương/Chủ đề nào (bao gồm cả danh mục con). |
| `difficulty` | `ENUM` | `NOT NULL` | `'remember'`, `'understand'`, `'apply'`, `'high_apply'`. |
| `question_count` | `INT UNSIGNED` | `NOT NULL` | Số lượng câu hỏi cần bốc ngẫu nhiên. |
| `score_per_question`| `DECIMAL(5,2)` | `NOT NULL` | Điểm cho mỗi câu thuộc nhóm này. |

---

### Phân hệ 4: Tổ chức thi, Làm bài, Chấm điểm & Chống gian lận (3 bảng)

#### Bảng 15: `exam_attempts` (Lượt làm bài của học sinh)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `exam_id` | `BIGINT UNSIGNED` | `FK (exams.id)` | Đề thi học sinh tham gia. |
| `student_id` | `BIGINT UNSIGNED` | `FK (users.id)` | Học sinh làm bài. |
| `attempt_number` | `INT UNSIGNED` | `DEFAULT 1` | Lượt làm bài thứ mấy của học sinh này (1, 2...). |
| `started_at` | `DATETIME` | `NOT NULL` | Thời điểm bắt đầu làm bài (giờ Server). |
| `expires_at` | `DATETIME` | `NOT NULL` | Thời điểm hết hạn (`min(started_at + duration, exam.end_time)`), có thể được giáo viên cộng thêm giờ. |
| `submitted_at` | `DATETIME` | `NULLABLE` | Thời điểm nộp bài thực tế. |
| `total_questions` | `INT UNSIGNED` | `NOT NULL` | Tổng số câu hỏi của đề. |
| `correct_count` | `INT UNSIGNED` | `DEFAULT 0` | Số câu trả lời đúng. |
| `total_score` | `DECIMAL(5,2)` | `NULLABLE` | Điểm số đạt được (quy đổi theo `total_score_scale`). |
| `violation_count` | `INT UNSIGNED` | `DEFAULT 0` | Tổng số lần vi phạm quy chế trong ca thi. |
| `ip_address` | `VARCHAR(45)` | `NULLABLE` | Địa chỉ IP của thiết bị dự thi. |
| `status` | `ENUM` | `DEFAULT 'in_progress'` | `'in_progress'`, `'submitted'`, `'auto_submitted'`, `'violated'`. |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps. |

#### Bảng 16: `attempt_answers` (Chi tiết câu trả lời & Đề thi cá nhân hóa)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `attempt_id` | `BIGINT UNSIGNED` | `FK (exam_attempts.id)` | Thuộc lượt thi nào (`ON DELETE CASCADE`). |
| `question_id` | `BIGINT UNSIGNED` | `FK (questions.id)` | Câu hỏi được phân bổ (`UNIQUE(attempt_id, question_id)`). |
| `question_order` | `INT UNSIGNED` | `NOT NULL` | Thứ tự hiển thị câu hỏi của riêng lượt thi này. |
| `options_order` | `JSON` | `NOT NULL` | Mảng lưu thứ tự ID đáp án đã đảo (giữ nguyên khi F5). |
| `selected_option_id`| `BIGINT UNSIGNED` | `FK (question_options.id), NULLABLE` | Phương án học sinh đã chọn (kiểm tra bảo mật phải thuộc `options_order`). |
| `is_flagged` | `BOOLEAN` | `DEFAULT 0` | Đánh dấu cờ xem lại. |
| `max_score` | `DECIMAL(5,2)` | `NOT NULL` | Điểm tối đa của câu này. |
| `is_correct` | `BOOLEAN` | `NULLABLE` | `1` nếu đúng, `0` nếu sai. |
| `score_earned` | `DECIMAL(5,2)` | `DEFAULT 0.00` | Điểm thực nhận được ở câu này. |
| `updated_at` | `TIMESTAMP` | `NULLABLE` | Thời điểm lưu đáp án gần nhất. |

#### Bảng 17: `cheat_logs` (Nhật ký giám sát gian lận)
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `attempt_id` | `BIGINT UNSIGNED` | `FK (exam_attempts.id)` | Thuộc lượt làm bài nào (`ON DELETE CASCADE`). |
| `violation_type` | `ENUM` | `NOT NULL` | `'tab_switch'`, `'window_blur'`, `'exit_fullscreen'`, `'copy_paste'`. |
| `details` | `VARCHAR(255)` | `NULLABLE` | Mô tả chi tiết hành vi vi phạm. |
| `detected_at` | `DATETIME` | `DEFAULT CURRENT_TIMESTAMP`| Thời điểm phát hiện hành vi. |

---

### Phân hệ 5: Học sinh Tự ôn tập (1 bảng)

#### Bảng 18: `student_practice_decks` *(Mới – Bộ đề tự ôn tập của học sinh)*
| Tên trường | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | `PK, AUTO_INCREMENT` | Khóa chính. |
| `student_id` | `BIGINT UNSIGNED` | `FK (users.id)` | Học sinh sở hữu bộ đề (`ON DELETE CASCADE`). |
| `title` | `VARCHAR(255)` | `NOT NULL` | Tiêu đề bộ đề tự ôn tập. |
| `description` | `TEXT` | `NULLABLE` | Ghi chú mô tả bộ đề. |
| `original_filename` | `VARCHAR(255)` | `NULLABLE` | Tên file `.docx`/`.pdf` gốc học sinh đã tải lên. |
| `questions_json` | `LONGTEXT` | `NOT NULL` | Mảng JSON lưu danh sách câu hỏi, phương án và lời giải của bộ đề. |
| `question_count` | `INT UNSIGNED` | `DEFAULT 0` | Tổng số câu hỏi trong bộ đề. |
| `attempts_count` | `INT UNSIGNED` | `DEFAULT 0` | Số lần học sinh đã làm luyện tập bộ đề này. |
| `best_score` | `DECIMAL(5,2)` | `NULLABLE` | Điểm cao nhất đạt được (thang 10). |
| `last_score` | `DECIMAL(5,2)` | `NULLABLE` | Điểm của lần luyện tập gần nhất (thang 10). |
| `created_at` / `updated_at` | `TIMESTAMP` | `NULLABLE` | Timestamps. |

---

# PHẦN III: ĐẶC TẢ HỆ THỐNG BẰNG BIỂU ĐỒ UML (PLANTUML CẬP NHẬT)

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

    package "1. Xác thực & Quản trị vận hành" {
        usecase "Đăng nhập / Đăng xuất / Hồ sơ" as UC_Auth
        usecase "Quản lý tài khoản & Import/Export Excel" as UC_Users
        usecase "Quản lý danh mục Môn học chung" as UC_Subjects
        usecase "Kiểm duyệt câu hỏi lên Kho chung" as UC_Moderation
        usecase "Điều chuyển GV / Đóng khẩn cấp kỳ thi" as UC_Emergency
        usecase "Xem Nhật ký an ninh & Cấu hình hệ thống" as UC_SysConfig
    }

    package "2. Quản lý Lớp học & Sổ điểm" {
        usecase "Tạo & Quản lý lớp học (Class Code)" as UC_ManageClass
        usecase "Duyệt / Thêm học sinh vào lớp" as UC_ApproveStudent
        usecase "Xem & Xuất Sổ điểm tổng hợp (Gradebook)" as UC_Gradebook
        usecase "Tham gia lớp bằng Mã lớp" as UC_JoinClass
    }

    package "3. Ngân hàng câu hỏi 2 tầng & Bóc tách Word/PDF" {
        usecase "Quản lý cây danh mục Chương / Bài" as UC_Category
        usecase "CRUD, Nhân bản & Thao tác hàng loạt câu hỏi" as UC_QuestionCRUD
        usecase "Đề xuất câu hỏi lên Kho chung toàn trường" as UC_ReqPublic
        usecase "Trích xuất câu hỏi từ Word / PDF" as UC_ExtractDoc
        usecase "Lưu nháp & Sửa lỗi trên Split-Screen" as UC_PreviewDraft
        usecase "Xử lý & Phản hồi báo lỗi câu hỏi" as UC_ReplyFeedback
    }

    package "4. Quản lý Đề thi, Giám sát & Phân tích" {
        usecase "Tạo đề cố định / Đề ma trận / Nhân bản / Xem thử" as UC_CreateExam
        usecase "Giám sát ca thi trực tiếp & Can thiệp\n(Cộng giờ / Thu bài / Hủy lượt thi)" as UC_LiveProctor
        usecase "Phân tích Phổ điểm & Item Analysis (p, D)" as UC_Analytics
        usecase "Đồng bộ độ khó thực tế vào Ngân hàng" as UC_SyncDiff
        usecase "Xuất bảng điểm Excel" as UC_ExportExcel
    }

    package "5. Làm bài thi, Báo lỗi & Tự ôn tập" {
        usecase "Làm bài thi trực tuyến (Auto-save & Anti-cheat)" as UC_TakeExam
        usecase "Xem kết quả & Giải thích theo Review Mode" as UC_ReviewResult
        usecase "Báo lỗi câu hỏi trong bài thi" as UC_ReportQuestion
        usecase "Ôn tập Sổ tay câu hỏi sai (Mistake Notebook)" as UC_Mistakes
        usecase "Tự tạo bộ đề ôn tập từ file Word/PDF" as UC_PracticeDeck
    }
}

User --> UC_Auth

Admin --> UC_Users
Admin --> UC_Subjects
Admin --> UC_Moderation
Admin --> UC_Emergency
Admin --> UC_SysConfig

Teacher --> UC_ManageClass
Teacher --> UC_ApproveStudent
Teacher --> UC_Gradebook
Teacher --> UC_Category
Teacher --> UC_QuestionCRUD
Teacher --> UC_ReqPublic
Teacher --> UC_ExtractDoc
Teacher --> UC_ReplyFeedback
Teacher --> UC_CreateExam
Teacher --> UC_LiveProctor
Teacher --> UC_Analytics
Teacher --> UC_SyncDiff
Teacher --> UC_ExportExcel

UC_ExtractDoc ..> UC_PreviewDraft : <<include>>
UC_SyncDiff ..> UC_Analytics : <<extend>>

Student --> UC_JoinClass
Student --> UC_TakeExam
Student --> UC_ReviewResult
Student --> UC_ReportQuestion
Student --> UC_Mistakes
Student --> UC_PracticeDeck
@enduml
```

---

## 3.2. Sơ đồ Tuần tự (Sequence Diagram) – Trích xuất Word/PDF & Lưu nháp Split-Screen

```plantuml
@startuml
autonumber
skinparam sequenceMessageAlign center
skinparam responseMessageBelowArrow true

actor "Giáo viên" as Teacher
boundary "ReactJS\n(ImportPage Split-Screen)" as UI
control "ImportController\n(Laravel API)" as Controller
control "DocxExtractor / PdfExtractor\n+ QuestionTextParser" as Parser
database "MySQL Database" as DB

Teacher -> UI : Chọn file .docx / .pdf và bấm "Tải lên & Bóc tách"
activate UI
UI -> Controller : POST /api/teacher/imports/parse (file)
activate Controller

Controller -> DB : Đọc max_upload_size_kb từ SystemSetting\nLưu file gốc & INSERT document_imports (status='draft')
activate DB
DB --> Controller : import_id
deactivate DB

Controller -> Parser : extractBlocks(filePath) & parseBlocks(blocks)
activate Parser
Parser -> Parser : Đọc XML/PDF, giữ thứ tự đoạn văn & bảng biểu\nTrích xuất ảnh, bold_ranges, source_page\nChạy Regex tách câu hỏi, đáp án, lời giải & kiểm tra lỗi
Parser --> Controller : draftQuestions[] (kèm source_page, errors[])
deactivate Parser

Controller -> DB : UPDATE document_imports\nSET draft_data = {questions, saved_at}, parsed_count = N
activate DB
DB --> Controller : OK
deactivate DB

Controller --> UI : 200 OK (import_id, file_url, draft_questions[], error_count)
deactivate Controller

UI --> Teacher : Hiển thị Split-Screen đồng bộ 2 chiều\n(Trái: Thẻ câu hỏi ExamReviewCard + Palette | Phải: CodeMirror 6 ExamTextEditor + Drawer xem file gốc)

opt Giáo viên chỉnh sửa trực tiếp văn bản / chọn đáp án trên thẻ & tạm lưu bản nháp
    Teacher -> UI : Sửa nội dung trên CodeMirror 6 hoặc click chọn đáp án trên thẻ và bấm "Lưu nháp"
    UI -> Controller : PUT /api/teacher/imports/{id}/draft (questions[])
    activate Controller
    Controller -> DB : UPDATE document_imports SET draft_data = {questions, saved_at}
    Controller --> UI : 200 OK (saved_at)
    deactivate Controller
    ... Giáo viên mở lại bản nháp từ lịch sử ...
    Teacher -> UI : Bấm "Tiếp tục sửa nháp"
    UI -> Controller : GET /api/teacher/imports/{id}
    activate Controller
    Controller -> DB : Đọc draft_data từ document_imports
    Controller --> UI : 200 OK (draft_questions[], source_page, saved_at)
    deactivate Controller
end

Teacher -> UI : Sửa hết các câu báo lỗi, gán Chương & Độ khó, bấm "Xác nhận lưu"
UI -> Controller : POST /api/teacher/imports/{id}/confirm\n(questions[], create_exam?)
activate Controller
Controller -> DB : BEGIN TRANSACTION\nINSERT questions (visibility='private'|'public')\nINSERT question_options\n[Optional] INSERT exams & exam_questions\nUPDATE document_imports SET status='completed', draft_data=NULL\nCOMMIT
Controller --> UI : 201 Created (imported_count, exam?)
deactivate Controller
UI --> Teacher : Thông báo hoàn tất
deactivate UI
@enduml
```

---

## 3.3. Sơ đồ Tuần tự (Sequence Diagram) – Kiểm duyệt Ngân hàng Câu hỏi & Phản hồi Báo lỗi

```plantuml
@startuml
autonumber
skinparam sequenceMessageAlign center
skinparam responseMessageBelowArrow true

actor "Học sinh" as Student
actor "Giáo viên" as Teacher
actor "Quản trị viên" as Admin
boundary "ReactJS Client" as UI
control "Laravel API Controllers" as API
database "MySQL Database" as DB

== Luồng 1: Giáo viên đề xuất câu hỏi cá nhân lên Ngân hàng chung toàn trường ==
Teacher -> UI : Tạo câu hỏi mới (visibility = 'private') và bấm "Đề xuất lên kho chung"
UI -> API : POST /api/teacher/questions/{id}/request-public
activate API
API -> DB : UPDATE questions SET visibility = 'pending_public'
API --> UI : 200 OK ("Đã gửi đề xuất chờ Admin kiểm duyệt")
deactivate API

Admin -> UI : Mở trang Kiểm duyệt & Cấu hình (/admin/system)
UI -> API : GET /api/admin/system/questions/pending
activate API
API -> DB : SELECT * FROM questions WHERE visibility = 'pending_public'
API --> UI : Danh sách câu hỏi chờ duyệt
deactivate API

alt Admin phê duyệt
    Admin -> UI : Bấm "Phê duyệt"
    UI -> API : POST /api/admin/system/questions/{id}/approve
    API -> DB : UPDATE questions SET visibility = 'public'
    API --> UI : 200 OK (Câu hỏi hiển thị trên kho chung toàn trường)
else Admin từ chối
    Admin -> UI : Bấm "Từ chối"
    UI -> API : POST /api/admin/system/questions/{id}/reject
    API -> DB : UPDATE questions SET visibility = 'private'
    API --> UI : 200 OK (Trả câu hỏi về kho cá nhân giáo viên)
end

== Luồng 2: Học sinh báo lỗi câu hỏi trong bài thi & Giáo viên phản hồi ==
Student -> UI : Bấm "Báo lỗi câu hỏi" trong phòng thi / trang kết quả
UI -> API : POST /api/student/attempts/{attemptId}/report-question\n(question_id, content)
activate API
API -> DB : Kiểm tra question_id thuộc attempt\nINSERT INTO question_feedbacks (status = 'pending')
API --> UI : 201 Created
deactivate API

Teacher -> UI : Xem danh sách báo lỗi trên Dashboard / Ngân hàng câu hỏi
UI -> API : PUT /api/teacher/question-feedbacks/{id}/reply\n(teacher_reply, status = 'resolved')
activate API
API -> DB : UPDATE question_feedbacks SET teacher_reply = ?, status = 'resolved', replied_by = ?
API --> UI : 200 OK
deactivate API
@enduml
```

---

# PHẦN IV: DANH MỤC API ENDPOINTS & KIẾN TRÚC MÃ NGUỒN THỰC TẾ

## 4.1. Bảng tổng hợp các API Endpoints (`backend/routes/api.php`)

### 1. Xác thực & Dùng chung (`/api/auth`, `/api/subjects`)
* `POST /api/auth/login` — Đăng nhập, nhận Bearer Token Sanctum.
* `POST /api/auth/logout` — Đăng xuất, thu hồi Token hiện tại.
* `GET /api/auth/me` — Lấy thông tin người dùng hiện tại.
* `PUT /api/auth/profile` — Cập nhật họ tên, ảnh đại diện.
* `PUT /api/auth/password` — Đổi mật khẩu cá nhân.
* `GET /api/subjects` — Lấy danh sách môn học (dùng chung cho mọi vai trò đã đăng nhập).

### 2. Phân hệ Quản trị viên (`/api/admin/*` – Middleware `role:admin`)
* `GET /api/admin/dashboard/stats` — Thống kê toàn diện hệ thống, xu hướng 7 ngày, ca thi trực tiếp.
* `GET /api/admin/users-template` — Tải file Excel mẫu import người dùng.
* `GET|POST /api/admin/users`, `GET|PUT /api/admin/users/{id}` — CRUD người dùng.
* `PATCH /api/admin/users/{id}/toggle-status` — Khóa / Mở khóa nhanh 1 tài khoản.
* `POST /api/admin/users/bulk-status` — Khóa / Mở khóa hàng loạt tài khoản.
* `POST /api/admin/users/{id}/reset-password` — Đặt lại mật khẩu cho người dùng.
* `POST /api/admin/users/import` — Import danh sách người dùng từ file `.xlsx/.xls/.csv`.
* `GET|POST|PUT|DELETE /api/admin/subjects/{id?}` — Quản lý danh mục Môn học.
* `GET /api/admin/system/classrooms` — Giám sát toàn bộ lớp học trong trường.
* `POST /api/admin/system/classrooms/{id}/assign-teacher` — Điều chuyển giáo viên phụ trách lớp.
* `POST /api/admin/system/exams/{id}/emergency-close` — Đóng khẩn cấp kỳ thi và chấm tự động các bài đang thi.
* `GET /api/admin/system/questions/pending` — Danh sách câu hỏi chờ duyệt lên kho chung.
* `POST /api/admin/system/questions/{id}/approve` — Phê duyệt câu hỏi vào kho chung.
* `POST /api/admin/system/questions/{id}/reject` — Từ chối câu hỏi về kho cá nhân.
* `GET /api/admin/system/audit-logs` — Nhật ký an ninh & hoạt động hợp nhất (`cheat`, `import`, `feedback`).
* `GET|PUT /api/admin/system/settings` — Đọc và cập nhật tham số cấu hình hệ thống.

### 3. Phân hệ Giáo viên (`/api/teacher/*` – Middleware `role:teacher,admin`)
* `GET /api/teacher/dashboard` — Thống kê giảng dạy, lớp học, phổ điểm, thành viên chờ duyệt và báo lỗi câu hỏi.
* `GET|POST|PUT|DELETE /api/teacher/classrooms/{id?}` — Quản lý lớp học.
* `PATCH /api/teacher/classrooms/{id}/members/{memberId}` — Duyệt / Chặn / Xóa học sinh khỏi lớp.
* `POST /api/teacher/classrooms/{id}/add-students` — Thêm học sinh vào lớp theo danh sách Email/MSSV.
* `GET /api/teacher/classrooms/{id}/gradebook` — Xem sổ điểm tổng hợp của lớp học.
* `GET /api/teacher/classrooms/{id}/gradebook/export` — Xuất sổ điểm lớp học ra Excel.
* `GET|POST|PUT|DELETE /api/teacher/categories/{id?}` — Quản lý cây danh mục Chương/Bài.
* `GET|POST|PUT|DELETE /api/teacher/questions/{id?}` — Quản lý câu hỏi ngân hàng.
* `POST /api/teacher/questions/{id}/duplicate` — Nhân bản câu hỏi về kho cá nhân.
* `POST /api/teacher/questions/{id}/request-public` — Đề xuất / Rút đề xuất câu hỏi lên kho chung.
* `POST /api/teacher/questions/bulk-update` — Cập nhật hàng loạt câu hỏi.
* `POST /api/teacher/questions/bulk-delete` — Xóa / Ẩn hàng loạt câu hỏi.
* `GET /api/teacher/question-feedbacks` & `PUT /api/teacher/question-feedbacks/{id}/reply` — Xem và trả lời báo lỗi câu hỏi.
* `GET /api/teacher/imports`, `GET /api/teacher/imports/{id}`, `PUT /api/teacher/imports/{id}/draft`, `POST /api/teacher/imports/parse`, `POST /api/teacher/imports/{id}/confirm`, `DELETE /api/teacher/imports/{id}` — Luồng bóc tách Word/PDF và quản lý bản nháp.
* `GET|POST|PUT|DELETE /api/teacher/exams/{id?}` — Quản lý kỳ thi.
* `GET /api/teacher/exams/{id}/preview` — Xem thử đề thi (rút ngẫu nhiên từ ma trận hoặc đề cố định).
* `POST /api/teacher/exams/{id}/duplicate` — Nhân bản đề thi.
* `PUT /api/teacher/exams/{id}/questions` — Cập nhật câu hỏi cho đề cố định.
* `POST /api/teacher/exams/matrix/check` & `PUT /api/teacher/exams/{id}/matrix` — Kiểm tra và lưu cấu hình ma trận đề thi.
* `POST /api/teacher/exams/{id}/publish` & `POST /api/teacher/exams/{id}/close` — Phát hành và đóng kỳ thi.
* `GET /api/teacher/exams/{id}/report/{overview|distribution|items}` — Báo cáo thống kê, phổ điểm và Item Analysis.
* `POST /api/teacher/exams/{id}/sync-difficulty` — Đồng bộ độ khó thực tế $p$ về ngân hàng câu hỏi.
* `GET /api/teacher/exams/{id}/attempts` & `GET /api/teacher/exams/{id}/attempts/{attemptId}` — Danh sách lượt thi và chi tiết bài làm + log vi phạm.
* `POST /api/teacher/exams/{id}/attempts/{attemptId}/add-time` — Cộng thêm giờ làm bài cho thí sinh đang thi.
* `POST /api/teacher/exams/{id}/attempts/{attemptId}/force-submit` — Thu bài cưỡng chế.
* `DELETE /api/teacher/exams/{id}/attempts/{attemptId}/reset` — Hủy lượt thi lỗi để thí sinh làm lại.
* `GET /api/teacher/exams/{id}/monitor` — Giám sát phòng thi theo thời gian thực.
* `GET /api/teacher/exams/{id}/export` — Xuất bảng điểm kỳ thi ra Excel.

### 4. Phân hệ Học sinh (`/api/student/*` – Middleware `role:student`)
* `GET /api/student/dashboard` — Góc học tập, thống kê điểm số, biểu đồ tiến bộ và kỳ thi đang mở.
* `GET /api/student/classrooms` & `POST /api/student/classrooms/join` — Danh sách lớp học và tham gia lớp bằng mã.
* `GET /api/student/classrooms/{id}/exams`, `GET /api/student/exams`, `POST /api/student/exams/find-by-code` — Tra cứu danh sách đề thi.
* `POST /api/student/exams/{id}/start` — Bắt đầu hoặc tiếp tục lượt làm bài.
* `GET /api/student/attempts/{id}` — Lấy dữ liệu đề thi đang làm hoặc kết quả sau khi nộp.
* `PUT /api/student/attempts/{id}/sync-answers` — Auto-save đồng bộ đáp án và cờ đánh dấu.
* `POST /api/student/attempts/{id}/cheat-log` — Ghi nhận vi phạm quy chế thi.
* `POST /api/student/attempts/{id}/submit` — Nộp bài và chấm điểm tự động.
* `GET /api/student/attempts/{id}/result` — Xem kết quả bài thi theo `review_mode`.
* `POST /api/student/attempts/{id}/report-question` — Báo lỗi câu hỏi trong lượt thi.
* `GET /api/student/practice/mistakes` — Xem Sổ tay câu hỏi sai (Mistake Notebook).
* `POST /api/student/practice/parse-file` — Bóc tách file `.docx`/`.pdf` để tạo bộ đề tự ôn tập.
* `GET|POST /api/student/practice/decks`, `GET|DELETE /api/student/practice/decks/{id}`, `POST /api/student/practice/decks/{id}/submit` — Quản lý và làm bài trên bộ đề tự ôn tập cá nhân.

---

## 4.2. Cấu trúc Trang Giao diện Frontend (`frontend/src/`)

* **Design System, Layouts & Thành phần Dùng chung:**
  * `theme/antdTheme.js` & `styles/*.css` (`tokens.css`, `base.css`, `shell.css`, `components.css`, `auth.css`, `admin.css`, `teacher.css`, `student.css`, `exam.css`, `responsive.css`): Hệ thống Design Tokens chuẩn hóa màu sắc (Sidebar Navy `#0B1C38`, Primary `#2563EB`), kiểu chữ `Be Vietnam Pro` và bố cục đáp ứng đa thiết bị (`1366px`, `1024px`, `390px`).
  * `layouts/AppLayout.jsx`: Giao diện khung quản trị/học tập chia menu động theo từng vai trò (`admin`, `teacher`, `student`), hỗ trợ skip-link và ngăn kéo điều hướng trên mobile/tablet.
  * `components/ui/` (`PageHeader.jsx`, `SectionCard.jsx`, `StatCard.jsx`, `NoticeBanner.jsx`, `IconTile.jsx`, `InitialsAvatar.jsx`) & `components/{BrandLogo,DateTimeField,QuestionPalette,HomeRedirect}.jsx`: Bộ thành phần giao diện dùng chung đồng nhất trên toàn ứng dụng.
  * `components/RoleGuard.jsx`: Kiểm soát quyền truy cập route theo trạng thái đăng nhập và mảng `roles`.
  * `components/MathContent.jsx`: Làm sạch HTML bằng `DOMPurify` và kết xuất công thức toán học `$...$`, `$$...$$`, `\(...\)`, `\[...\]` bằng `KaTeX`.
  * `components/import/{ExamReviewCard,ExamTextEditor}.jsx` & `utils/examTextParser.js`: Bộ thẻ rà soát câu hỏi tương tác, trình soạn thảo văn bản đề thi trực tiếp trên nền CodeMirror 6 và bộ phân tích/đồng bộ hai chiều thời gian thực.
* **Các trang Quản trị viên (`pages/admin/`):**
  * `AdminDashboardPage.jsx`: Biểu đồ xu hướng thi 7 ngày, phân bố trạng thái bài thi, giám sát ca thi trực tiếp.
  * `UsersPage.jsx`: Quản lý tài khoản, khóa/mở khóa hàng loạt, đặt lại mật khẩu, tải mẫu và import Excel.
  * `SubjectsPage.jsx`: Quản lý danh mục môn học.
  * `AdminSystemPage.jsx`: 4 tab chuyên biệt gồm Kiểm duyệt câu hỏi kho chung, Giám sát lớp học & Đóng đề khẩn cấp, Nhật ký an ninh (`Audit Logs`), và Cấu hình tham số hệ thống.
* **Các trang Giáo viên (`pages/teacher/`):**
  * `TeacherDashboardPage.jsx`: Tổng quan giảng dạy, biểu đồ phổ điểm, duyệt nhanh học sinh và trả lời phản hồi câu hỏi.
  * `ClassroomsPage.jsx`: Quản lý lớp học, thành viên, cấu hình duyệt tự động/thủ công và xem/xuất **Sổ điểm tổng hợp (Gradebook)**.
  * `QuestionBankPage.jsx`: Quản lý cây danh mục, ngân hàng câu hỏi (Kho cá nhân / Kho chung), gắn thẻ, nhân bản, đề xuất công khai, thao tác hàng loạt và quản lý phản hồi báo lỗi câu hỏi.
  * `ImportPage.jsx`: Tải file `.docx`/`.pdf`, lưu/mở lại bản nháp, giao diện **Split-Screen đồng bộ hai chiều thời gian thực** giữa danh sách thẻ câu hỏi (`ExamReviewCard` + bảng số thứ tự câu hỏi) và trình soạn thảo văn bản cấu trúc CodeMirror 6 (`ExamTextEditor`), kèm ngăn kéo (`Drawer`) xem file `.docx`/`.pdf` gốc và xác nhận lưu ngân hàng / tạo đề thi.
  * `ExamsPage.jsx` & `ExamCreateEditPage.jsx`: Danh sách đề thi, tạo/sửa đề cố định và đề ma trận, xem thử đề thi (`Preview Modal`), nhân bản đề thi.
  * `ExamReportPage.jsx`: Báo cáo thống kê kỳ thi, biểu đồ phổ điểm, phân tích câu hỏi Item Analysis ($p$, $D$), đồng bộ độ khó về ngân hàng, giám sát trực tiếp và can thiệp ca thi (cộng giờ, thu bài, hủy lượt thi, xem chi tiết bài làm + log gian lận).
* **Các trang Học sinh (`pages/student/`):**
  * `StudentDashboardPage.jsx`: Góc học tập cá nhân, biểu đồ tiến bộ điểm số, danh sách kỳ thi đang mở và lịch sử báo lỗi câu hỏi.
  * `StudentClassroomsPage.jsx` & `StudentExamsPage.jsx`: Tham gia lớp bằng mã, tìm đề thi bằng mã phòng thi, xem lịch sử các lượt làm bài và điểm tổng kết theo `grading_method`.
  * `ExamRoomPage.jsx`: Giao diện phòng thi toàn màn hình độc lập, đồng hồ đếm ngược, bảng câu hỏi, tự động lưu, cảnh báo gian lận và nút báo lỗi câu hỏi.
  * `ExamResultPage.jsx`: Hiển thị kết quả, đáp án và lời giải chi tiết theo chính sách `review_mode`.
  * `StudentPracticePage.jsx`: Tự tạo đề ôn tập từ file Word/PDF, làm bài luyện tập có đảo câu/đáp án và ôn tập trên **Sổ tay câu hỏi sai (Mistake Notebook)**.

---

# PHẦN V: TỔNG HỢP CÁC ĐIỂM NÂNG CẤP SO VỚI THIẾT KẾ BAN ĐẦU & KẾT QUẢ KIỂM THỬ

## 5.1. Bảng đối chiếu thay đổi giữa Thiết kế ban đầu và Hiện trạng triển khai

| Hạng mục | Thiết kế ban đầu (`t_i_li_u_thi_t_k_h_th_ng_thi_tr_c_nghi_m.md`) | Hiện trạng triển khai thực tế (`tai_lieu_thiet_ke_he_thong_cap_nhat.md`) |
| :--- | :--- | :--- |
| **Số lượng bảng CSDL** | 15 bảng. | **18 bảng** (bổ sung `question_feedbacks`, `student_practice_decks`, `system_settings`) và mở rộng cột trên 4 bảng (`classrooms.require_approval`, `questions.visibility`, `questions.tags`, `document_imports.draft_data`, `exams.description`, `exams.grading_method`). |
| **Bóc tách Word/PDF** | Bóc tách 1 lần, duyệt trực tiếp trên React State rồi lưu ngay. | Hỗ trợ chuyển đổi công thức toán Word OMML (`m:oMath`) sang LaTeX (`OmmlToLatexConverter`); đọc bảng đáp án Word ngang/dọc; tự động xử lý ảnh neo đầu dòng tiêu đề câu hỏi và đoạn dẫn/ảnh ngữ cảnh dùng chung; giao diện **Split-Screen đồng bộ hai chiều thời gian thực** (Thẻ câu hỏi + trình soạn thảo CodeMirror 6 + `Drawer` xem file gốc); hỗ trợ **lưu nháp (`draft_data`)** nhiều lần và giữ số trang PDF (`source_page`). |
| **Ngân hàng câu hỏi** | Kho câu hỏi chung một cấp độ hiển thị. | **Ngân hàng 2 tầng**: Kho cá nhân (`private`) và Kho chung toàn trường (`public`) có quy trình đề xuất (`pending_public`) và Admin kiểm duyệt; hỗ trợ gắn `tags`, nhân bản, sửa/xóa hàng loạt. |
| **Thuật toán Ma trận đề** | Rút ngẫu nhiên từng dòng theo `category_id` và `difficulty`. | Hỗ trợ rút đệ quy cả danh mục con (`getAllDescendantIds()`); **ưu tiên rút từ nhánh hẹp/ít câu trước (`orderedRows`)** để chống xung đột và trùng câu hỏi khi ma trận có cả chương cha và bài con. |
| **Quản lý Lớp học & Điểm số** | Chỉ xuất điểm từng đề thi đơn lẻ. | Bổ sung **Sổ điểm tổng hợp toàn lớp (`GradebookService`)** quy đổi thang 10 theo `grading_method` (`highest`, `latest`, `average`), tính trung bình các bài đã thi và trung bình tích lũy, xuất Excel sổ điểm lớp. |
| **Giám sát & Phân tích Đề thi** | Xem phổ điểm và tỉ lệ đúng/sai cơ bản. | Bổ sung Trung vị, Độ lệch chuẩn, Chỉ số phân biệt $D$ (27% nhóm đầu/cuối), đánh giá phương án nhiễu, **đồng bộ ngược độ khó thực tế $p$ vào Ngân hàng câu hỏi**, và bộ công cụ can thiệp ca thi (Cộng giờ, Thu bài cưỡng chế, Hủy lượt thi lỗi). |
| **Phân hệ Học sinh** | Làm bài thi và xem kết quả. | Bổ sung **Góc học tập (`StudentDashboardPage`)**, **Báo lỗi câu hỏi trong bài thi**, **Sổ tay câu hỏi sai (Mistake Notebook)** và **Tự tạo bộ đề ôn tập từ file Word/PDF cá nhân (`StudentPracticePage`)**. |
| **Quản trị Hệ thống (Admin)** | Quản lý tài khoản và môn học. | Bổ sung trung tâm **Kiểm duyệt & Cấu hình (`AdminSystemPage`)**: duyệt câu hỏi kho chung, điều chuyển giáo viên lớp học, đóng khẩn cấp kỳ thi, nhật ký an ninh hợp nhất (`Audit Logs`) và cấu hình tham số động (`SystemSetting`). |

---

## 5.2. Độ phủ Kiểm thử Tự động (Automated Testing Coverage)

Dự án được trang bị bộ kiểm thử tự động gồm **90 kịch bản kiểm thử (670 assertions)** trong `backend/tests/` (cùng kiểm tra tĩnh `npm run lint` đạt 0 lỗi trên 46 tệp nguồn và `npm run build` đạt 3.606 module ở `frontend/`):

* **Unit Tests (`backend/tests/Unit/` — 40 tests):**
  * `DocxExtractorTest` (10 tests): Kiểm tra đọc XML `.docx`, giữ thứ tự đoạn văn/bảng biểu/bảng lồng nhau, nhận diện gạch chân, màu chữ, kế thừa in đậm từ Style, xuống dòng, tab, trích xuất hình ảnh, tự động dời ảnh nổi neo ở đầu tiêu đề câu hỏi (`relocateLeadingHeadingImages`) và xử lý file lỗi.
  * `OmmlToLatexConverterTest` (3 tests): Kiểm tra chuyển đổi biểu thức toán học Word OMML (`m:oMath`) sang cú pháp LaTeX `$...$` (phân số, căn thức, lũy thừa/chỉ số dưới, ma trận, ký hiệu giải tích/hình học) và tích hợp trực tiếp trong luồng đọc `.docx`.
  * `PdfExtractorTest` (3 tests): Kiểm tra trích xuất văn bản theo từng trang (`source_page`), giữ thứ tự trang kể cả trang trắng, phát hiện PDF scan không có lớp văn bản (yêu cầu OCR) và PDF hỏng.
  * `QuestionTextParserTest` (23 tests): Kiểm tra nhận diện câu hỏi, đáp án đánh dấu `*`, 3 quy cách đáp án in đậm (nhãn, nội dung, toàn phần) vs. in đậm cục bộ một phần, bảng đáp án cuối bài dạng văn bản và dạng bảng Word ngang/dọc, tách ảnh đầu dòng và đoạn dẫn ngữ cảnh dùng chung (`Dùng ngữ liệu...`, ảnh độc lập cuối câu trước) sang câu kế tiếp, phát hiện trùng số thứ tự câu hỏi, và kiểm tra đầy đủ các lỗi cú pháp câu hỏi.
  * `ExampleTest` (1 test): Kiểm tra khởi tạo môi trường Unit test.
* **Feature Tests (`backend/tests/Feature/` — 50 tests):**
  * `AuthRbacTest` (5 tests): Kiểm tra đăng nhập, chặn tài khoản bị khóa, phân quyền RBAC giữa Admin/Teacher/Student, tham gia lớp học bằng mã.
  * `ImportConfirmTest` (1 test) & `ImportParsingTest` (8 tests): Kiểm tra toàn bộ vòng đời tải file Word/PDF, lưu nháp, mở lại bản nháp giữ nguyên `source_page`, xác nhận lưu câu hỏi/đề thi cố định, và luồng học sinh tự tạo đề ôn tập từ file.
  * `MatrixExamTest` (2 tests): Kiểm tra tính khả dụng của ma trận và rút đề ngẫu nhiên đúng số lượng.
  * `AttemptFlowTest` (4 tests): Kiểm tra bắt đầu làm bài (ẩn `is_correct`), khôi phục phiên thi khi F5, đồng bộ đáp án (`sync-answers`), nộp bài chấm điểm và tự động đình chỉ khi vi phạm quy chế vượt ngưỡng.
  * `StatisticsTest` (1 test): Kiểm tra tính toán thống kê tổng quan, phổ điểm và phân tích câu hỏi Item Analysis ($p$, $D$).
  * `SystemRegressionTest` (10 tests): Kiểm tra bảo mật câu hỏi `private`/`pending_public` giữa các giáo viên, khóa bài thi khi đóng đề hoặc đóng khẩn cấp, ẩn điểm khi `review_mode = no_review`, chống trùng câu hỏi ma trận cha-con, thời gian ân hạn (`grace_period_seconds`), sổ tay câu sai sau khi đóng đề và đặt lại mật khẩu.
  * `BusinessRulesRegressionTest` (18 tests): Kiểm tra toàn diện các quy tắc nghiệp vụ cốt lõi: luồng duyệt thành viên lớp học (`pending`/`approved`/`blocked`), sổ điểm lớp học (`GradebookService`) và xuất Excel, đề xuất & Admin duyệt/từ chối câu hỏi kho chung, nhân bản đề thi, can thiệp phòng thi (`add-time`, `force-submit`, `reset`), tự động thu bài hết giờ (`exams:auto-submit-expired`), đồng bộ độ khó thực tế $p$ về ngân hàng câu hỏi, và bộ đề tự ôn tập của học sinh.
  * `ExampleTest` (1 test): Kiểm tra khởi tạo HTTP Feature test.

---

## 5.3. Hướng dẫn kết xuất hình ảnh từ mã PlantUML

* **Cách 1 (VS Code):** Cài đặt extension **PlantUML** (tác giả *jebbs*), lưu các khối mã `@startuml ... @enduml` vào file `.puml`, nhấn `Alt + D` để xem trước và chọn **Export Current Diagram** dưới định dạng **SVG** hoặc **PNG**.
* **Cách 2 (Trực tuyến):** Truy cập **planttext.com** hoặc **kroki.io**, dán từng khối mã `@startuml ... @enduml` vào để tải ảnh chất lượng cao chèn vào báo cáo Word.
