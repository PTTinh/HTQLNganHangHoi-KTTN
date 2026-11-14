from pathlib import Path
import re
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION_START
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent
SRC = (ROOT / 'bao_cao_du_an_ra_soat_2026_11_06.md').read_text(encoding='utf-8')
DEST = ROOT / 'BAO_CAO_DO_AN_2_PHAM_TRONG_TINH.docx'
TITLE = 'HỆ THỐNG QUẢN LÝ NGÂN HÀNG CÂU HỎI VÀ TỔ CHỨC THI TRẮC NGHIỆM TRỰC TUYẾN'

def between(a, b):
    return SRC.split(a, 1)[1].split(b, 1)[0].strip()

def clean(s):
    s = re.sub(r'^\[Mã PlantUML\].*$', '', s, flags=re.M)
    s = re.sub(r'^\*\*Truy vết:\*\*.*$', '', s, flags=re.M)
    s = re.sub(r'^Nguồn migration:.*$', '', s, flags=re.M)
    s = re.sub(r'^ [^\n|].*\|\s*$', '', s, flags=re.M)
    s = re.sub(r'\s*\(R\d+[^)]*\)', '', s)
    s = re.sub(r', xem R\d+', '', s)
    s = re.sub(r'\bR\d+\b', 'vấn đề đã ghi nhận', s)
    s = s.replace('ở mục 7.', 'tại Chương 7.')
    for old, new in {
        'Use Case Name / Use Case ID':'Tên / Mã trường hợp sử dụng',
        'Use Case Description':'Mô tả', 'Actor (Primary / Secondary)':'Tác nhân (chính / hỗ trợ)',
        'Priority':'Mức ưu tiên', 'Trigger':'Sự kiện kích hoạt', 'Precondition(s)':'Tiền điều kiện',
        'Postcondition(s)':'Hậu điều kiện', 'Basic Flow':'Luồng chính',
        'Alternative Flow(s)':'Luồng thay thế', 'Exception Flow(s)':'Luồng ngoại lệ',
        'Success guarantee:':'Khi thành công:', 'Minimal guarantee:':'Bảo đảm tối thiểu:',
        'Primary:':'Chính:', 'Secondary:':'Hỗ trợ:'
    }.items(): s = s.replace(old,new)
    for n in range(20, 0, -1):
        replacement = f'5.{n-17}' if n >= 18 else f'4.{n}'
        s = s.replace(f'Hình {n:02d}.', f'Hình {replacement}.')
    return s

parts = []
def add(s): parts.append(s.strip())

