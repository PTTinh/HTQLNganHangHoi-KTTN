# Báo cáo triển khai và kiểm chứng nâng cấp ca thi — 11/12/2026

## 1. Kết quả bàn giao

Đã triển khai mã nguồn cho luồng thi dưới 100 người và cập nhật [tài liệu thiết kế hiện hành](tai_lieu_thiet_ke_he_thong_cap_nhat.md), [hướng dẫn cPanel](HUONG_DAN_DEPLOY_CPANEL_CICD.md), cùng [tài liệu nâng cấp chi tiết](nang_cap_thi_duoi_100_nguoi_2026_12_11.md).

| Nhóm | Thay đổi thực hiện |
| --- | --- |
| Đăng nhập | Limiter riêng 300/IP/phút; 10 lần sai/email chuẩn hóa/60 giây; Retry-After |
| Vào thi | Giữ khóa chống tạo trùng; thêm UUID thiết bị cho đề mới; giữ thứ tự câu/phương án |
| Trạng thái nhẹ | POST heartbeat, revision đáp án, không tải lại toàn đề định kỳ |
| Lưu | Chỉ đọc câu gửi lên; ACK theo giá trị đã gửi; giữ sửa đổi phát sinh khi request đang chạy |
| Nháp | Cách ly tài khoản/lượt; khôi phục và đối chiếu xung đột; giữ nháp chưa ACK khi hết giờ/thu bài |
| Chấm | Batch upsert trong giao dịch từng lượt; không tải phương án hiện hành khi đã có snapshot |
| Đóng đề | Ghi closed_at/status bằng giao dịch ngắn; cron xử lý nhóm 25 lượt đến hạn hoặc đề đã đóng |
| Giám sát | Poll 3 giây, một request; dừng tab ẩn; hiển thị im lặng quá 45 giây; lịch sử sự kiện |
| Giám thị | Đề mới chờ quyết định ở ngưỡng; tiếp tục/thu bài có người/lý do; giữ chính sách cũ |
| Chuyển máy | Yêu cầu đích, giám thị duyệt/từ chối, thu hồi quyền ghi của máy cũ |
| AI 1 | Rà câu chọn, cờ tắt mặc định, queue riêng và khóa một tác vụ, ngân sách ngày, chấp nhận từng sửa đổi |
| Công cụ tải | Fixture riêng staging *_loadtest; script 22/47/96 học sinh cùng 3 nhân sự, tương ứng tổng 25/50/99 người; đối chiếu ACK, biên nhận và điểm |

Không thay dependency, không commit mã nguồn, không sửa `.env` hay APP_KEY và không triển khai lên hosting trong phiên này. Sau khi phát hiện lỗi thiếu cột ở môi trường local, đã chạy hai migration mới trên `doan2_exam` và kiểm tra tạo đề trong giao dịch hoàn tác; không seed dữ liệu. Database dùng cho PHPUnit vẫn được kiểm tra là `doan2_exam_test` trước khi migration của kiểm thử chạy.

## 2. Kiểm chứng đã thực hiện

| Kiểm tra | Kết quả |
| --- | --- |
| Backend mới: ExamReliabilityTest + AiQuestionReviewTest | Đợt kiểm tra đầu: 12 passed, 216 assertions; bổ sung kiểm tra chặn tạo fixture trên database không phù hợp trong lượt chạy toàn bộ |
| Backend toàn bộ | 154 passed, 1.437 assertions, 0 failed; 465,39 giây, dùng COMPOSER_PROCESS_TIMEOUT=0 cho tiến trình chạy lại |
| Hồi quy cuối: ExamReliabilityTest + AttemptFlowTest | 13 passed, 236 assertions, 44,32 giây; gồm test bổ sung sự kiện đến sau hạn không đổi auto_submitted thành violated, cùng kiểm tra múi giờ sự kiện |
| Frontend `node --test tests/*.test.js` | 29 passed, 0 failed |
| Frontend lint | Qua, không lỗi/cảnh báo ở lần kiểm tra cuối trước tổng hợp |
| Frontend production build | Qua |
| `node --check scripts/loadtest/exam-rehearsal.mjs` | Qua |
| `node --test scripts/loadtest/exam-rehearsal.test.mjs` | 1 passed; kịch bản 30 giây trên mock HTTP local, có đối chiếu điểm/biên nhận/ACK; khoảng 46 giây tổng thời gian |
| `git diff --check` | Qua |
| `composer validate --no-check-publish` | Qua; không thay dependency/lockfile |
| Pint trên đúng các PHP file thay đổi | Qua ở lượt `--test` cuối |

