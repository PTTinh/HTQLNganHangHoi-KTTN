# Nâng cấp hệ thống thi dưới 100 người đồng thời — 11/12/2026

## 1. Phạm vi và trạng thái phát hành

Bản nâng cấp giữ kiến trúc Laravel/MySQL/React, chạy trên hosting hiện có, ưu tiên đăng nhập, lưu đáp án, nộp bài và giám sát bằng HTTP polling. Mốc diễn tập cuối là **96 học sinh + 2 giáo viên + 1 quản trị viên**, đề 50 câu.

Đã triển khai trong mã nguồn: heartbeat nhẹ; lưu theo câu và phiên bản; nháp theo tài khoản/lượt; chấm theo lô; đóng đề bằng giao dịch ngắn; xử lý nền theo nhóm; giám sát mỗi 3 giây; nhật ký can thiệp; chính sách giám thị quyết định; chuyển máy có duyệt; AI 1 rà câu đang chọn với cờ tắt mặc định; bộ tạo dữ liệu và script diễn tập. Database local `doan2_exam` đã chạy bốn migration ngày 11/12, gồm phần giữ lịch sử lượt hủy và xác nhận thông báo giám thị. Chưa triển khai lên hosting hoặc đo tải 99 người trên gói hosting thực.

**AI 2 trợ giảng sau thi và AI 3 tóm tắt chất lượng đề là giai đoạn sau**, chỉ mở khi nghiệm thu ca tải và AI 1. Không có API AI cho học sinh trong bản này. Thống kê Item Analysis hiện có vẫn hoạt động độc lập.

| Tiêu chí | Ngưỡng nghiệm thu | Cách xác nhận |
| --- | --- | --- |
| Đăng nhập cùng IP | 96 tài khoản hợp lệ trong 1 phút | HTTP cùng máy phát tải; kiểm thử chức năng bổ sung |
| Bắt đầu lặp | Một lượt đang làm cho mỗi học sinh/đề | Gọi đồng thời `start`, so ID và thứ tự đề |
| Lưu đáp án | p95 < 1.000 ms; đủ mọi giá trị đã ACK | Script tải và đối chiếu heartbeat |
| Nộp bài | p95 < 3.000 ms; một kết quả khi nộp lặp | So ID lượt và `submitted_at`; đối chiếu điểm |
| Giám sát | p95 < 5.000 ms từ máy chủ ghi đến màn hình | Hai trình duyệt và mốc nhận trên server |
| Thiết bị im lặng | Quá 45 giây không liên lạc thì có nhãn | Ngắt mạng máy học sinh, giữ máy giáo viên online |

Các hạn mức CPU 200%, RAM 4 GB, 100 Entry Processes, 1.024 IOPS và dung lượng 772 MB/1 GB là thông tin của kế hoạch đầu vào. Phải kiểm tra lại trong cPanel lúc diễn tập; tài liệu này không xác nhận đó là số đo hiện tại.

## 2. Các luồng nghiệp vụ sau nâng cấp

### 2.1. Đăng nhập từ phòng máy

`POST /api/auth/login` dùng limiter riêng `exam-login`: tối đa 300 yêu cầu/IP/phút. Đăng ký vẫn có giới hạn riêng. Email được cắt khoảng trắng và chuẩn hóa trước xác thực. Mỗi email có bộ đếm 10 lần sai trong 60 giây; đăng nhập đúng xóa bộ đếm. Bộ đếm dùng hash email, không đặt email thô trong cache key. HTTP 429 trả `Retry-After`; bộ đếm theo email còn trả `retry_after` trong JSON.

Đây là hạn mức phòng thi, không phải cam kết mọi lần đăng nhập hoàn thành trong một giây. Thời gian băm mật khẩu, CPU và cấu hình cache vẫn phải đo trên hosting. Xác minh email, khóa tài khoản và duyệt giáo viên giữ nguyên.

### 2.2. Vào thi và tiếp tục trên cùng máy

Khóa chia sẻ kỳ thi và khóa tài khoản học sinh chống tạo lượt trùng khi bấm bắt đầu nhiều lần. Đề và thứ tự phương án được chụp/lưu như trước. Client tạo UUID thiết bị theo tài khoản trong `localStorage`, gửi `write_session_id` khi bắt đầu. Server chỉ lưu SHA-256 của UUID, không trả hash qua API.

Với đề mới có `single_writer=true`, UUID được gắn vào lượt sau khi lấy khóa. Tải lại hoặc kết nối lại cùng trình duyệt tiếp tục dùng UUID đó. Các tab cùng hồ sơ trình duyệt là cùng thiết bị; phiên bản từng câu vẫn phát hiện sửa trùng giữa các tab. Đây là kiểm soát quyền ghi ở cấp ứng dụng, không phải nhận diện phần cứng hay biện pháp phát hiện thiết bị thứ hai.

Đề đã có trước migration giữ `single_writer=false`, `violation_policy=auto_submit`. Ba đường tạo đề mới — tạo thường, nhân bản, xác nhận import kèm tạo đề — dùng `single_writer=true`, `violation_policy=proctor_review`. Không đổi chính sách kỳ thi cũ đang diễn ra.

### 2.3. Heartbeat và đồng hồ

Toàn đề chỉ tải khi bắt đầu/khôi phục. Trong phòng thi, client gửi heartbeat khoảng 15 giây, rải chu kỳ 12,5–17,5 giây giữa các máy và gọi khi lấy lại focus. Mỗi effect chỉ có một yêu cầu heartbeat đang chờ; timeout 8 giây. Response trả giờ server, hạn, số giây còn lại, trạng thái, `answers_revision` và cờ cần xem xét.

Nếu client chưa biết revision hiện tại, response thêm `answers` chỉ gồm ID câu, phương án đã chọn, cờ và phiên bản. Không tải nội dung câu, snapshot, lời giải hoặc phương án đúng. Đồng hồ dùng thời gian còn lại server xác nhận; gia hạn được nhận qua heartbeat. Máy chủ quyết định hết giờ và ân hạn, không tin đồng hồ client.

### 2.4. Lưu đáp án, mất mạng và xung đột