add('''# CHƯƠNG 1\nGIỚI THIỆU ĐỀ TÀI
## 1.1 LÝ DO CHỌN ĐỀ TÀI
Việc tổ chức kiểm tra trắc nghiệm đòi hỏi giáo viên quản lý đồng thời nội dung câu hỏi, cấu trúc đề, đối tượng dự thi, thời gian làm bài và kết quả học tập. Khi câu hỏi và đáp án được lưu rời rạc trong nhiều tài liệu, quá trình tìm kiếm, tái sử dụng và cập nhật dễ thiếu nhất quán. Chấm điểm thủ công cũng làm tăng thời gian tổng hợp và khó cung cấp phản hồi kịp thời cho người học.
Đề tài “Hệ thống quản lý ngân hàng câu hỏi và tổ chức thi trắc nghiệm trực tuyến” được thực hiện nhằm kết nối các công việc trên trong một ứng dụng web. Hệ thống hướng đến ba nhóm người sử dụng: quản trị viên, giáo viên và học sinh/sinh viên. Trong báo cáo, thuật ngữ học sinh được dùng tương ứng với vai trò student trong mã nguồn.
## 1.2 MỤC TIÊU NGHIÊN CỨU
### 1.2.1 Mục tiêu tổng quát
Xây dựng ứng dụng hỗ trợ quy trình từ biên soạn và phân loại câu hỏi, tạo kỳ thi, tổ chức làm bài đến chấm điểm, phân tích kết quả và ôn tập. Dữ liệu thi được quản lý tập trung; quyền truy cập được kiểm tra tại máy chủ theo vai trò và tài nguyên.
### 1.2.2 Mục tiêu cụ thể
Quản lý tài khoản, môn học, lớp học và thành viên; xây dựng ngân hàng câu hỏi riêng và kho dùng chung có kiểm duyệt; hỗ trợ nhập câu hỏi từ DOCX/PDF và sửa bản nháp trước khi xác nhận.
Thiết lập đề cố định hoặc ma trận, lưu thứ tự câu và phương án theo từng lượt, đồng bộ đáp án, giới hạn thời gian làm bài và chấm điểm tự động. Cung cấp báo cáo kết quả, sổ điểm lớp, phản hồi câu hỏi và bộ đề tự luyện cá nhân.
## 1.3 ĐỐI TƯỢNG VÀ PHẠM VI NGHIÊN CỨU
Đối tượng nghiên cứu là quy trình quản lý câu hỏi trắc nghiệm một đáp án đúng và tổ chức thi trên ứng dụng web. Phạm vi kỹ thuật gồm giao diện React, API Laravel, dữ liệu MySQL và các dịch vụ xử lý tài liệu, sinh đề, chấm điểm, thống kê.
''')
add(between('### 1.2. Phạm vi thực tế', '### 1.3.'))
add('''## 1.4 Ý NGHĨA CỦA ĐỀ TÀI
Về học tập, đồ án vận dụng phân tích yêu cầu, mô hình hóa UML, thiết kế cơ sở dữ liệu quan hệ, phát triển API và giao diện theo vai trò. Những nghiệp vụ như giữ ổn định đề khi tải lại trang, xử lý thời hạn và kiểm tra phương án được chọn tạo điều kiện thực hành tính nhất quán dữ liệu.
Về ứng dụng, hệ thống tạo một đầu mối quản lý nội dung và kết quả kiểm tra. Khả năng nhập tài liệu giúp giảm việc nhập lại câu hỏi; ma trận đề và báo cáo hỗ trợ giáo viên tổ chức đánh giá. Các lợi ích này là mục tiêu thiết kế, chưa được định lượng bằng khảo sát người dùng hoặc thử nghiệm triển khai quy mô lớn.
## 1.5 BỐ CỤC BÁO CÁO
Báo cáo gồm bảy chương: giới thiệu đề tài; cơ sở lý luận và phương pháp nghiên cứu; tổng quan hệ thống; phân tích và thiết kế hệ thống; phân tích và thiết kế cơ sở dữ liệu; đặc tả giao diện và kiểm thử; kết luận và hướng phát triển. Phụ lục trình bày từ điển dữ liệu, danh mục API và hướng dẫn vận hành.
''')
add('''# CHƯƠNG 2\nCƠ SỞ LÝ LUẬN VÀ PHƯƠNG PHÁP NGHIÊN CỨU
## 2.1 CƠ SỞ LÝ LUẬN
### 2.1.1 Ngân hàng câu hỏi và ma trận đề
Ngân hàng câu hỏi lưu nội dung, các phương án, đáp án đúng, lời giải và thông tin phân loại. Việc tách câu hỏi khỏi kỳ thi cho phép tái sử dụng nội dung trong nhiều đề. Ma trận đề mô tả số câu và điểm số cần lấy theo danh mục kiến thức và mức độ; hệ thống phải kiểm tra số lượng khả dụng và tránh lấy trùng cùng một câu trong một lượt.
Trong triển khai này, các mức remember, understand, apply và high_apply được dùng để phân loại câu hỏi. Tỷ lệ trả lời đúng là chỉ số thực nghiệm riêng, không đủ để khẳng định mức nhận thức của câu hỏi. Khi dùng dữ liệu thống kê để gợi ý phân loại, giáo viên vẫn cần thẩm định nội dung.
### 2.1.2 Kiến trúc ứng dụng web và phân quyền
Giao diện tiếp nhận thao tác và gửi yêu cầu tới giao diện lập trình ứng dụng (API). Máy chủ xác thực người dùng, kiểm tra quyền, xử lý nghiệp vụ và truy cập cơ sở dữ liệu. Trong dự án, giao diện là ứng dụng một trang (SPA); backend cung cấp API theo phong cách REST và phản hồi JSON.
Kiểm soát truy cập theo vai trò (RBAC) chia quyền theo admin, teacher và student. Kiểm tra vai trò cần kết hợp kiểm tra chủ sở hữu hoặc quan hệ lớp học với tài nguyên. Việc ẩn nút ở giao diện chỉ hỗ trợ thao tác, còn quyết định cho phép truy cập thuộc về máy chủ.
### 2.1.3 Mô hình hóa và dữ liệu quan hệ
Ngôn ngữ mô hình hóa thống nhất (UML) được sử dụng để mô tả các tác nhân, chức năng, tương tác, lớp và trạng thái. Sơ đồ quan hệ thực thể (ERD) thể hiện bảng, khóa và liên kết dữ liệu. Báo cáo tái sử dụng bộ sơ đồ đã có trong hồ sơ dự án và đối chiếu với cấu trúc mã nguồn hiện tại (Phạm Trọng Tính, 2026b).
### 2.1.4 Nguyên tắc chấm điểm và bảo toàn bài làm
Mỗi lựa chọn phải thuộc đúng câu hỏi và tập phương án đã cấp cho lượt thi. Thời hạn được kiểm tra ở máy chủ, đáp án được lưu trước khi chấm và lượt đã kết thúc không được chấm lại tùy ý. Giao dịch và khóa bản ghi hỗ trợ tránh cập nhật chồng chéo trong các thao tác nộp bài.
## 2.2 CÔNG NGHỆ SỬ DỤNG
Các phiên bản dưới đây được ghi theo manifests của dự án, nhằm mô tả môi trường hiện thực hóa (Phạm Trọng Tính, 2026c).
''')
add(between('### 1.4. Nền tảng công nghệ', '## 2. Danh mục'))
add('''## 2.3 PHƯƠNG PHÁP NGHIÊN CỨU
Đề tài sử dụng phương pháp phân tích tài liệu và mã nguồn: đọc yêu cầu thiết kế, đối chiếu các route, controller, dịch vụ, migrations và giao diện; từ đó xây dựng đặc tả chức năng và mô hình dữ liệu. Những chức năng mới chỉ nêu trong tài liệu định hướng được phân biệt với chức năng đã hiện thực.
Phương pháp kiểm chứng dựa trên bộ kiểm thử tự động và hồ sơ rà soát của dự án. Các kết quả **90 kiểm thử và 670 assertions** ở Backend (`composer test`), cùng kiểm tra `npm run lint` (0 lỗi, 0 cảnh báo trên 46 tệp nguồn) và `npm run build` (3.606 modules) ở Frontend được ghi nhận từ kết quả chạy thực tế ngày 14/11/2026 (nâng cấp từ mốc 87 kiểm thử / 651 assertions ngày 09/11/2026). Các kịch bản cần bổ sung được nêu riêng tại Chương 6.
Về hình thức, báo cáo áp dụng quy cách của Trường Đại học Nam Cần Thơ (2016), kết hợp bố cục chuyên ngành trong báo cáo đồ án cơ sở 1 của Phạm Trọng Tính (2026a). Nội dung nghiệp vụ được viết lại cho hệ thống ngân hàng câu hỏi và thi trực tuyến.
''')
add('# CHƯƠNG 3\nGIỚI THIỆU TỔNG QUAN VỀ HỆ THỐNG')
s = between('## 2. Danh mục chức năng và phân quyền', '## 3. Đặc tả')
s = re.sub(r'### 2\.(\d+)\. ([^\n]+)', lambda m: f'## 3.{m[1]} {m[2].upper()}', s)
add(clean(s))
add('''## 3.6 QUY TRÌNH NGHIỆP VỤ TỔNG QUÁT
Quản trị viên cấp tài khoản và danh mục môn học. Giáo viên tổ chức lớp, xây dựng câu hỏi, nhập tài liệu hoặc chọn câu từ ngân hàng được phép sử dụng. Sau khi thiết lập thời gian, cách lấy câu và chính sách xem lại, giáo viên phát hành kỳ thi cho đối tượng phù hợp.
Học sinh tham gia lớp theo mã, được duyệt khi lớp yêu cầu, sau đó truy cập kỳ thi. Máy chủ tạo lượt thi hoặc khôi phục lượt đang làm, trả câu hỏi theo thứ tự đã lưu. Trong quá trình làm bài, giao diện gửi đáp án để lưu; khi nộp hoặc hết hạn, hệ thống chấm điểm theo dữ liệu hợp lệ.
Giáo viên theo dõi kết quả và sổ điểm, xem phản hồi để điều chỉnh nội dung. Học sinh xem kết quả theo chính sách của kỳ thi, ôn tập câu sai hoặc tự luyện bằng bộ đề riêng. Quy trình tự luyện phục vụ tự học và được tách khỏi sổ điểm kỳ thi chính thức.
''')
add('''# CHƯƠNG 4\nPHÂN TÍCH VÀ THIẾT KẾ HỆ THỐNG
## 4.1 KIẾN TRÚC VÀ CÁC DỊCH VỤ NGHIỆP VỤ
''')
s = between('## 6. Kiến trúc và xử lý nghiệp vụ', '## 7. Kết quả')
s = re.sub(r'### 6\.(\d+)\. ', r'### 4.1.\1 ', s)
add(clean(s))
add('''## 4.2 ĐẶC TẢ CÁC TRƯỜNG HỢP SỬ DỤNG
Mỗi đặc tả ghi rõ tác nhân, điều kiện thực hiện, luồng chính, luồng thay thế và ngoại lệ. Các mã UC01–UC26 được sử dụng thống nhất với bảng chức năng tại Chương 3. Hậu điều kiện phân biệt kết quả khi thành công và bảo đảm tối thiểu khi thao tác thất bại.
''')
s = between('### UC01.', '## 4. Mô hình')
s = '### UC01. ' + s
s = re.sub(r'### UC(\d+)\. ', lambda m: f'### 4.2.{int(m[1])} UC{m[1]} – ', s)
add(clean(s))
add('''## 4.3 CÁC SƠ ĐỒ PHÂN TÍCH VÀ THIẾT KẾ
Bộ sơ đồ gồm các góc nhìn chức năng, cấu trúc lớp, tương tác, hoạt động, trạng thái và triển khai. Các tên lớp, dịch vụ và trạng thái tương ứng với mã nguồn; các định danh trong sơ đồ đối tượng là dữ liệu minh họa (Phạm Trọng Tính, 2026b).
''')
s = between('#### Hình 01.', '### 4.4.')
s = '#### Hình 01. ' + s
s = re.sub(r'#### Hình (\d+)\. ', lambda m: f'### 4.3.{int(m[1])} ', s)
add(clean(s))
add('# CHƯƠNG 5\nPHÂN TÍCH VÀ THIẾT KẾ CƠ SỞ DỮ LIỆU')
s = between('## 5. Thiết kế cơ sở dữ liệu', '## 6. Kiến trúc')
s = re.sub(r'### 5\.(\d+)\. ([^\n]+)', lambda m: f'## 5.{m[1]} {m[2].upper()}', s)
s = re.sub(r'#### Hình (\d+)\. ', lambda m: f'### 5.4.{int(m[1])-17} ', s)
add(clean(s))
add('''## 5.5 TỔ CHỨC VÀ TÍNH NHẤT QUÁN DỮ LIỆU
Các bảng nối tách quan hệ nhiều–nhiều giữa lớp và học sinh, đề và lớp, đề cố định và câu hỏi. Phương án được tách thành question_options; lượt thi và câu trả lời được tách thành exam_attempts và attempt_answers. Cách tổ chức này giảm việc lặp lại thông tin tài khoản, môn học và nội dung câu hỏi trong dữ liệu bài làm.
Một số cột JSON giữ cấu trúc có thứ tự, chẳng hạn thứ tự các phương án, cấu hình bản nháp và bộ câu hỏi tự luyện. Đây là lựa chọn phục vụ nghiệp vụ; không xem toàn bộ các cấu trúc JSON như dữ liệu đã chuẩn hóa hoàn toàn. Hệ thống chưa lưu bản chụp nội dung câu hỏi theo từng lượt nên việc chỉnh sửa câu đã dùng vẫn cần chính sách quản lý phiên bản.
Từ điển dữ liệu đầy đủ của 18 bảng nghiệp vụ và 8 bảng hạ tầng được trình bày trong Phụ lục A. Mô tả được tổng hợp từ migrations và models, không chứa dữ liệu cá nhân hay giá trị cấu hình bí mật.
''')
add('''# CHƯƠNG 6\nĐẶC TẢ GIAO DIỆN VÀ KIỂM THỬ
## 6.1 TỔ CHỨC GIAO DIỆN
Ứng dụng cung cấp các trang theo vai trò, sử dụng chung bố cục điều hướng và hồ sơ cá nhân. Phòng thi có bố cục riêng để tập trung vào câu hỏi, thời gian và trạng thái bài làm. Danh mục sau được đối chiếu từ frontend/src/router.jsx; nội dung chương này là đặc tả theo mã nguồn, không phải biên bản kiểm thử giao diện với máy chủ thật.
''')
add(between('### C.1. Trang giao diện', '### C.2.'))
add('''## 6.2 GIAO DIỆN DÙNG CHUNG VÀ QUẢN TRỊ
### 6.2.1 Đăng nhập và hồ sơ cá nhân
Trang đăng nhập tiếp nhận email và mật khẩu, hiển thị lỗi xác thực và chuyển đến trang tổng quan tương ứng với vai trò. Trang hồ sơ cho phép cập nhật họ tên, địa chỉ ảnh đại diện và đổi mật khẩu khi cung cấp đúng mật khẩu hiện tại. Hệ thống hiện không có màn hình tự đăng ký hoặc khôi phục mật khẩu qua email.
### 6.2.2 Quản lý người dùng và môn học
Quản trị viên tìm kiếm, lọc và phân trang danh sách tài khoản; mở biểu mẫu thêm hoặc sửa, khóa/mở khóa và đặt lại mật khẩu. Luồng nhập tài khoản sử dụng tệp bảng tính. Trang môn học quản lý danh mục chung; việc xóa phải tuân thủ ràng buộc dữ liệu liên quan.
### 6.2.3 Quản trị hệ thống
Trang quản trị tập hợp chức năng kiểm duyệt câu hỏi, điều phối giáo viên phụ trách lớp, xem nhật ký tổng hợp và cấu hình. Các thao tác cần phản hồi kết quả rõ ràng sau yêu cầu API. Chức năng đóng khẩn cấp kỳ thi hiện có API nhưng chưa có nút chuyên biệt tại trang này.
## 6.3 GIAO DIỆN GIÁO VIÊN
### 6.3.1 Lớp học và ngân hàng câu hỏi
Trang lớp học cung cấp thao tác tạo mã tham gia, quản lý thành viên, duyệt yêu cầu và xem sổ điểm. Trang ngân hàng câu hỏi hỗ trợ lọc theo nội dung, danh mục, mức độ, thẻ và phạm vi; người dùng mở biểu mẫu câu hỏi để chỉnh nội dung, phương án và lời giải, đồng thời theo dõi phản hồi.
### 6.3.2 Nhập tài liệu và tạo kỳ thi
Trang nhập tài liệu (`ImportPage.jsx`) tổ chức quá trình tải tệp `.docx`/`.pdf`, bóc tách câu hỏi (hỗ trợ công thức toán OMML sang LaTeX, bảng đáp án Word ngang/dọc, xử lý ảnh neo đầu dòng tiêu đề và tách đoạn dẫn ngữ cảnh dùng chung) và rà soát trên giao diện **Split-Screen đồng bộ hai chiều thời gian thực**: cột trái hiển thị danh sách thẻ câu hỏi tương tác (`ExamReviewCard.jsx`) kèm bảng nút số câu điều hướng nhanh, bộ lọc câu lỗi và cho phép click trực tiếp phương án A/B/C/D để đổi đáp án đúng; cột phải là trình soạn thảo văn bản cấu trúc trực tiếp trên nền CodeMirror 6 (`ExamTextEditor.jsx`) với tô màu cú pháp đề thi, tìm/thay thế, chèn nhanh mẫu công thức LaTeX, thêm câu mới và chuẩn hóa đánh lại số thứ tự `Câu 1..N` thông qua bộ đồng bộ `examTextParser.js`. Tài liệu `.docx`/`.pdf` gốc có thể mở đối chiếu bất cứ lúc nào qua ngăn kéo (`Drawer`). Bản nháp có thể lưu lại trước khi nhập chính thức, đồng thời giữ cảnh báo câu thiếu hoặc xung đột đáp án để giáo viên thẩm định.
Trang tạo/sửa kỳ thi cho phép chọn loại fixed hoặc matrix, cấu hình lịch, thời lượng, số lượt, đảo câu/phương án, chính sách xem lại và cách tổng hợp điểm. Với ma trận, kết quả kiểm tra số câu khả dụng giúp người dùng điều chỉnh yêu cầu trước khi phát hành.
### 6.3.3 Báo cáo kỳ thi
Trang báo cáo hiển thị lượt thi, tiến độ, vi phạm và các thống kê kết quả. Giáo viên có thể can thiệp theo quyền, xem chi tiết lượt thi và xuất Excel. Dữ liệu giám sát được tải lại khi người dùng làm mới hoặc thao tác; không mô tả giao diện này là hệ thống giám sát WebSocket theo thời gian thực.
## 6.4 GIAO DIỆN HỌC SINH
### 6.4.1 Tham gia lớp và tra cứu kỳ thi
Học sinh nhập mã lớp, theo dõi trạng thái thành viên và xem kỳ thi được công bố. Trang kỳ thi cung cấp thông tin lịch, thời lượng, lịch sử lượt và thao tác bắt đầu hoặc tiếp tục. Thông báo không đủ điều kiện phải phản ánh kết quả kiểm tra của API.
### 6.4.2 Phòng thi
Phòng thi hiển thị nội dung, các phương án, điều hướng câu, gắn cờ, thời gian còn lại và nút nộp bài. Lựa chọn được lưu cục bộ và đồng bộ lên máy chủ; thao tác tải lại trang phải giữ thứ tự đề và dữ liệu đã lưu. Khi kết nối gián đoạn, cần phân biệt dữ liệu đang chờ gửi với dữ liệu đã được máy chủ xác nhận.
### 6.4.3 Kết quả và tự luyện
Trang kết quả hiển thị điểm và chi tiết theo review_mode. Đáp án đúng, lời giải và chức năng phản hồi chỉ xuất hiện khi API cho phép dữ liệu tương ứng. Trang tự luyện cung cấp sổ tay câu sai và các bộ đề cá nhân nhập từ tài liệu, cùng số lượt và kết quả tự luyện đã lưu.
## 6.5 KIỂM THỬ VÀ ĐÁNH GIÁ
Kết quả dưới đây được cập nhật từ kết quả chạy kiểm thử thực tế ngày 14/11/2026 (nâng cấp từ hồ sơ ngày 09/11/2026) và đối chiếu toàn bộ luồng chấm điểm, ma trận, phân quyền, điều hướng giao diện cũng như bộ bóc tách tài liệu.
''')
add('### 6.5.1 Phạm vi bộ kiểm thử\n' + between('### 8.2. Bộ kiểm thử hiện có', '### 8.3.'))
add('### 6.5.2 Truy vết kịch bản và giới hạn kiểm chứng\n' + clean(between('### 8.3. Truy vết kiểm thử hồi quy và phần cần bổ sung', '### 8.4.')))
add('''### 6.5.3 Đánh giá kết quả
Hồ sơ dự án ghi nhận backend đạt **90 kiểm thử với 670 assertions**; kiểm tra `npm run lint` (0 lỗi, 0 cảnh báo trên 46 tệp nguồn) và `npm run build` (`3.606` modules) ở frontend hoàn tất, cùng kiểm tra giao diện trên 15 route ở 3 kích thước màn hình (`1366×768`, `1024×768`, `390×768`). Các lỗi liên quan xem đáp án trước khi nộp, phương án của câu khác, nộp quá hạn, bảo toàn ID phương án, xác nhận nhập lặp, cũng như bóc tách ảnh đầu tiêu đề câu hỏi và đoạn dẫn ngữ cảnh dùng chung đã có kiểm thử tự động bảo vệ.
Chưa có số liệu độ phủ dòng/nhánh hoặc kiểm thử tải đồng thời quy mô lớn. Vì vậy, kết quả hiện có chứng minh các kịch bản đã thực hiện trong phạm vi kiểm thử, chưa đủ để kết luận hệ thống đáp ứng mọi yêu cầu của một kỳ thi chính thức.
''')
add('''# CHƯƠNG 7\nKẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN
## 7.1 KẾT QUẢ ĐẠT ĐƯỢC
Đồ án hiện thực chuỗi nghiệp vụ từ quản lý tài khoản, môn học và lớp học đến xây dựng ngân hàng câu hỏi, nhập tài liệu, tạo đề cố định hoặc ma trận, tổ chức làm bài, chấm điểm và báo cáo. Cấu trúc dữ liệu tách kỳ thi, lượt thi và câu trả lời, đồng thời giữ thứ tự đề cho từng lượt. Hệ thống giao diện theo vai trò đã được chuẩn hóa theo Design System (`design-system/exam-system/`) kết hợp trình soạn thảo đề thi đồng bộ hai chiều thời gian thực (`ExamReviewCard` + CodeMirror 6 `ExamTextEditor`) giúp tập trung chức năng và nâng cao tốc độ biên tập đề.
Các dịch vụ tách xử lý nhập tài liệu, sinh đề, chấm điểm và thống kê giúp làm rõ trách nhiệm trong mã nguồn. Bộ kiểm thử hiện có (90 bài kiểm thử, 670 assertions) và hồ sơ rà soát tạo cơ sở kiểm tra khi sửa đổi các nghiệp vụ quan trọng. Báo cáo đã tổng hợp đặc tả chức năng, sơ đồ, cấu trúc dữ liệu và các giới hạn của triển khai.
## 7.2 ƯU ĐIỂM
Hệ thống hỗ trợ tái sử dụng câu hỏi và kiểm duyệt kho chung; nhập DOCX hỗ trợ chuyển đổi công thức toán OMML sang LaTeX, đọc bảng đáp án Word ngang/dọc, xử lý ảnh neo đầu tiêu đề câu hỏi, tách đoạn dẫn ngữ cảnh dùng chung và chỉnh sửa đồng bộ hai chiều trực tiếp trên trình duyệt; đề ma trận loại trùng câu; việc lưu bài và chấm điểm dựa trên trạng thái máy chủ. Báo cáo kết quả, sổ điểm và tự luyện tạo sự liên kết giữa tổ chức đánh giá và ôn tập.
## 7.3 HẠN CHẾ
Nội dung câu hỏi và đáp án chưa có bản chụp theo lượt thi. Luồng bắt đầu đồng thời, quyền giao đề cho lớp, tính hợp lệ của cây danh mục và cách bảo vệ tệp nguồn đề cần tiếp tục hoàn thiện theo hồ sơ rà soát. Các ghi nhận vi phạm trình duyệt chỉ là tín hiệu hỗ trợ, không đủ để kết luận gian lận.
PDF quét ảnh cần OCR bên ngoài; hệ thống chưa hỗ trợ tự luận/chấm tay, giám sát đẩy hoặc sinh đề bằng AI. Thống kê mẫu nhỏ và việc suy mức nhận thức từ tỷ lệ đúng cần được diễn giải thận trọng. Kết quả thử nghiệm hiện tại chưa bao gồm tải lớn và vận hành thực tế dài hạn.
## 7.4 HƯỚNG PHÁT TRIỂN VÀ KIẾN NGHỊ
Ưu tiên hoàn thiện ràng buộc quyền và tính nhất quán dữ liệu trước khi mở rộng tính năng. Cần bổ sung cơ chế lưu phiên bản câu hỏi, kiểm soát truy cập tệp nguồn, thống nhất xử lý hết hạn và bảo vệ việc tạo lượt thi trước các yêu cầu đồng thời.
Giai đoạn tiếp theo có thể bổ sung kiểm thử giao diện với máy chủ thật, kiểm thử mất mạng và tải đồng thời; tách mức nhận thức do giáo viên thẩm định khỏi chỉ số độ khó thực nghiệm; cải thiện nhật ký thao tác và hướng dẫn sử dụng. OCR, xuất báo cáo PDF và các dạng câu hỏi mới là các hướng nghiên cứu sau khi hoàn thiện nền tảng hiện có.
''')
add('''# TÀI LIỆU THAM KHẢO
Phạm Trọng Tính (2026a), Báo cáo đồ án cơ sở 1: Hệ thống quản lý khóa học tích hợp đặt phòng trực tuyến cho trung tâm đào tạo, Trường Đại học Nam Cần Thơ, tài liệu Word do sinh viên cung cấp.
Phạm Trọng Tính (2026b), Báo cáo đồ án 2: Hệ thống quản lý ngân hàng câu hỏi và tổ chức thi trắc nghiệm trực tuyến, hồ sơ rà soát ngày 06/11/2026, cập nhật 09/11/2026 và 14/11/2026; tệp bao_cao_du_an_ra_soat_2026_11_06.md và bộ tài liệu trong docs/bao_cao_ra_soat_2026_11_06.
Phạm Trọng Tính (2026c), Mã nguồn dự án DoAn2, bản làm việc được đối chiếu ngày 14/11/2026; các thư mục backend/app, backend/routes, backend/database, backend/tests, frontend/src và design-system/exam-system; manifests backend/composer.json, frontend/package.json.
Trường Đại học Nam Cần Thơ (2016), Quy định tạm thời về cách trình bày chuyên đề, tiểu luận, khóa luận tốt nghiệp, đồ án tốt nghiệp, ban hành kèm Quyết định số 309/QĐ-ĐHNCT ngày 08/12/2016, Cần Thơ, bản PDF do sinh viên cung cấp.
''')
add('# PHỤ LỤC A\nTỪ ĐIỂN DỮ LIỆU')
s = between('## Phụ lục A. Từ điển dữ liệu chi tiết', '## Phụ lục B.')
s = re.sub(r'### A\.(\d+)\. ', r'## A.\1 ', s)
add(clean(s))
add('# PHỤ LỤC B\nDANH MỤC API')
add(clean(between('## Phụ lục B. Danh mục API thực tế', '## Phụ lục C.')))
add('# PHỤ LỤC C\nHƯỚNG DẪN CÀI ĐẶT VÀ VẬN HÀNH')
add(between('### 8.4. Cài đặt và chạy phát triển', '## 9.'))
CONTENT = '\n\n'.join(parts) + '\n'
(OUT / 'noi_dung_bao_cao.md').write_text(CONTENT, encoding='utf-8')