Lần chạy toàn bộ đầu tiên phát hiện regression test của đề tạo từ import còn dùng hợp đồng cũ không có UUID/base_version. Test được cập nhật để kiểm tra snapshot trên hợp đồng mới. Composer cũng hết process timeout mặc định 300 giây trước khi chạy hết; lần chạy lại đặt `COMPOSER_PROCESS_TIMEOUT=0` cho tiến trình kiểm thử. Script `composer test` được bổ sung `Composer\Config::disableProcessTimeout` để các lần chạy sau không bị cắt ở 300 giây; không đổi timeout ứng dụng. Lỗi rollback index MySQL của migration mới đã được sửa trước các đợt test thành công: tạo lại index FK trước khi bỏ unique composite trên cheat_logs.

Nhóm frontend mới kiểm tra cách ly nháp, UUID khôi phục, ACK không xóa sửa đổi mới và áp dụng gợi ý AI vào cùng văn bản live editor mà không phá số câu/phương án/đáp án đúng. Các kiểm thử backend mới kiểm tra heartbeat không lộ đề/lời giải, phiên bản stale, nộp lặp, RBAC, UUID sự kiện, chuyển máy, close/cron, monitor 45 giây và đăng nhập 96 tài khoản cùng IP. Test AI dùng HTTP/queue fake; không gọi dịch vụ AI thật, không gửi đề thật và không phát sinh chi phí AI.

## 3. Giới hạn nghiệm thu còn lại

- Chưa có kết quả p95 trên hosting thật; chưa chứng nhận sức tải 99 người. Test đăng nhập 96 tài khoản chứng minh hành vi limiter, không thay phép thử tải đồng thời.
- Đã kiểm tra luồng giáo viên và sinh viên ở mục 7. Độ trễ vẽ giao diện trên thiết bị thật vẫn cần đo riêng. Chưa xác nhận trực quan đầy đủ trên thiết bị thật, 375px/ngang màn hình, dark mode và screen reader; cần thực hiện phần kiểm tra thủ công trong runbook.
- Chưa đo CPU/RAM/EP/IOPS/dung lượng hiện tại; chưa kiểm tra cron và khôi phục backup trên tài khoản hosting.
- Đã chạy migration trên database local `doan2_exam`; chưa triển khai/migrate trên hosting. Khi phát hành hosting vẫn cần sao lưu và triển khai theo thứ tự API → migration → frontend trước khi tạo đề mới.
- AI 1 mặc định tắt, cần ca tải đạt, key/model/đơn giá/ngân sách và worker thật trước thử có kiểm soát. AI 2/3 giữ ở giai đoạn sau theo kế hoạch.
- Hệ thống hiện có một giáo viên phụ trách mỗi đề. Kịch bản 99 người dùng hai đề, mỗi giáo viên 48 học sinh, một admin xem toàn hệ thống; chưa có phân quyền đồng giám thị cho hai giáo viên trên cùng một đề.

## 4. Hướng nghiệm thu tiếp theo