`sync-answers` chỉ truy vấn các câu có trong request, kiểm tra phương án thuộc `options_order`, khóa lượt trước khi ghi. `sync_version` tăng khi lựa chọn/cờ thay đổi; `answers_revision` tăng ở cấp lượt khi có câu được xác nhận. Client mới phải gửi `base_version` cho từng câu. Client cũ trên đề cũ được giữ tương thích.

Client debounce 2 giây, thử lại các câu còn chờ mỗi 5 giây, timeout lưu 10 giây. Bản nháp dùng khóa `exam_draft_v2_{user_id}_{attempt_id}`. Chỉ xóa một thay đổi khi ACK đúng giá trị đã gửi. Nếu học sinh sửa tiếp khi request đang chạy, giữ sửa đổi mới và cập nhật `base_version` từ ACK.

Khi khôi phục, so bản nháp với dữ liệu server. Nếu khác phiên bản, hiển thị bản nháp cạnh lựa chọn máy chủ để học sinh chọn **Dùng bản nháp** hoặc **Giữ đáp án đã lưu**. API lưu trả `conflicts`; nộp có xung đột trả HTTP 409 trước khi chấm. Bản nháp cũ `exam_draft_{examId}` chỉ được chuyển sang khóa mới sau khi server xác nhận chính `attempt_id` đó thuộc tài khoản hiện tại; xóa khóa cũ sau khi chuyển thành công.

Nhãn lưu hiển thị **Máy chủ đã lưu lúc HH:mm:ss**, hoặc số câu trên thiết bị đang chờ gửi. Không báo đã lưu chỉ vì có dữ liệu trong trình duyệt. Nếu trình duyệt không ghi được localStorage, hiện lỗi rõ ràng. Khi tải lại lúc mất mạng, trang có nút thử lại và giữ nháp để khôi phục sau khi có mạng; không hỗ trợ mở toàn đề offline từ cache.

Nếu lượt bị thu/hết giờ mà còn câu chưa ACK, giữ nháp để đối chiếu và cảnh báo ở trang kết quả. Không tự gửi các đáp án đó vào lượt đã kết thúc. Sau nộp thành công, biên nhận có mã lượt thi và `submitted_at` của server.

### 2.5. Nộp bài, đóng đề và chấm nền

Các đường ghi khóa theo thứ tự **kỳ thi → lượt thi**. Nộp lặp đọc trạng thái sau khóa và trả kết quả cũ. `GradingService` đọc các câu của một lượt, ghép đáp án cuối trong bộ nhớ, tính đúng/sai từ snapshot và `upsert` điểm theo lô trong giao dịch của lượt đó. Điểm tổng được tính từ cùng tập câu trong bộ nhớ. Không ghi một truy vấn cập nhật điểm riêng cho mỗi câu.

`closeExam` chỉ khóa kỳ thi, ghi `status=closed`, `closed_at`, rồi commit. Khóa này chờ các giao dịch lưu đã vào trước hoàn tất; sau commit, API từ chối đáp án đến sau. Giáo viên đóng đề không còn chờ chấm toàn phòng trong một giao dịch.

`attempts:auto-submit` quét theo `chunkById(25)` và gọi chấm từng lượt bằng giao dịch riêng. Điều kiện gồm lượt quá `expires_at + grace`, lượt thuộc kỳ thi đã đóng thủ công và lượt không gia hạn thuộc kỳ thi đã qua giờ kết thúc chung. Lượt gia hạn vẫn được thi sau hạn chung nếu đề chưa đóng thủ công. Heartbeat, xem lượt và nộp cũng có thể hoàn tất lượt đã đến hạn. Cron mỗi phút có `withoutOverlapping(5)`; đây là khóa có TTL 5 phút, cần theo dõi nếu một ca xử lý kéo dài quá TTL.

Sau đóng đề, một số dòng có thể tạm còn trạng thái `in_progress` cho tới heartbeat hoặc cron tiếp theo; chúng đã bị khóa nhận đáp án. Chính sách `review_mode` vẫn được kiểm tra ở backend, kể cả các lượt gia hạn.

### 2.6. Biên nhận và thi lại

Trong **Kỳ thi trực tuyến**, sinh viên có thể tìm theo tên đề, mã phòng hoặc lớp và lọc theo tiến độ. Chọn **Vào bằng mã phòng** ở đầu trang nếu đã có mã. Từ bảng danh sách, chọn **Xem biên nhận** để mở lượt đã nộp gần nhất hoặc chọn **Lịch sử → Chi tiết** để mở từng lượt, kể cả lượt đã hủy.

Màn hình **Kết quả bài thi** hiển thị thẻ điểm và thẻ trạng thái, kèm giờ máy chủ xác nhận và lý do công khai nếu có. Bên dưới, **Nhật ký hoạt động** nhóm tối đa 20 hoạt động mới nhất theo ngày và ghi rõ hoạt động nào tính cảnh báo. Chính sách `no_review` vẫn cho xem biên nhận và giữ kín điểm, câu hỏi, đáp án. Lượt cũ thiếu lý do công khai hiển thị đúng tình trạng dữ liệu.

**Cho thi lại** đánh dấu thời điểm hủy, giữ bài làm và các quyết định trước đó. Trang thi và bảng điểm loại lượt hủy khỏi số lượt hợp lệ. Sinh viên có thể vào lượt mới khi đề còn mở, còn quyền và chưa có lượt đang làm. Nếu giám thị kết thúc bài khi máy còn đáp án chưa xác nhận, biên nhận báo số câu còn trên thiết bị. Giữ nguyên trình duyệt để giám thị đối chiếu. Điểm chỉ tính các đáp án máy chủ đã nhận.

## 3. Giám sát và quyết định của giám thị

Tab Giám sát gọi duy nhất API monitor v2 mỗi 3 giây, tối đa một request đang chờ, timeout 4 giây. Ẩn tab thì dừng và hủy request; quay lại thì lấy dữ liệu ngay. API phổ điểm chỉ tải khi mở tab 1; Item Analysis chỉ tải khi mở tab 2; bảng điểm chỉ tải khi mở tab 3. Một lần lấy tổng quan vẫn diễn ra khi mở/chuyển tab để có thông tin đề, không lặp theo nhịp giám sát.

