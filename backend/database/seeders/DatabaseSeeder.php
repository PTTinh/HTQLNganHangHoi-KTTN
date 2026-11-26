<?php

namespace Database\Seeders;

use App\Enums\Difficulty;
use App\Enums\ExamType;
use App\Enums\ReviewMode;
use App\Enums\Role;
use App\Models\Classroom;
use App\Models\ClassroomMember;
use App\Models\Exam;
use App\Models\ExamClassroom;
use App\Models\ExamMatrix;
use App\Models\ExamQuestion;
use App\Models\Question;
use App\Models\QuestionCategory;
use App\Models\QuestionOption;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (User::where('email', 'admin@demo.vn')->exists()) {
            $this->command?->info('Dữ liệu mẫu đã tồn tại (admin@demo.vn), bỏ qua bước seed lặp lại.');

            return;
        }

        $password = Hash::make('password');

        // 1. Users
        $admin = User::create([
            'full_name' => 'Quản trị viên Hệ thống',
            'email' => 'admin@demo.vn',
            'password' => $password,
            'role' => Role::Admin,
            'status' => 'active',
        ]);

        $teacher1 = User::create([
            'full_name' => 'ThS. Nguyễn Văn Thầy',
            'email' => 'teacher@demo.vn',
            'password' => $password,
            'role' => Role::Teacher,
            'status' => 'active',
        ]);

        $teacher2 = User::create([
            'full_name' => 'TS. Lê Thị Cô',
            'email' => 'teacher2@demo.vn',
            'password' => $password,
            'role' => Role::Teacher,
            'status' => 'active',
        ]);

        $students = [];
        for ($i = 1; $i <= 30; $i++) {
            $code = 'SV'.str_pad($i, 4, '0', STR_PAD_LEFT);
            $students[] = User::create([
                'full_name' => "Sinh viên {$i}",
                'email' => "student{$i}@demo.vn",
                'password' => $password,
                'role' => Role::Student,
                'student_code' => $code,
                'status' => 'active',
            ]);
        }

        // 2. Subjects
        $sub1 = Subject::create([
            'code' => 'INT1332',
            'name' => 'Mạng máy tính',
            'description' => 'Kiến thức về mô hình OSI, TCP/IP, định tuyến và an ninh mạng',
        ]);

        $sub2 = Subject::create([
            'code' => 'MATH101',
            'name' => 'Toán cao cấp',
            'description' => 'Giải tích vi phân, tích phân và ma trận đại số tuyến tính',
        ]);

        $sub3 = Subject::create([
            'code' => 'WEB201',
            'name' => 'Lập trình Web hiện đại',
            'description' => 'Xây dựng ứng dụng web với ReactJS, RESTful API và Laravel',
        ]);

        // 3. Question Categories (hierarchical tree)
        // Môn Mạng máy tính
        $catNet1 = QuestionCategory::create([
            'subject_id' => $sub1->id,
            'parent_id' => null,
            'created_by' => $teacher1->id,
            'name' => 'Chương 1: Tổng quan mạng & Mô hình OSI',
        ]);
        $catNet1_1 = QuestionCategory::create([
            'subject_id' => $sub1->id,
            'parent_id' => $catNet1->id,
            'created_by' => $teacher1->id,
            'name' => 'Bài 1: Các tầng trong mô hình OSI',
        ]);
        $catNet1_2 = QuestionCategory::create([
            'subject_id' => $sub1->id,
            'parent_id' => $catNet1->id,
            'created_by' => $teacher1->id,
            'name' => 'Bài 2: Giao thức tầng Mạng và Giao vận',
        ]);

        $catNet2 = QuestionCategory::create([
            'subject_id' => $sub1->id,
            'parent_id' => null,
            'created_by' => $teacher1->id,
            'name' => 'Chương 2: Địa chỉ IP và Chia mạng con (Subnetting)',
        ]);
        $catNet2_1 = QuestionCategory::create([
            'subject_id' => $sub1->id,
            'parent_id' => $catNet2->id,
            'created_by' => $teacher1->id,
            'name' => 'Bài 1: Địa chỉ IPv4 và Default Gateway',
        ]);
        $catNet2_2 = QuestionCategory::create([
            'subject_id' => $sub1->id,
            'parent_id' => $catNet2->id,
            'created_by' => $teacher1->id,
            'name' => 'Bài 2: Tính toán Subnet Mask VLSM',
        ]);

        // Môn Toán
        $catMath1 = QuestionCategory::create([
            'subject_id' => $sub2->id,
            'parent_id' => null,
            'created_by' => $teacher1->id,
            'name' => 'Chương 1: Giới hạn và Đạo hàm',
        ]);

        // 4. Questions & Options (Bloom levels)
        $questionDefs = [
            // Net 1.1
            [
                'cat' => $catNet1_1->id,
                'diff' => Difficulty::Remember,
                'content' => 'Mô hình chuẩn OSI gồm bao nhiêu tầng (layers)?',
                'explain' => 'Mô hình OSI có 7 tầng: Vật lý, Liên kết dữ liệu, Mạng, Giao vận, Phiên, Trình diễn, Ứng dụng.',
                'options' => [
                    ['label' => 'A', 'content' => '4 tầng', 'is_correct' => false],
                    ['label' => 'B', 'content' => '5 tầng', 'is_correct' => false],
                    ['label' => 'C', 'content' => '7 tầng', 'is_correct' => true],
                    ['label' => 'D', 'content' => '8 tầng', 'is_correct' => false],
                ],
            ],
            [
                'cat' => $catNet1_1->id,
                'diff' => Difficulty::Remember,
                'content' => 'Tầng nào trong mô hình OSI chịu trách nhiệm truyền dữ liệu dạng tín hiệu điện/quang nhị phân (bits)?',
                'explain' => 'Tầng Vật lý (Physical Layer) xử lý truyền nhận bit qua môi trường truyền.',
                'options' => [
                    ['label' => 'A', 'content' => 'Tầng Vật lý (Physical)', 'is_correct' => true],
                    ['label' => 'B', 'content' => 'Tầng Mạng (Network)', 'is_correct' => false],
                    ['label' => 'C', 'content' => 'Tầng Giao vận (Transport)', 'is_correct' => false],
                    ['label' => 'D', 'content' => 'Tầng Liên kết dữ liệu (Data Link)', 'is_correct' => false],
                ],
            ],
            [
                'cat' => $catNet1_1->id,
                'diff' => Difficulty::Understand,
                'content' => 'Thiết bị Switch thông thường hoạt động chủ yếu ở tầng nào của mô hình OSI?',
                'explain' => 'Switch Layer 2 xử lý các khung tin (Frame) dựa trên địa chỉ MAC ở tầng Data Link.',
                'options' => [
                    ['label' => 'A', 'content' => 'Tầng Vật lý (Physical)', 'is_correct' => false],
                    ['label' => 'B', 'content' => 'Tầng Liên kết dữ liệu (Data Link)', 'is_correct' => true],
                    ['label' => 'C', 'content' => 'Tầng Mạng (Network)', 'is_correct' => false],
                    ['label' => 'D', 'content' => 'Tầng Giao vận (Transport)', 'is_correct' => false],
                ],
            ],
            [
                'cat' => $catNet1_1->id,
                'diff' => Difficulty::Understand,
                'content' => 'Đơn vị dữ liệu (PDU) tại tầng Giao vận (Transport Layer) trong giao thức TCP được gọi là gì?',
                'explain' => 'Ở TCP, PDU là Segment; ở UDP là Datagram.',
                'options' => [
                    ['label' => 'A', 'content' => 'Frame', 'is_correct' => false],
                    ['label' => 'B', 'content' => 'Packet', 'is_correct' => false],
                    ['label' => 'C', 'content' => 'Segment', 'is_correct' => true],
                    ['label' => 'D', 'content' => 'Bit', 'is_correct' => false],
                ],
            ],

            // Net 1.2
            [
                'cat' => $catNet1_2->id,
                'diff' => Difficulty::Remember,
                'content' => 'Giao thức nào dưới đây hoạt động không tin cậy (Connectionless) và không có cơ chế bắt tay 3 bước?',
                'explain' => 'UDP không bắt tay, truyền nhanh hơn nhưng không đảm bảo độ tin cậy.',
                'options' => [
                    ['label' => 'A', 'content' => 'TCP', 'is_correct' => false],
                    ['label' => 'B', 'content' => 'UDP', 'is_correct' => true],
                    ['label' => 'C', 'content' => 'HTTP', 'is_correct' => false],
                    ['label' => 'D', 'content' => 'FTP', 'is_correct' => false],
                ],
            ],
            [
                'cat' => $catNet1_2->id,
                'diff' => Difficulty::Understand,
                'content' => 'Cổng mặc định (Well-known port) của dịch vụ bảo mật HTTPS là bao nhiêu?',
                'explain' => 'HTTP là port 80, HTTPS là port 443.',
                'options' => [
                    ['label' => 'A', 'content' => '80', 'is_correct' => false],
                    ['label' => 'B', 'content' => '22', 'is_correct' => false],
                    ['label' => 'C', 'content' => '443', 'is_correct' => true],
                    ['label' => 'D', 'content' => '8080', 'is_correct' => false],
                ],
            ],
            [
                'cat' => $catNet1_2->id,
                'diff' => Difficulty::Apply,
                'content' => 'Trong quá trình bắt tay ba bước (3-Way Handshake) của TCP, bên gửi gửi gói SYN thì bên nhận phản hồi gói tin gì?',
                'explain' => 'Client gửi SYN, Server phản hồi SYN-ACK, Client xác nhận ACK.',
                'options' => [
                    ['label' => 'A', 'content' => 'Chỉ gói ACK', 'is_correct' => false],
                    ['label' => 'B', 'content' => 'Gói tin SYN + ACK', 'is_correct' => true],
                    ['label' => 'C', 'content' => 'Gói FIN', 'is_correct' => false],
                    ['label' => 'D', 'content' => 'Gói RST', 'is_correct' => false],
                ],
            ],
            [
                'cat' => $catNet1_2->id,
                'diff' => Difficulty::HighApply,
                'content' => 'Khi một máy tính trong mạng LAN gửi gói tin ra Internet qua Router NAT, trường nào trong Header của gói tin IP và TCP sẽ bị Router thay đổi?',
                'explain' => 'Router NAT thay thế IP nguồn nội bộ bằng IP Public của Router và ánh xạ lại Source Port trong bảng NAT table.',
                'options' => [
                    ['label' => 'A', 'content' => 'Chỉ Destination IP', 'is_correct' => false],
                    ['label' => 'B', 'content' => 'Source IP và Source Port (khi dùng NAPT/PAT)', 'is_correct' => true],
                    ['label' => 'C', 'content' => 'TTL và Sequence Number', 'is_correct' => false],
                    ['label' => 'D', 'content' => 'Không trường nào bị thay đổi', 'is_correct' => false],
                ],
            ],

            // Net 2.1
            [
                'cat' => $catNet2_1->id,
                'diff' => Difficulty::Remember,
                'content' => 'Dải địa chỉ IP nào sau đây là địa chỉ riêng (Private IP) theo chuẩn RFC 1918?',
                'explain' => '192.168.0.0/16, 172.16.0.0/12, 10.0.0.0/8 là các dải Private IP.',
                'options' => [
                    ['label' => 'A', 'content' => '8.8.8.8', 'is_correct' => false],
                    ['label' => 'B', 'content' => '192.168.1.100', 'is_correct' => true],
                    ['label' => 'C', 'content' => '1.1.1.1', 'is_correct' => false],
                    ['label' => 'D', 'content' => '203.162.0.1', 'is_correct' => false],
                ],
            ],
            [
                'cat' => $catNet2_1->id,
                'diff' => Difficulty::Understand,
                'content' => 'Địa chỉ loopback mặc định của máy tính trên chuẩn IPv4 là gì?',
                'explain' => '127.0.0.1 (dải 127.0.0.0/8) là địa chỉ loopback.',
                'options' => [
                    ['label' => 'A', 'content' => '127.0.0.1', 'is_correct' => true],
                    ['label' => 'B', 'content' => '0.0.0.0', 'is_correct' => false],
                    ['label' => 'C', 'content' => '255.255.255.255', 'is_correct' => false],
                    ['label' => 'D', 'content' => '192.168.0.1', 'is_correct' => false],
                ],
            ],
            [
                'cat' => $catNet2_1->id,
                'diff' => Difficulty::Apply,
                'content' => 'Cho địa chỉ IP `192.168.10.65/26`. Địa chỉ đường mạng (Network ID) của địa chỉ này là gì?',
                'explain' => 'Prefix /26 có bước nhảy subnet là 64 (256 - 192 = 64). Các dải mạng: .0, .64, .128, .192. Do 65 nằm trong khoảng 64..127 nên Network ID là 192.168.10.64.',
                'options' => [
                    ['label' => 'A', 'content' => '192.168.10.0', 'is_correct' => false],
                    ['label' => 'B', 'content' => '192.168.10.64', 'is_correct' => true],
                    ['label' => 'C', 'content' => '192.168.10.32', 'is_correct' => false],
                    ['label' => 'D', 'content' => '192.168.10.128', 'is_correct' => false],
                ],
            ],
            [
                'cat' => $catNet2_2->id,
                'diff' => Difficulty::Apply,
                'content' => 'Subnet mask `/28` tương đương với giá trị dạng thập phân nào dưới đây?',
                'explain' => '/28 = 24 bit 1 + 4 bit 1 = 255.255.255.240.',
                'options' => [
                    ['label' => 'A', 'content' => '255.255.255.192', 'is_correct' => false],
                    ['label' => 'B', 'content' => '255.255.255.224', 'is_correct' => false],
                    ['label' => 'C', 'content' => '255.255.255.240', 'is_correct' => true],
                    ['label' => 'D', 'content' => '255.255.255.248', 'is_correct' => false],
                ],
            ],
            [
                'cat' => $catNet2_2->id,
                'diff' => Difficulty::HighApply,
                'content' => 'Một doanh nghiệp được cấp dải mạng `172.16.0.0/16` và cần chia thành các mạng con, mỗi mạng con cần tối thiểu 500 địa chỉ IP khả dụng cho host. Prefix độ dài nhỏ nhất cần chọn là bao nhiêu?',
                'explain' => 'Cần 500 IP khả dụng -> $2^h - 2 \ge 500 \Rightarrow h = 9$ ($2^9 = 512$). Prefix subnet là $32 - 9 = 23$. Vậy cần chọn /23.',
                'options' => [
                    ['label' => 'A', 'content' => '/22', 'is_correct' => false],
                    ['label' => 'B', 'content' => '/23', 'is_correct' => true],
                    ['label' => 'C', 'content' => '/24', 'is_correct' => false],
                    ['label' => 'D', 'content' => '/25', 'is_correct' => false],
                ],
            ],
            [
                'cat' => $catNet2_2->id,
                'diff' => Difficulty::HighApply,
                'content' => 'Cho địa chỉ mạng `10.20.30.0/27`. Địa chỉ Broadcast của mạng này là gì?',
                'explain' => '/27 có bước nhảy 32. Dải từ 10.20.30.0 đến 10.20.30.31, broadcast là 10.20.30.31.',
                'options' => [
                    ['label' => 'A', 'content' => '10.20.30.31', 'is_correct' => true],
                    ['label' => 'B', 'content' => '10.20.30.30', 'is_correct' => false],
                    ['label' => 'C', 'content' => '10.20.30.63', 'is_correct' => false],
                    ['label' => 'D', 'content' => '10.20.30.255', 'is_correct' => false],
                ],
            ],

            // Math with KaTeX formulas
            [
                'cat' => $catMath1->id,
                'diff' => Difficulty::Remember,
                'content' => 'Tính giới hạn cơ bản sau: $\lim_{x \to 0} \frac{\sin x}{x}$ bằng bao nhiêu?',
                'explain' => 'Theo giới hạn lượng giác cơ bản: $\lim_{x \to 0} \frac{\sin x}{x} = 1$.',
                'options' => [
                    ['label' => 'A', 'content' => '$0$', 'is_correct' => false],
                    ['label' => 'B', 'content' => '$1$', 'is_correct' => true],
                    ['label' => 'C', 'content' => '$\infty$', 'is_correct' => false],
                    ['label' => 'D', 'content' => 'Không tồn tại', 'is_correct' => false],
                ],
            ],
            [
                'cat' => $catMath1->id,
                'diff' => Difficulty::Understand,
                'content' => 'Đạo hàm của hàm số $f(x) = \ln(x^2 + 1)$ là biểu thức nào?',
                'explain' => '$f\'(x) = \frac{(x^2+1)\'}{x^2+1} = \frac{2x}{x^2+1}$.',
                'options' => [
                    ['label' => 'A', 'content' => '$\frac{1}{x^2+1}$', 'is_correct' => false],
                    ['label' => 'B', 'content' => '$\frac{2x}{x^2+1}$', 'is_correct' => true],
                    ['label' => 'C', 'content' => '$\frac{x}{x^2+1}$', 'is_correct' => false],
                    ['label' => 'D', 'content' => '$2x \ln(x^2+1)$', 'is_correct' => false],
                ],
            ],
            [
                'cat' => $catMath1->id,
                'diff' => Difficulty::Apply,
                'content' => 'Tìm nghiệm của phương trình vi phân $y\' - 2xy = 0$ với điều kiện ban đầu $y(0) = 3$.',
                'explain' => '$\frac{dy}{y} = 2x dx \Rightarrow \ln|y| = x^2 + C \Rightarrow y = C e^{x^2}$. Với $y(0) = 3 \Rightarrow C = 3 \Rightarrow y = 3e^{x^2}$.',
                'options' => [
                    ['label' => 'A', 'content' => '$y = 3e^{x^2}$', 'is_correct' => true],
                    ['label' => 'B', 'content' => '$y = 3e^{2x}$', 'is_correct' => false],
                    ['label' => 'C', 'content' => '$y = e^{x^2} + 2$', 'is_correct' => false],
                    ['label' => 'D', 'content' => '$y = 3x^2 + 3$', 'is_correct' => false],
                ],
            ],
            [
                'cat' => $catMath1->id,
                'diff' => Difficulty::HighApply,
                'content' => 'Cho tích phân $I = \int_{0}^{1} x e^x dx$. Giá trị của $I$ bằng bao nhiêu?',
                'explain' => 'Đặt $u = x, dv = e^x dx \Rightarrow du = dx, v = e^x$. Ta có $I = [x e^x]_0^1 - \int_0^1 e^x dx = e - (e - 1) = 1$.',
                'options' => [
                    ['label' => 'A', 'content' => '$e - 1$', 'is_correct' => false],
                    ['label' => 'B', 'content' => '$1$', 'is_correct' => true],
                    ['label' => 'C', 'content' => '$e$', 'is_correct' => false],
                    ['label' => 'D', 'content' => '$2$', 'is_correct' => false],
                ],
            ],
        ];

        $createdQuestions = [];
        foreach ($questionDefs as $idx => $qData) {
            $q = Question::create([
                'category_id' => $qData['cat'],
                'created_by' => $teacher1->id,
                'import_id' => null,
                'content' => $qData['content'],
                'difficulty' => $qData['diff'],
                'explanation' => $qData['explain'],
                'is_active' => true,
            ]);

            foreach ($qData['options'] as $sortIdx => $opt) {
                QuestionOption::create([
                    'question_id' => $q->id,
                    'label' => $opt['label'],
                    'content' => $opt['content'],
                    'is_correct' => $opt['is_correct'],
                    'sort_order' => $sortIdx + 1,
                ]);
            }
            $createdQuestions[] = $q;
        }

        // 5. Classrooms
        $class1 = Classroom::create([
            'teacher_id' => $teacher1->id,
            'subject_id' => $sub1->id,
            'name' => 'Lớp Mạng Máy Tính - N01',
            'class_code' => 'MMT001',
            'academic_year' => '2026-2027',
            'is_active' => true,
        ]);

        $class2 = Classroom::create([
            'teacher_id' => $teacher1->id,
            'subject_id' => $sub3->id,
            'name' => 'Lớp Lập Trình Web - N02',
            'class_code' => 'WEB002',
            'academic_year' => '2026-2027',
            'is_active' => true,
        ]);

        // Add students to class1: 25 approved, 5 pending
        foreach ($students as $index => $st) {
            $status = ($index < 25) ? 'approved' : 'pending';
            ClassroomMember::create([
                'classroom_id' => $class1->id,
                'student_id' => $st->id,
                'status' => $status,
                'joined_at' => now()->subDays(30 - $index),
            ]);
        }

        // 6. Exam 1: Fixed Exam
        $fixedExam = Exam::create([
            'teacher_id' => $teacher1->id,
            'subject_id' => $sub1->id,
            'title' => 'Kiểm tra 15 phút: Mô hình OSI & Giao thức mạng (Đề cố định)',
            'description' => 'Đề thi trắc nghiệm cố định 8 câu hỏi kiểm tra kiến thức cơ bản về tầng OSI và giao thức.',
            'exam_code' => 'EXAMFIX01',
            'exam_type' => ExamType::Fixed,
            'duration_minutes' => 15,
            'start_time' => now()->subDays(1),
            'end_time' => now()->addDays(7),
            'max_attempts' => 2,
            'total_score_scale' => 10.0,
            'shuffle_questions' => true,
            'shuffle_options' => true,
            'review_mode' => ReviewMode::FullReview,
            'max_cheat_warnings' => 3,
            'access_password' => null,
            'status' => 'published',
        ]);

        ExamClassroom::create([
            'exam_id' => $fixedExam->id,
            'classroom_id' => $class1->id,
        ]);

        // Attach first 8 questions to Fixed Exam
        $scorePerQ = 10.0 / 8;
        for ($i = 0; $i < 8; $i++) {
            ExamQuestion::create([
                'exam_id' => $fixedExam->id,
                'question_id' => $createdQuestions[$i]->id,
                'score' => $scorePerQ,
                'order_index' => $i + 1,
            ]);
        }

        // 7. Exam 2: Matrix Exam
        $matrixExam = Exam::create([
            'teacher_id' => $teacher1->id,
            'subject_id' => $sub1->id,
            'title' => 'Thi giữa kỳ: Mạng máy tính & Chia mạng con (Đề sinh theo Ma trận)',
            'description' => 'Đề thi rút ngẫu nhiên theo ma trận năng lực Bloom: Nhận biết, Thông hiểu, Vận dụng, Vận dụng cao.',
            'exam_code' => 'EXAMMTX02',
            'exam_type' => ExamType::Matrix,
            'duration_minutes' => 45,
            'start_time' => now()->subHours(2),
            'end_time' => now()->addDays(14),
            'max_attempts' => 1,
            'total_score_scale' => 10.0,
            'shuffle_questions' => true,
            'shuffle_options' => true,
            'review_mode' => ReviewMode::AfterClosed,
            'max_cheat_warnings' => 3,
            'access_password' => null,
            'status' => 'published',
        ]);

        ExamClassroom::create([
            'exam_id' => $matrixExam->id,
            'classroom_id' => $class1->id,
        ]);

        // Matrix definitions
        ExamMatrix::create([
            'exam_id' => $matrixExam->id,
            'category_id' => $catNet1_1->id,
            'difficulty' => Difficulty::Remember,
            'question_count' => 2,
            'score_per_question' => 1.5,
        ]);

        ExamMatrix::create([
            'exam_id' => $matrixExam->id,
            'category_id' => $catNet1_1->id,
            'difficulty' => Difficulty::Understand,
            'question_count' => 2,
            'score_per_question' => 1.5,
        ]);

        ExamMatrix::create([
            'exam_id' => $matrixExam->id,
            'category_id' => $catNet2_1->id,
            'difficulty' => Difficulty::Apply,
            'question_count' => 1,
            'score_per_question' => 2.0,
        ]);

        ExamMatrix::create([
            'exam_id' => $matrixExam->id,
            'category_id' => $catNet2_2->id,
            'difficulty' => Difficulty::HighApply,
            'question_count' => 1,
            'score_per_question' => 2.0,
        ]);
    }
}