Dùng [mục 8 của runbook](nang_cap_thi_duoi_100_nguoi_2026_12_11.md#8-diễn-tập-25--50--99-người) trên staging cùng hạn mức hosting. Tạo bộ dữ liệu giả mới ở mỗi mốc, chạy 22 → 47 → 96 học sinh, kèm 2 giáo viên và 1 admin, tương ứng tổng 25 → 50 → 99 người. Điền biên bản p95, lỗi, đối chiếu đáp án/điểm và tài nguyên. Thử thủ công mất mạng + F5, xung đột, chuyển máy, cộng giờ và đóng/nộp đồng thời trước khi chốt quy mô ca thật.

## 5. Khắc phục lỗi thiếu cột trên local

Khi tạo đề, MySQL báo `SQLSTATE[42S22] Unknown column 'violation_policy'`. Kiểm tra xác nhận môi trường `local`, database kết nối thực tế là `doan2_exam` tại `127.0.0.1`; cả hai migration `2026_12_11_000001_upgrade_exam_reliability` và `2026_12_11_000002_create_ai_question_reviews` còn Pending.

Đã chạy `php artisan migrate --no-interaction` từ `backend/`. Hai migration hoàn thành ở batch 8. Kiểm tra sau đó xác nhận đủ cột mới và ba bảng mới. Gọi `ExamController::store` bằng request hợp lệ trong giao dịch ngoài rồi hoàn tác: trả HTTP 201, đề mới có `violation_policy=proctor_review`, `single_writer=true`.

Số bản ghi trước/sau vẫn là 7 đề, 8 lượt thi, 89 đáp án và 37 người dùng. Cả 7 đề cũ giữ `violation_policy=auto_submit`, `single_writer=false`. Không giữ lại đề dùng để kiểm tra. Bước này xác nhận schema và luồng tạo đề trên local; không thay thế nghiệm thu hosting hay kiểm tra giao diện thực.

## 6. Khôi phục lịch sử, cảnh báo Esc và bản nháp

- Phòng thi theo dõi lần rời đề. Các sự kiện toàn màn hình chuẩn và sự kiện có tiền tố của trình duyệt cho cùng một lần thoát chỉ cộng một cảnh báo. Giữ Esc khi hộp cảnh báo đang mở vẫn giữ nguyên bộ đếm.
- Lượt bị hủy được giữ bằng `cancelled_at`. Bảng điểm, thống kê hợp lệ và điều kiện thi lại loại lượt đó khỏi phép tính. Sinh viên vẫn mở được lịch sử đề vào bằng mã phòng, kể cả khi đã mất quyền vào lại lớp.
- API nộp bài xác nhận riêng việc nhận bộ đáp án cuối. Nhịp kiểm tra trạng thái, yêu cầu nộp lại và quyết định thu bài giữ các thay đổi chưa gửi trong nháp tại máy sinh viên. Đã thử ngắt riêng đường lưu đáp án, thu bài từ bảng điểm, hủy lượt rồi mở lại biên nhận. Trang kết quả vẫn báo đúng một câu chưa xác nhận và cho vào thi lại.

## 7. Giám sát và biên nhận can thiệp

- Giáo viên phụ trách đề và quản trị viên có thể nhắc nhở, cộng giờ, duyệt đổi máy, cho tiếp tục, thu bài hoặc đình chỉ. Nhật ký của từng lượt ghép hoạt động trình duyệt, giải trình và quyết định theo thời điểm máy chủ. Nhắc nhở có xác nhận đọc riêng. Thu bài và đình chỉ cùng giữ điểm đã làm, với nhãn và lý do khác nhau trên biên nhận.
- Lượt **#10 trên local** vẫn có trạng thái đã hủy, quyết định thu bài và 6 hoạt động. Dữ liệu cũ của lượt này không có lý do công khai. API giữ kín ghi chú nội bộ và đáp án.
- Đã chạy toàn bộ backend trên `doan2_exam_test`, 158 bài kiểm thử đạt với 1.510 xác nhận. Sau những chỉnh sửa cuối, đã chạy lại 14 ca liên quan với 288 xác nhận, gồm mở đường dẫn trực tiếp, thu hồi quyền lớp và giữ bản nháp khi máy chủ bỏ qua đáp án không hợp lệ. Toàn bộ 32 kiểm thử frontend đạt, lint và build thành công. Kiểm thử script diễn tập cũng đạt.
- Đã chạy hai phiên người dùng trên API và MySQL tách biệt. Chrome, Edge và WebKit mô phỏng khung điện thoại đều lưu được đáp án, có dấu mờ, ẩn đề khi in, xác nhận nhắc nhở và nhận quyết định. Chrome đã kiểm tra thoát toàn màn hình, tín hiệu trùng, sao chép và che khi mất tiêu điểm. Với cấu hình mô phỏng Pixel 7, thu nhỏ vùng làm bài liên tục trên 4 giây tạo một tín hiệu tham khảo. Bộ đếm cảnh báo vẫn bằng 0 và sinh viên vẫn xem được đề. Trong sáu cặp yêu cầu nộp và thu bài đồng thời, sinh viên nộp trước bốn lần và giáo viên thu trước hai lần. Cả sáu biên nhận khớp quyết định có hiệu lực.
- Chưa nghiệm thu trên điện thoại Android hoặc iPhone vật lý. Cần thử thêm bàn phím ảo, đa nhiệm và cửa sổ nổi theo từng thiết bị. Các bước thao tác và giới hạn chụp màn hình có trong [hướng dẫn giám sát](nang_cap_thi_duoi_100_nguoi_2026_12_11.md#33-thao-tác-trong-ca-thi).

## 8. Đo tải API trên máy local

Mỗi mốc dùng bộ dữ liệu mới trên MySQL riêng, hai đề 50 câu, hai giáo viên và một quản trị viên. Thời gian làm bài giả lập là 60 giây sau giai đoạn vào phòng. Apache local có 8 luồng, PHP dùng cấu hình đã cache và chi phí băm mật khẩu thử nghiệm là tham số `BCRYPT_ROUNDS=5`. Các số sau tính bằng mili giây, làm tròn đến số nguyên.

| Người đồng thời | Đăng nhập p95 | Lưu đáp án p95 | Nộp bài p95 | Quan sát qua API giám sát p95 | Yêu cầu lỗi | Sai lệch khi đối chiếu | Kết quả |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 25 | 285 | 400 | 318 | 2.838 | 0 | 0 | Đạt ngưỡng API |
| 50 | 243 | 436 | 1.309 | 2.886 | 0 | 0 | Đạt ngưỡng API |
| 99, lần 1 | 308 | 1.458 | 4.522 | 2.979 | 0 | 0 | Vượt ngưỡng lưu và nộp |
| 99, lần 2 | 269 | 2.683 | 4.077 | 3.103 | 0 | 0 | Vượt ngưỡng lưu và nộp |

Script đo thời gian từ lúc sinh viên nhận xác nhận lưu đến khi API giám sát trả về phiên bản đó. Cả bốn lần đo ghi nhận đủ thay đổi, điểm và biên nhận khớp dữ liệu đối chiếu. Lần thứ hai ở mốc 99 dùng bộ tài khoản mới, chạy sau khi các bài kiểm thử hồi quy và trình duyệt trước đó đã kết thúc. Ngưỡng trong kế hoạch là lưu dưới 1.000 ms, nộp dưới 3.000 ms và quan sát dưới 5.000 ms ở p95. Cần đo riêng độ trễ hiển thị trong trình duyệt, tài nguyên và ca dài 600 giây trên staging cùng hạn mức hosting để quyết định quy mô thi thật.

Khi chạy thử bằng `artisan serve` trên Windows, các yêu cầu xếp hàng và hai mốc cao gặp timeout ngay khi vào phòng. Một cấu hình Apache thử nghiệm ban đầu cũng phát sinh HTTP 500 do sai driver database giữa các yêu cầu. Đã tách cấu hình MySQL của tiến trình diễn tập, chạy với bộ tài khoản mới và chỉ dùng các lượt đo sau khi cấu hình đã được cố định cho bảng trên. Script hiện vẫn ghi báo cáo và số người thực sự vào được phòng khi có lỗi đăng nhập hoặc bắt đầu lượt.