Mỗi dòng có số câu máy chủ đã nhận, hạn còn lại, lần liên lạc cuối, cảnh báo gần nhất, trạng thái **Cần xem xét** và yêu cầu chuyển máy. `last_seen_at` cập nhật khi vào thi, heartbeat hoặc lưu bài. Quá 45 giây gắn **Chưa nhận tín hiệu**; đây không tự chứng minh gian lận. Máy giáo viên lỗi mạng thì giữ bảng cũ, báo lỗi và giữ giờ cập nhật cuối theo server.

Monitor giữ 50 sự kiện gần nhất trong đề, gồm nộp, tự nộp, cần xem xét, cộng giờ, thu bài, quyết định tiếp tục, yêu cầu/chấp thuận/từ chối chuyển máy và giải trình. Chi tiết lượt giữ toàn bộ nhật ký can thiệp và cheat log, gồm giờ thiết bị khai báo và giờ server nhận. Thẻ Đã nộp đếm học sinh riêng biệt, số lượt thi hiển thị riêng.

### 3.1. Cảnh báo có thể gửi lại

Client ghi mỗi sự kiện một `event_id` UUID cùng `client_detected_at`, giữ hàng đợi theo tài khoản/lượt trong localStorage và thử gửi lại mỗi 10 giây hoặc khi có mạng. Unique `(attempt_id,event_id)` và khóa lượt đảm bảo một mã chỉ tăng bộ đếm một lần. `detected_at` là giờ server nhận, không tin giờ client để quyết định hạn thi. Sự kiện của lượt đã kết thúc bị từ chối; hàng đợi cục bộ không dùng để sửa điểm hay kéo dài thời gian thi.

Với đề mới, đạt ngưỡng thì đặt `needs_review_at` và ghi sự kiện. Học sinh tiếp tục làm và có thể giải trình. Giám thị mở nhật ký, xem kết nối và giải trình, chọn cho tiếp tục hoặc thu bài. Mọi quyết định có actor, thời điểm server và lý do bắt buộc. Cho tiếp tục xóa cờ đang chờ; sự kiện mới sau đó có thể đưa lượt trở lại danh sách cần xem xét. Bộ đếm cảnh báo và lịch sử không bị xóa.

Với đề cũ, vẫn tự thu ở ngưỡng theo chính sách đã công bố. Trình duyệt hiển thị đúng chính sách trước khi vào từ danh sách/mã phòng và trong hộp cảnh báo.

### 3.2. Chuyển máy

1. Trên máy mới, học sinh đăng nhập và bấm tiếp tục. API trả 409 `WRITE_SESSION_CONFLICT` kèm mã lượt.
2. Học sinh bấm **Yêu cầu giám thị chuyển máy**. Server giữ hash thiết bị đích ở `pending_session_hash`; chỉ một yêu cầu đích chờ duyệt, không tự ghi đè bằng máy thứ ba.
3. Giám thị xác minh người thi và thiết bị, bấm duyệt/từ chối trong monitor, nhập lý do.
4. Khi duyệt, server thay `write_session_hash` trong khóa lượt, xóa pending và ghi sự kiện. Máy mới bấm **Thử lại** để nhận đề và đáp án đã lưu. Máy cũ bị từ chối lưu/nộp/heartbeat; giữ nháp trên máy cũ để đối chiếu.

Chỉ giáo viên sở hữu đề hoặc admin có quyền giám sát/can thiệp. Hai giáo viên cùng giám sát một đề không được cấp quyền tự động: mô hình hiện tại mỗi đề có một giáo viên phụ trách. Kịch bản 99 người dùng hai đề 50 câu, mỗi giáo viên phụ trách 48 học sinh; admin có thể xem cả hai.

Thi tại trường vẫn cần đối chiếu danh tính, chỗ ngồi, đảo câu/phương án và giám sát trực tiếp. Thi từ xa nên dùng dữ kiện riêng/biến thể tương đương; bài quan trọng có thể lấy mẫu yêu cầu giải thích ngắn cách giải sau thi. Nhật ký trình duyệt hỗ trợ giám thị, không bao quát thiết bị ngoài màn hình.

### 3.3. Thao tác trong ca thi

Mở **Báo cáo kỳ thi → Giám sát trực tiếp** và tìm dòng thí sinh. Lượt chờ xử lý cảnh báo có nút **Xem xét** và dải thông tin ngay dưới dòng. Menu **⋮** ở cột **Thao tác** chứa những việc giáo viên có thể thực hiện với lượt đó. Bấm tên thí sinh hoặc chọn **Nhật ký** để đối chiếu hoạt động, giải trình và quyết định theo giờ máy chủ. Cột tiến độ đếm câu có đáp án đã lưu. Cờ **Chưa nhận tín hiệu** xuất hiện sau 45 giây kể từ liên lạc cuối. Khi máy giáo viên mất mạng, bảng giữ số liệu và giờ cập nhật cuối.

Trong **Diễn biến gần đây**, dùng bộ lọc loại sự kiện để tìm hoạt động cần xem. Bấm tên sinh viên để mở đúng lượt thi hoặc chọn **Xem thêm hoạt động** để xem tiếp trong 50 sự kiện gần nhất.

| Nút | Điều kiện | Kết quả quan sát được |
| --- | --- | --- |
| Nhắc nhở | Lượt đang làm | Sinh viên đọc thông báo riêng và bấm **Đã đọc**. Giám thị thấy giờ xác nhận trong nhật ký. Đồng hồ tiếp tục chạy. |
| Cho tiếp tục | Có cờ **Cần xem xét** | Xóa cờ, gửi lý do đến phòng thi và giữ bộ đếm, lịch sử. |
| Cộng giờ | Lượt còn đủ điều kiện | Chọn 1–60 phút. Máy chủ cập nhật hạn, phòng thi nhận thời gian mới và thông báo cộng giờ. |
| Duyệt hoặc từ chối chuyển máy | Có yêu cầu đang chờ | Khi duyệt, quyền ghi chuyển sang máy mới. Khi từ chối, máy cũ tiếp tục ghi. |
| Thu bài | Lượt đang làm | Dừng nhận đáp án, chấm phần đã lưu và ghi **Giáo viên thu bài**. |
| Đình chỉ | Lượt đang làm | Dừng nhận đáp án, chấm phần đã lưu và ghi **Đình chỉ do vi phạm**. |
| Cho thi lại | Chọn lượt trong bảng điểm | Hủy hiệu lực điểm của lượt đó, giữ lịch sử và kiểm tra điều kiện vào lượt mới. |