doc = Document()
for name in ['Normal', 'Title', 'Subtitle', 'Heading 1', 'Heading 2', 'Heading 3', 'Caption']:
    st = doc.styles[name]
    st.font.name = 'Times New Roman'; st.font.size = Pt(13)
    st.font.color.rgb = RGBColor(0, 0, 0)
    st.paragraph_format.space_before = Pt(6); st.paragraph_format.space_after = Pt(0)
    st.paragraph_format.line_spacing = 1.2
normal = doc.styles['Normal'].paragraph_format
normal.first_line_indent = Cm(1); normal.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
for name in ['Heading 1', 'Heading 2', 'Heading 3']:
    st = doc.styles[name]; st.font.bold = True
    st.paragraph_format.first_line_indent = Cm(0)
    st.paragraph_format.keep_with_next = True
doc.styles['Heading 1'].font.size = Pt(14)
doc.styles['Heading 1'].paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
doc.styles['Heading 1'].paragraph_format.page_break_before = True
doc.styles['Heading 3'].paragraph_format.left_indent = Cm(1)
for name in ['FigureCaption', 'TableCaption']:
    st = doc.styles.add_style(name, 1); st.base_style = doc.styles['Caption']
    st.font.italic = False; st.paragraph_format.first_line_indent = Cm(0)
    st.paragraph_format.line_spacing = 1
    st.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER if name == 'FigureCaption' else WD_ALIGN_PARAGRAPH.LEFT
    st.paragraph_format.keep_with_next = name == 'TableCaption'