Trong tab **Giám sát trực tiếp**, mở menu **⋮** của sinh viên đang làm bài và chọn **Thu bài** hoặc **Đình chỉ**. Kiểm tra tên, mã lượt và nhập lý do hiển thị cho sinh viên trước khi xác nhận. Máy chủ kiểm tra lại trạng thái trong giao dịch. Nếu sinh viên đã tự nộp, hệ thống báo lượt đã kết thúc và giữ nguyên biên nhận tự nộp.

Trong **Bảng điểm & Nhật ký vi phạm**, phần **Chi tiết lượt thi** cho phép tìm theo tên, MSSV hoặc email và lọc theo trạng thái. Danh sách mặc định xếp theo giờ nộp hoặc hủy mới nhất. Bấm **Nộp / hủy** trên desktop hoặc nút sắp xếp trên điện thoại để đổi thứ tự. Mỗi thẻ trên điện thoại gom điểm, số câu đúng, vi phạm và giờ nộp hoặc hủy vào một khung. Giáo viên dùng **Xem bài làm** để đối chiếu kết quả và **Cho thi lại** khi cần hủy hiệu lực của lượt cũ.

Trong **Xem bài làm**, phần đầu hiển thị tên sinh viên, điểm, trạng thái, số câu đúng và số cảnh báo. **Nhật ký lượt thi** hiển thị từng quyết định của giám thị và nhóm hoạt động trình duyệt theo loại. Chọn **Xem … lần ghi nhận** để mở từng bản ghi, đối chiếu giờ máy chủ, giờ thiết bị và xác định bản ghi nào tính cảnh báo. Chi tiết câu hỏi và đáp án nằm bên dưới.

Bảng giám sát lấy dữ liệu mỗi 3 giây. Mục tiêu 5 giây tính từ lúc máy chủ nhận sự kiện tới khi bảng giám sát quan sát được. Sinh viên nhận thông báo trong heartbeat khoảng 12,5–17,5 giây, hoặc khi quay lại tab và khi có mạng. Máy giáo viên thấy **Chưa xác nhận đọc** cho đến khi máy chủ nhận xác nhận của sinh viên. Trạng thái đọc được giữ khi tải lại trang.

### 3.4. Những gì trình duyệt quan sát được

| Hành vi | Tác động lên lượt thi |
| --- | --- |
| Trang chuyển sang nền, thoát toàn màn hình | Che vùng đề. Mỗi lần rời đề tính một cảnh báo, kể cả khi trình duyệt cùng phát nhiều sự kiện. Một lần rời mới bắt đầu sau khi đã trở lại phòng thi đúng điều kiện. |
| Sao chép, cắt, dán trong vùng đề | Chặn thao tác và ghi cảnh báo. Ô giải trình cho phép nhập và dán văn bản. Hệ thống không đọc hoặc lưu dữ liệu trong clipboard. |
| Mất tiêu điểm | Che đề ngay. Nếu kéo dài quá 3 giây, ghi **Mất tiêu điểm** để tham khảo. |
| Vùng làm bài thu nhỏ | Khi chiều rộng xuống dưới 70% hoặc chiều cao dưới 65% so với vùng đã quan sát cùng hướng màn hình trong 4 giây, ghi một tín hiệu cho đợt đó. Có xử lý riêng khi nhập liệu, xoay máy và phóng to. Tín hiệu này không cộng cảnh báo. |
| Chụp ảnh hoặc in | Dấu mờ theo mã lượt được lặp trên câu hỏi và phương án. In và lưu PDF từ hộp thoại in sẽ ẩn phòng thi. Ảnh chụp bằng phím hệ điều hành hay camera ngoài có thể chứa nguyên nội dung đang thấy. |

Cửa sổ nổi có thể che một phần giao diện mà trang web vẫn hiện và giữ nguyên kích thước. Giám thị chỉ thấy các tín hiệu trình duyệt đã gửi. Không có luồng quay màn hình hoặc camera. Khi cần xử lý, đối chiếu nhật ký và giải trình trước khi ghi lý do. [Page Visibility](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) · [Vùng hiển thị trình duyệt](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/CSSOM_view/Viewport_concepts)

## 4. Hợp đồng API bổ sung

Tất cả đường dẫn dưới đây có tiền tố `/api`, dùng Sanctum Bearer token và kiểm tra chủ tài nguyên ở server.

| API | Request chính | Response/hành vi |
| --- | --- | --- |
| `GET student/exams/{id}/rules` | Mã đề đã phát hành, sinh viên có quyền vào | Tiêu đề, chính sách và ngưỡng. Mở đường dẫn trực tiếp chỉ tạo lượt sau khi xác nhận quy chế |
| `POST student/exams/{id}/start` | `access_password?`, `write_session_id` UUID với đề mới | Toàn đề; thêm policy, single_writer, revision, last_saved_at |
| `POST student/attempts/{id}/heartbeat` | `write_session_id`, `answers_revision?` số nguyên ≥0 | Trạng thái, hạn, tối đa 10 `notices` công khai chưa xác nhận và `answers` khi revision khác |
| `PUT student/attempts/{id}/sync-answers` | `write_session_id`, `answers` tối đa 500 câu, mỗi câu có base_version | `versions`, `conflicts`, `saved_at`, `server_time`, `answers_revision`, remaining_seconds |
| `POST student/attempts/{id}/submit` | `write_session_id`, `answers?` tối đa 500 | `accepted_final_answers=true` khi chính lần gọi này đã nhận đáp án cuối. Lượt đã kết thúc trả kết quả và cờ false |
| `POST student/attempts/{id}/cheat-log` | `write_session_id`, `event_id`, `client_detected_at?`, `violation_type`, `details?` | Count, needs_review/force_submitted; gửi lặp trả duplicate |
| `POST student/attempts/{id}/notices/{eventId}/read` | `write_session_id` | Xác nhận một thông báo của chính lượt, trả `read_at` cố định cả khi gửi lại |
| `GET student/attempts/{id}/result` | Mã lượt thuộc sinh viên | `intervention` chứa `action/reason/handled_at` hoặc null. `violation_events` chứa loại, giờ nhận và cờ `counted` |
| `POST student/attempts/{id}/request-transfer` | `write_session_id` của máy đích | Ghi yêu cầu; 6 yêu cầu/phút theo tài khoản |
| `POST student/attempts/{id}/explanation` | `details` tối đa 2.000 ký tự | Ghi giải trình; chỉ chủ lượt; 6 yêu cầu/phút |
| `GET teacher/exams/{id}/monitor?version=2` | — | Envelope attempts, events, completed_students_count, completed_attempts_count, server_time, exam_closed_at |
| `GET teacher/exams/{id}/monitor` | Không có version=2 | Giữ response mảng cũ, thêm trường tương thích |
| `GET teacher/exams/{id}/attempts` | `page`, `per_page`, `search`, `status`, `sort` | `ended_at_desc` hoặc `ended_at_asc` sắp theo giờ nộp hoặc hủy trước khi phân trang. Lượt đang làm nằm cuối. Khi bỏ qua `sort`, API dùng thứ tự điểm của báo cáo cũ. |
| `POST teacher/exams/{id}/attempts/{attemptId}/proctor-decision` | `action` nhận reminder, continue, collected, suspended, approve_transfer, reject_transfer. Giao diện gửi `request_id` UUID và `reason` tối đa 2.000 ký tự | Quyết định có nhật ký; chỉ lượt còn được làm |
| `POST teacher/exams/{id}/attempts/{attemptId}/force-submit` | `as_violated?`, `reason` bắt buộc với policy mới | Thu bài và ghi người/lý do; đề cũ nhận thiếu reason để tương thích |

Ví dụ heartbeat không đổi:

```json
{
  "attempt_id": 123,
  "status": "in_progress",
  "server_time": "2026-12-11T02:12:08.000000Z",
  "expires_at": "2026-12-11T02:30:00.000000Z",
  "remaining_seconds": 1072,
  "answers_revision": 7,
  "needs_review": false
}
```

Khi revision khác, response có thêm:

```json
{"answers":[{"question_id":42,"selected_option_id":168,"is_flagged":false,"sync_version":2}]}
```

403: không đúng vai trò/chủ tài nguyên; 409: xung đột phiên ghi hoặc phiên bản khi nộp; 422: dữ liệu không hợp lệ hoặc lượt đã kết thúc; 429: giới hạn yêu cầu/ngân sách. Client đọc `code=WRITE_SESSION_CONFLICT` để phân biệt đổi máy với xung đột đáp án. Không dùng response heartbeat để mở lời giải.

## 5. Schema, khóa và tương thích migration

Bốn migration ngày 11/12 theo thứ tự triển khai

- `2026_12_11_000001_upgrade_exam_reliability.php`: thêm cột và `proctor_events`; không đổi status/điểm/đáp án cũ.
- `2026_12_11_000002_create_ai_question_reviews.php`: `ai_question_reviews` và `ai_review_budgets`.

- `2026_12_11_000003_preserve_cancelled_exam_attempts.php` bổ sung `cancelled_at`.
- `2026_12_11_000004_add_proctor_receipts_and_activity_signals.php` mở rộng loại tín hiệu và lưu biên nhận thông báo.

| Bảng | Trường mới | Ý nghĩa |
| --- | --- | --- |
| exams | violation_policy VARCHAR(24) default auto_submit | Giữ chính sách cũ; các controller tạo mới gán proctor_review |
| exams | single_writer BOOLEAN default false | Kiểm tra phiên ghi cho đề mới |
| exams | closed_at TIMESTAMP nullable | Mốc khóa nhận đáp án do đóng thủ công |
| exam_attempts | answers_revision UNSIGNED BIGINT default 0 | Tín hiệu đồng bộ cấp lượt |
| exam_attempts | last_seen_at, needs_review_at TIMESTAMP nullable | Liên lạc cuối và cờ giám thị |
| exam_attempts | write_session_hash, pending_session_hash CHAR(64) nullable | Hash máy ghi và máy xin chuyển; hidden khi serialize |
| exam_attempts | index(status,expires_at) có sẵn | Tái sử dụng cho quét lượt đến hạn, không thêm index trùng |
| cheat_logs | violation_type VARCHAR(32), counted BOOLEAN | Các bản ghi lịch sử giữ cách tính ban đầu. Bản ghi mới được phân loại trên máy chủ |
| proctor_events | public_message, read_at, request_id | Nội dung công khai, giờ xác nhận đọc, mã yêu cầu duy nhất trong lượt |
| exam_attempts | cancelled_at | Lượt đã hủy được giữ để đối chiếu |
| cheat_logs | event_id UUID nullable; unique(attempt_id,event_id) | Idempotency; nullable cho log cũ |
| cheat_logs | client_detected_at TIMESTAMP nullable | Giờ thiết bị khai báo; detected_at là giờ server |
| proctor_events | id,attempt_id,actor_id,type,details,created_at | FK cascade theo lượt; actor xóa thì set null; index(attempt_id,id) |
| ai_question_reviews | user_id,question JSON,model,status,result JSON,accepted_fields JSON | Câu chọn, kết quả và số liệu chấp nhận; chỉ chủ yêu cầu xem |
| ai_question_reviews | reserved_microusd,actual_microusd,input_price,output_price,completed_at,timestamps | Ngân sách và thời gian; giá chụp tại lúc gửi |
| ai_review_budgets | day DATE PK,reserved_microusd | Dự trù tổng theo ngày múi giờ ứng dụng, khóa hàng khi cấp ngân sách |