def layout(sec):
    sec.page_width = Cm(21); sec.page_height = Cm(29.7)
    sec.top_margin = sec.bottom_margin = Cm(2.5)
    sec.left_margin = Cm(3.5); sec.right_margin = Cm(2)
    sec.header_distance = sec.footer_distance = Cm(1)

def field(p, instr, value=''):
    r = p.add_run(); begin = OxmlElement('w:fldChar'); begin.set(qn('w:fldCharType'), 'begin'); r._r.append(begin)
    text = OxmlElement('w:instrText'); text.set(qn('xml:space'), 'preserve'); text.text = ' ' + instr + ' '; r._r.append(text)
    sep = OxmlElement('w:fldChar'); sep.set(qn('w:fldCharType'), 'separate'); r._r.append(sep)
    p.add_run(value)
    end = OxmlElement('w:fldChar'); end.set(qn('w:fldCharType'), 'end'); p.add_run()._r.append(end)

def numbering(sec, fmt):
    sec.footer.is_linked_to_previous = False
    p = sec.footer.paragraphs[0]; p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.first_line_indent = Cm(0); field(p, 'PAGE')
    n = OxmlElement('w:pgNumType'); n.set(qn('w:fmt'), fmt); n.set(qn('w:start'), '1'); sec._sectPr.append(n)