Tổng có 31 bảng khai báo qua `Schema::create`, chưa tính bảng `migrations` của Laravel. So với bản trước thêm ba bảng. Down migration khôi phục index riêng cho FK cheat_logs trước khi bỏ unique index tổng hợp vì MySQL có thể đã thay index FK bằng index mới. Không chạy rollback schema trên dữ liệu thi cần lưu.

```mermaid
flowchart LR
  Exam[exams: policy và closed_at] --> Attempt[exam_attempts: phiên ghi và revision]
  Attempt --> Answer[attempt_answers: snapshot và sync_version]
  Attempt --> Cheat[cheat_logs: UUID và hai mốc giờ]
  Attempt --> Event[proctor_events: quyết định và giải trình]
  Teacher[users: teacher/admin] --> Review[ai_question_reviews: câu chọn]
  Budget[ai_review_budgets: dự trù ngày] --> Review
  Review --> Queue[database queue: ai-review]
```

## 6. AI 1 — trợ lý rà đề có kiểm soát

Nút **Nhờ AI góp ý** có ở thẻ câu import Word/PDF và trong ngăn sửa ngân hàng. Chỉ câu đang chọn được gửi. Allowlist gồm content, explanation, difficulty và options(label,content,is_correct). Server bỏ thẻ HTML, ảnh và script/style; không gửi tệp gốc, file ID, lớp, học sinh, tài khoản hoặc metadata nhập đề. Không phân tích ảnh; giáo viên phải đối chiếu câu có hình. Nội dung câu do người dùng đưa vào vẫn cần được giáo viên xem trước khi gửi.

`POST /teacher/ai-reviews` trả 202 và xếp queue `database/ai-review`. Worker dùng khóa `WithoutOverlapping` dùng chung, TTL 60 giây; cron chỉ khởi một worker theo lịch mỗi phút. HTTP connect timeout 5 giây, tổng timeout 25 giây, job timeout 35 giây. Không retry HTTP tự động; khi job đã claim trạng thái processing, lần giao lại không gọi nhà cung cấp lần hai. Lỗi provider hoặc JSON/Bloom không hợp lệ chuyển failed và không ghi nội dung nhạy cảm vào log. Processing quá 5 phút được đánh dấu failed khi đọc trạng thái. Queued kéo dài cần kiểm tra cron/worker.

Adapter dùng [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create), `store=false`, đầu ra JSON schema, tối đa 1.600 output tokens. Model phải được vận hành cấu hình có hỗ trợ schema và giới hạn output tương ứng. Không mặc định chọn model hoặc giá có thể đã thay đổi.

Các API AI: `GET /teacher/ai-reviews/config`, `POST /teacher/ai-reviews`, `GET /teacher/ai-reviews/{id}`, `POST /teacher/ai-reviews/{id}/feedback` với field được chấp nhận. POST tạo giới hạn 6/phút/tài khoản. Tính năng sẵn sàng chỉ khi enabled=true, có key/model, hai đơn giá dương và ngân sách ngày dương. 503 cho chưa bật, 429 cho hết ngân sách. Không có endpoint AI trong nhóm student.

Gợi ý chỉ được áp dụng từng trường vào bản nháp sau khi giáo viên bấm chấp nhận. Hiển thị bản gốc cạnh đề xuất. Nếu trường đã sửa sau khi gửi thì yêu cầu rà lại để tránh ghi đè. Không cho AI đổi cờ đáp án đúng. Với import, cập nhật cùng văn bản CodeMirror và kiểm tra không tăng/giảm số câu, số phương án hay làm sai đáp án; gợi ý phá cấu trúc được từ chối để giáo viên sửa thủ công. Vẫn phải bấm lưu/xác nhận đề.

Ngân sách dùng micro-USD, dự trù bảo thủ từ byte request cộng overhead và output tối đa, theo đơn giá USD/triệu token đã cấu hình. Khóa hàng ngân sách ngày trước khi tạo job. Không hoàn lại dự trù của lỗi/timeout để không chi lại cho request có thể đã bị tính phí. Actual cost tính từ token usage và đơn giá chụp; đây là số ước tính cấu hình, cần đối chiếu hóa đơn nhà cung cấp. Nếu khai giá sai, trần tiền nội bộ không phản ánh chi phí thực; đặt thêm giới hạn chi tiêu tại provider.

Yêu cầu/kết quả và ngân sách AI được dọn sau 30 ngày bằng scheduler. Bộ đếm accepted_fields phản ánh gợi ý đã đưa vào nháp, không đảm bảo giáo viên đã lưu. Đánh giá thử bằng thời gian rà đề thực tế, số gợi ý chấp nhận/tổng gợi ý và tổng actual_microusd/đề; thời gian hiển thị của job chỉ đo chờ và xử lý AI.

## 7. Triển khai cPanel và vận hành

Nếu tạo đề báo `Unknown column 'violation_policy'` hoặc `single_writer`, mã mới đã chạy trước khi database được nâng cấp. Từ `backend/`, kiểm tra môi trường/database đang kết nối và chạy `php artisan migrate:status`; trên local áp dụng migration còn thiếu bằng `php artisan migrate --no-interaction`. Trên hosting thực hiện bước sao lưu và `php artisan migrate --force` như quy trình dưới đây. Không dùng `migrate:fresh`, reset hay seeding để xử lý lỗi thiếu cột.