def center(text, size=13, bold=False, after=0):
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.first_line_indent = Cm(0); p.paragraph_format.space_after = Pt(after)
    r = p.add_run(text); r.bold = bold; r.font.size = Pt(size)
    return p

layout(doc.sections[0])
for secondary in [False, True]:
    if secondary: doc.add_page_break()
    center('TRƯỜNG ĐẠI HỌC NAM CẦN THƠ\nKHOA CÔNG NGHỆ THÔNG TIN', 14, True, 16)
    if not secondary:
        p = center(''); p.add_run().add_picture(str(OUT / 'word/media/image1.png'), width=Cm(2.5))
    center('PHẠM TRỌNG TÍNH\nMSSV: 236642\nLỚP: DH23TIN08', 14, True, 26)
    center(TITLE, 20, True, 28)
    center('BÁO CÁO ĐỒ ÁN CƠ SỞ 2\nNGÀNH CÔNG NGHỆ THÔNG TIN\nMã số ngành: 7480201', 14, True, 26)
    if secondary: center('GIẢNG VIÊN HƯỚNG DẪN\nTRƯƠNG THANH THẢO', 13, True, 30)
    center('Cần Thơ, tháng 11 năm 2026', 13)

sec = doc.add_section(WD_SECTION_START.NEW_PAGE); layout(sec); numbering(sec, 'lowerRoman')
center('LỜI CẢM TẠ', 14, True, 12)
for t in [
    'Em xin chân thành cảm ơn quý thầy, cô Khoa Công nghệ thông tin, Trường Đại học Nam Cần Thơ đã truyền đạt kiến thức và tạo điều kiện học tập để em thực hiện đồ án cơ sở 2.',
    'Em xin gửi lời cảm ơn đến giảng viên hướng dẫn Trương Thanh Thảo đã hướng dẫn em trong quá trình thực hiện đề tài “Hệ thống quản lý ngân hàng câu hỏi và tổ chức thi trắc nghiệm trực tuyến”.',
    'Em cảm ơn gia đình và bạn bè đã động viên, hỗ trợ trong quá trình học tập. Do kiến thức và kinh nghiệm còn hạn chế, đồ án khó tránh khỏi thiếu sót. Em mong nhận được ý kiến góp ý của quý thầy, cô để tiếp tục hoàn thiện sản phẩm và nâng cao kiến thức chuyên môn.'
]: doc.add_paragraph(t)
center('Cần Thơ, ngày … tháng … năm 2026\nSinh viên thực hiện\n\nPhạm Trọng Tính')
doc.add_page_break(); center('LỜI CAM ĐOAN', 14, True, 12)
doc.add_paragraph('Em xin cam đoan nội dung trình bày trong báo cáo phản ánh quá trình thực hiện và kết quả của đồ án. Các tài liệu tham khảo, nội dung kế thừa và kết quả kiểm chứng được dẫn nguồn, phân biệt với các đề xuất phát triển. Em chịu trách nhiệm về tính trung thực của thông tin trong báo cáo sau khi kiểm tra và xác nhận bản nộp chính thức.')
center('Cần Thơ, ngày … tháng … năm 2026\nSinh viên thực hiện\n(Ký, ghi rõ họ tên)\n\nPhạm Trọng Tính')
for role in ['GIẢNG VIÊN HƯỚNG DẪN', 'GIẢNG VIÊN PHẢN BIỆN']:
    doc.add_page_break(); center('NHẬN XÉT VÀ ĐÁNH GIÁ CỦA\n' + role, 14, True, 12)
    for _ in range(15): center('............................................................................................')
    center('Cần Thơ, ngày … tháng … năm 2026\n' + role + '\n(Ký, ghi rõ họ tên)')
    if role.endswith('HƯỚNG DẪN'): center('\nTrương Thanh Thảo')

for title, instruction in [
    ('MỤC LỤC', 'TOC \\o "1-3" \\h \\z'),
    ('DANH SÁCH BẢNG', 'TOC \\t "TableCaption,1" \\h \\z'),
    ('DANH SÁCH HÌNH', 'TOC \\t "FigureCaption,1" \\h \\z')
]:
    doc.add_page_break(); center(title, 14, True, 12)
    p = doc.add_paragraph(); p.paragraph_format.first_line_indent = Cm(0); field(p, instruction)
doc.add_page_break(); center('DANH MỤC TỪ VIẾT TẮT', 14, True, 12)
for abbr, meaning in [('API','Application Programming Interface – Giao diện lập trình ứng dụng'),('CSDL','Cơ sở dữ liệu'),('DOCX','Định dạng tài liệu Word theo Office Open XML'),('ERD','Entity Relationship Diagram – Sơ đồ quan hệ thực thể'),('FK','Foreign Key – Khóa ngoại'),('JSON','JavaScript Object Notation – Định dạng trao đổi dữ liệu'),('OMML','Office Math Markup Language – Ngôn ngữ đánh dấu công thức Office'),('PDF','Portable Document Format – Định dạng tài liệu di động'),('PK','Primary Key – Khóa chính'),('RBAC','Role-Based Access Control – Kiểm soát truy cập theo vai trò'),('REST','Representational State Transfer – Phong cách kiến trúc dịch vụ web'),('SPA','Single-Page Application – Ứng dụng một trang'),('UML','Unified Modeling Language – Ngôn ngữ mô hình hóa thống nhất')]:
    p = doc.add_paragraph(f'{abbr}: {meaning}'); p.paragraph_format.first_line_indent = Cm(0)