1. Sao lưu database, storage và cấu hình ra vị trí riêng. Thử khôi phục vào database thử, đối chiếu một đề/bài mẫu trước khi phát hành. Không đổi APP_KEY hay ghi đè `.env` hiện có.
2. Kiểm tra dung lượng trống thực, kích thước gói nén, kích thước giải nén và phần cần giữ cho rollback. Khoảng 230–250 MB theo kế hoạch đầu vào cần được tính lại; không giải nén khi chưa đủ chỗ. Dọn bản phát hành cũ theo chính sách lưu trữ, không xóa tài liệu thi để lấy chỗ tạm.
3. Phát hành API trước, chạy `php artisan migrate --force`, rồi tối ưu cache và phát hành frontend cùng phiên bản. Chọn thời gian không có ca thi mới. Client cũ tương thích với đề cũ; tạo đề mới chỉ sau khi frontend mới được đưa lên vì UUID phiên ghi là bắt buộc.
4. Trong backend kiểm tra `php artisan schedule:list`. cPanel cron mỗi phút chạy `cd /home/<user>/exam_app/backend && /path/to/php artisan schedule:run`. Dùng PHP CLI đúng phiên bản; giữ stderr của cron để phát hiện lỗi. `attempts:auto-submit` không cần worker queue thường trực.
5. Kiểm tra bản mới bằng tài khoản thử: start hai lần, lưu một câu, F5, cộng giờ, heartbeat nhận hạn mới, nộp hai lần, 403 với giáo viên khác, đóng đề rồi kiểm tra cron hoàn tất bài. Theo dõi trạng thái đang làm trên đề closed bằng truy vấn bên dưới.
6. Giữ `AI_REVIEW_ENABLED=false` cho đến khi ca tải đạt. Sau đó cấu hình riêng trong `.env` backend, chạy config cache lại, mở ca AI thử. Key chỉ ở server, tuyệt đối không dùng biến VITE_.

```dotenv
AI_REVIEW_ENABLED=false
AI_REVIEW_API_KEY=
AI_REVIEW_MODEL=
AI_REVIEW_INPUT_PRICE=0
AI_REVIEW_OUTPUT_PRICE=0
AI_REVIEW_DAILY_BUDGET_USD=0
```

Đơn giá hai trường PRICE là USD/triệu token, tra theo model đang chọn trước khi bật. Production dùng cache chung giữa PHP web và CLI (file trên cùng máy hoặc database); không dùng cache array cho khóa worker. Worker AI đã chỉ định kết nối database nên hoạt động ngay cả khi queue mặc định của ứng dụng là sync. Không khởi thêm nhiều worker AI; nếu cần chạy tay, dùng `php artisan queue:work database --queue=ai-review --stop-when-empty --timeout=35 --max-time=45` khi worker lịch không đang chạy.

Truy vấn chỉ đọc để kiểm tra công việc còn chờ:

```sql
SELECT e.id, e.exam_code, e.closed_at, COUNT(*) AS pending_attempts
FROM exams e JOIN exam_attempts a ON a.exam_id = e.id
WHERE e.status = 'closed' AND a.status = 'in_progress'
GROUP BY e.id, e.exam_code, e.closed_at;

SELECT status, COUNT(*) AS requests, SUM(actual_microusd)/1000000 AS estimated_usd
FROM ai_question_reviews GROUP BY status;
```

Nếu bài closed còn chờ qua hơn một nhịp cron, xem cron log, khóa scheduler và lỗi SQL. Có thể chạy `php artisan attempts:auto-submit` một lần để phục hồi; lệnh idempotent. Nếu AI lỗi, tắt flag rồi cache lại, tiếp tục rà thủ công; không ảnh hưởng lưu đề hay ca thi.

Rollback ứng dụng ưu tiên sửa tiến tới hoặc tạm dừng tạo ca mới. Không đưa frontend/backend cũ vào vận hành cùng kỳ thi mới đã bật proctor_review/single_writer vì mã cũ không hiểu chính sách này. Không rollback migration hay khôi phục DB lên dữ liệu thi mới phát sinh. Lập phương án phục hồi trên bản sao và đối chiếu trước khi thao tác dữ liệu thật.

## 8. Diễn tập 25 → 50 → 99 người

### 8.1. Dữ liệu và công cụ

Dùng một môi trường staging có cùng hạn mức hosting và database riêng có tên kết thúc `_loadtest`. Lệnh dưới chỉ cho chạy khi APP_ENV=staging, có `--confirm-staging` và đúng hậu tố database. Nó chỉ thêm dữ liệu giả với tiền tố ngẫu nhiên, không reset, không seed đè, không được chạy trên database ứng dụng.

```text
cd backend
php artisan migrate --force
php artisan exams:prepare-rehearsal --confirm-staging
```

Lệnh tạo 96 học sinh, 2 giáo viên, 1 admin, hai đề 50 câu và mật khẩu ngẫu nhiên. Manifest chứa credentials nằm trong `storage/app/private/rehearsal/*.json`, không có API tải file này. Giữ manifest ngoài Document Root và Git. Mỗi mốc tải tạo một bộ dữ liệu mới vì mỗi tài khoản chỉ có một lượt. Lệnh không tự xóa dữ liệu cũ; dùng database diễn tập riêng và quy trình lưu/dọn của người vận hành sau khi lưu kết quả.

Từ thư mục gốc repository trên máy phát tải có Node.js hỗ trợ native fetch:

```text
node scripts/loadtest/exam-rehearsal.mjs --config "<private-manifest.json>" --students 22 --seconds 600 --output "scripts/loadtest/25.local.json" --confirm-staging
node scripts/loadtest/exam-rehearsal.mjs --config "<fresh-private-manifest.json>" --students 47 --seconds 600 --output "scripts/loadtest/50.local.json" --confirm-staging
node scripts/loadtest/exam-rehearsal.mjs --config "<fresh-private-manifest.json>" --students 96 --seconds 600 --output "scripts/loadtest/99.local.json" --confirm-staging
```

Ba mốc tổng là 25/50/99 người, tương ứng 22/47/96 học sinh cộng 2 giáo viên và 1 admin. Script tạo tải từ cùng IP: đăng nhập trong khoảng một phút, gọi start lặp, lưu thay đổi mỗi 2–4 giây, heartbeat khoảng 15 giây, hai giáo viên poll mỗi 3 giây, admin đọc dashboard, một nhóm ngừng gửi rồi gửi lại nháp, cộng giờ một lượt và nộp gần đồng thời ở cuối. Trước nộp đối chiếu toàn bộ giá trị đã ACK bằng heartbeat; sau nộp gọi lặp, so biên nhận, dùng quyền giáo viên đối chiếu lựa chọn đã chấm và tính lại điểm từ snapshot trả trong chi tiết. Report không chứa mật khẩu hay token, ghi request count/lỗi/p50/p95/max, sai khác đáp án/điểm và độ trễ monitor API.