sec = doc.add_section(WD_SECTION_START.NEW_PAGE); layout(sec); numbering(sec, 'decimal')

def inline(p, s):
    s = re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', s)
    for i, part in enumerate(re.split(r'(\*\*[^*]+\*\*|`[^`]+`|<br>)', s)):
        if part == '<br>': p.add_run().add_break()
        elif part.startswith('**'): p.add_run(part[2:-2]).bold = True
        elif part.startswith('`'): p.add_run(part[1:-1])
        else: p.add_run(part)

chapter = '1'; table_no = 0; current_heading = ''; captions = []
def table(rows):
    global table_no
    table_no += 1
    title = re.sub(r'^\S+\s+', '', current_heading).replace('`','')
    if chapter == 'B': title = 'Danh mục các tuyến API'
    p = doc.add_paragraph(f'Bảng {chapter}.{table_no}. {title}', 'TableCaption')
    captions.append(p.text)
    cols = len(rows[0]); widths = {2:[4,11.5],3:[4.4,6.7,4.4],4:[2.1,4.5,4.4,4.5],5:[3.2,3.3,1.3,2.3,5.4]}.get(cols,[15.5/cols]*cols)
    if rows[0][0] == '#': widths = [.7,1.8,5.2,5,2.8]
    t = doc.add_table(rows=0, cols=cols); t.style = 'Table Grid'; t.autofit = False
    for col,w in zip(t.columns,widths): col.width=Cm(w)
    for idx,row in enumerate(rows):
        cells=t.add_row().cells
        for cell,text,w in zip(cells,row,widths):
            cell.width=Cm(w); p=cell.paragraphs[0]; inline(p,text)
            p.paragraph_format.first_line_indent=Cm(0); p.paragraph_format.alignment=WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.line_spacing=1; p.paragraph_format.space_before=Pt(3); p.paragraph_format.space_after=Pt(3)
            for run in p.runs: run.font.size=Pt(12); run.bold=idx==0 or run.bold
        if idx==0:
            repeat=OxmlElement('w:tblHeader'); t.rows[0]._tr.get_or_add_trPr().append(repeat)
        # Long use-case rows may flow across pages; compact rows remain together.
        if max(map(len,row)) < 350:
            no_split=OxmlElement('w:cantSplit'); t.rows[-1]._tr.get_or_add_trPr().append(no_split)

lines=CONTENT.splitlines(); i=0; code=False
while i < len(lines):
    line=lines[i].strip(); i+=1
    if not line: continue
    if line.startswith('```'): code=not code; continue
    if line.startswith('# '):
        title=line[2:]
        if title.startswith(('CHƯƠNG','PHỤ LỤC')) and i < len(lines): title+='\n'+lines[i]; i+=1
        m=re.match(r'(?:CHƯƠNG|PHỤ LỤC) (\w+)',title)
        if m: chapter=m[1]; table_no=0
        current_heading=title.replace('\n', ' – ')
        p=doc.add_paragraph(title, 'Heading 1')
        if chapter=='1': p.paragraph_format.page_break_before=False
        continue
    if line.startswith(('## ','### ')):
        level=3 if line.startswith('### ') else 2
        current_heading=line.lstrip('# ').replace('`','')
        # Appendix details do not expand the main contents list.
        if chapter in ['A','B','C']:
            p=doc.add_paragraph(current_heading); p.runs[0].bold=True; p.paragraph_format.keep_with_next=True
            p.paragraph_format.first_line_indent=Cm(0)
        else: doc.add_paragraph(current_heading, f'Heading {level}')
        continue
    if line.startswith('|'):
        rows=[]
        while True:
            cells=[s.strip() for s in line.strip('|').split('|')]
            if not all(re.fullmatch(r'[:\- ]+',x or '-') for x in cells): rows.append(cells)
            if i>=len(lines) or not lines[i].strip().startswith('|'): break
            line=lines[i].strip(); i+=1
        table(rows); continue
    im=re.match(r'!\[([^\]]+)\]\(([^)]+)\)',line)
    if im:
        path=ROOT/im[2]
        if path.exists():
            w,h=Image.open(path).size
            width=min(15.5,19*w/h)
            p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.first_line_indent=Cm(0)
            p.paragraph_format.keep_with_next=True
            p.add_run().add_picture(str(path),width=Cm(width))
        doc.add_paragraph(im[1], 'FigureCaption')
        p=center('Nguồn: Bộ sơ đồ dự án DoAn2 (Phạm Trọng Tính, 2026b).',11)
        p.runs[0].italic=True
        continue
    p=doc.add_paragraph(); inline(p,line)
    if code:
        p.paragraph_format.first_line_indent=Cm(0); p.paragraph_format.line_spacing=1
        for r in p.runs: r.font.size=Pt(12)
    if chapter in ['A','B','C']: p.paragraph_format.line_spacing=1

settings=doc.settings.element
upd=OxmlElement('w:updateFields'); upd.set(qn('w:val'),'true'); settings.append(upd)
doc.core_properties.title=TITLE
doc.core_properties.author='Phạm Trọng Tính'
doc.core_properties.subject='Báo cáo đồ án cơ sở 2 – GVHD: Trương Thanh Thảo'
doc.core_properties.keywords='Đồ án 2; Laravel; React; ngân hàng câu hỏi; thi trực tuyến'
doc.save(DEST)
print(f'Saved {DEST.name}: {len(doc.paragraphs)} paragraphs, {len(doc.tables)} tables, {len(doc.inline_shapes)} images')