`preliminary_pass` chỉ là cổng sơ bộ HTTP. **Độ trễ script đo từ client nhận ACK tới API giám sát nhìn thấy revision, không phải từ server nhận tới pixel trên màn hình.** Không dùng con số này thay nghiệm thu 5 giây trên hai trình duyệt. Script không giả lập F5 offline, thời gian vẽ giao diện, bấm đóng đề đồng thời hay tài nguyên CloudLinux. Lỗi setup có thể làm script dừng trước khi có report; giữ stdout/stderr đã lược bỏ credentials.

### 8.2. Kiểm tra thủ công bắt buộc

| Bước | Thao tác | Bằng chứng cần giữ |
| --- | --- | --- |
| Nháp offline | Chọn đáp án, ngắt mạng, F5, nối lại và thử vào phòng | Đúng pending, đúng thứ tự câu/phương án, ACK và điểm sau nộp |
| Xung đột | Hai tab cùng máy sửa cùng câu từ cùng base_version | Có cảnh báo đối chiếu; không âm thầm ghi đè |
| Chuyển máy | Máy mới xin chuyển, giáo viên duyệt, máy cũ thử ghi | Nhật ký đủ actor/reason; máy cũ 409, máy mới tiếp tục từ bản server |
| Giám sát | Hai trình duyệt, bật Preserve log, chọn câu ở học sinh | saved_at/giờ server và lúc dòng giáo viên đổi; lặp đủ mẫu để tính p95 |
| Im lặng | Ngắt mạng học sinh >45 giây | Nhãn trên monitor; không tự kết tội |
| Máy giáo viên offline | Giữ monitor rồi ngắt mạng | Bảng cũ và giờ cập nhật cuối; kết nối lại tự tải |
| Thu/đóng/nộp cùng lúc | Trên dữ liệu giả, đồng thời gửi nộp, cron và close | Một kết quả/lượt, không nhận đáp án sau cutoff, đủ sự kiện |
| Gia hạn/review | Gia hạn một lượt qua hạn chung, kiểm tra after_closed | Không lộ chi tiết khi còn lượt được làm; đúng hạn từng lượt |
| Quyền giáo viên | Giáo viên khác gọi monitor/decision/detail | 403; admin truy cập theo quyền |
| Khôi phục | Restore DB+storage vào môi trường riêng | Đề, snapshot, phương án và điểm mẫu khớp |

Ghi CPU, RAM, Entry Processes, IOPS, 429/5xx và dung lượng trống ở đầu/giữa/cuối từng mốc, đặc biệt phút nộp. Không dùng `php artisan serve` đơn tiến trình trên Windows để chứng minh sức tải hosting. Chỉ lên mốc kế tiếp khi đã xử lý lỗi mốc trước.

### 8.3. Biên bản nghiệm thu trên hosting

Các số đo 25, 50 và 99 người trên Apache local được lưu trong [báo cáo diễn tập](bao_cao_nang_cap_2026_12_11.md#8-đo-tải-api-trên-máy-local). Bảng dưới dành cho staging cùng hạn mức hosting, gồm thời gian cập nhật thực tế trên màn hình giáo viên và các chỉ số cPanel.

| Mốc | Login | Save p95 | Submit p95 | Monitor màn hình p95 | Sai khác ACK | 429/5xx | CPU/RAM/EP/IOPS | Kết luận |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 22 học sinh + 3 nhân sự = 25 người | Chưa đo | Chưa đo | Chưa đo | Chưa đo | Chưa đo | Chưa đo | Chưa đo | Chưa nghiệm thu |
| 47 học sinh + 3 nhân sự = 50 người | Chưa đo | Chưa đo | Chưa đo | Chưa đo | Chưa đo | Chưa đo | Chưa đo | Chưa nghiệm thu |
| 96 học sinh + 3 nhân sự | Chưa đo | Chưa đo | Chưa đo | Chưa đo | Chưa đo | Chưa đo | Chưa đo | Chưa nghiệm thu |

Nếu CPU chạm trần kéo dài đồng thời save/submit chậm, kiểm tra truy vấn rồi ưu tiên CPU. Nếu đạt độ trễ nhưng thiếu chỗ cho tài liệu và gói phát hành, tăng ổ đĩa. Nếu tài nguyên còn dư nhưng giám sát muộn, kiểm tra monitor API, network và thời gian render. Chỉ chốt quy mô ca thật dựa trên biên bản đã đo.

## 9. Kiểm thử mã nguồn

`Tests\TestCase` xác nhận cả cấu hình và `SELECT DATABASE()` là `doan2_exam_test` trước khi feature tests chạy migration. Không dùng database ứng dụng cho PHPUnit.

Các lớp mới: `ExamReliabilityTest` (heartbeat, xung đột, nộp lặp, chuyển máy, giám thị, đóng nền, monitor, 96 login/IP), `AiQuestionReviewTest` (flag/RBAC, allowlist, queue, ngân sách, ownership, lỗi provider). `SystemRegressionTest` được cập nhật để kiểm tra đóng đề trước, cron chấm sau. Frontend bổ sung `examSession.test.js` và `questionReviewPatch.test.js` để kiểm tra ACK đang bay, cách ly nháp, UUID khôi phục và chấp nhận AI đồng bộ hai chiều.

```text
cd backend
composer test

cd ../frontend
npm run lint
npm run build
node --test tests/*.test.js

cd ..
node --check scripts/loadtest/exam-rehearsal.mjs
node --test scripts/loadtest/exam-rehearsal.test.mjs
```

Kết quả thực chạy của đợt nâng cấp được ghi tại [báo cáo kiểm chứng ngày 11/12](bao_cao_nang_cap_2026_12_11.md). Các test AI dùng Http fake và Queue fake; không gửi câu thật và không phát sinh chi phí AI. Kịch bản tải thật, trình duyệt thực và cấu hình API thật cần nghiệm thu riêng như mục 8.
