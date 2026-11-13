import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Steps,
  Form,
  Input,
  Select,
  InputNumber,
  Switch,
  Button,
  Card,
  Row,
  Col,
  Table,
  Space,
  Tag,
  Alert,
  message,
  Typography,
} from 'antd';
import {
  PlusOutlined,
  DeleteOutlined,
  ArrowLeftOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';

const { Title, Paragraph } = Typography;

export default function ExamCreateEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [currentStep, setCurrentStep] = useState(0);
  const [subjects, setSubjects] = useState([]);
  const [categories, setCategories] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasExistingPassword, setHasExistingPassword] = useState(false);
  const [attemptsCount, setAttemptsCount] = useState(0);
  const [savedExamId, setSavedExamId] = useState(null);
  const [initialDates] = useState(() => ({
    start_time: new Date().toISOString().slice(0, 16),
    end_time: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16),
  }));
  const structureLocked = isEdit && attemptsCount > 0;

  // Exam info form
  const [form] = Form.useForm();
  const examType = Form.useWatch('exam_type', form);

  // Fixed exam questions
  const [availableQuestions, setAvailableQuestions] = useState([]);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState([]);

  // Matrix exam rules
  const [matrixRows, setMatrixRows] = useState([
    { category_id: null, difficulty: 'remember', question_count: 5, score_per_question: 1.0 },
  ]);
  const [matrixCheckResult, setMatrixCheckResult] = useState(null);

  const fetchMeta = useCallback(async () => {
    try {
      const [subRes, catRes, classRes] = await Promise.all([
        api.get('/subjects', { params: { all: true } }),
        api.get('/teacher/categories'),
        api.get('/teacher/classrooms', { params: { all: true } }),
      ]);
      setSubjects(subRes.data);
      setCategories(catRes.data);
      setClassrooms(classRes.data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const flattenCategories = (items, prefix = '') =>
    items.flatMap((c) => [
      { label: `${prefix}${c.name}`, value: c.id },
      ...flattenCategories(c.children_recursive || c.children || [], `${prefix}-- `),
    ]);

  const loadExam = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/teacher/exams/${id}`);
      const ex = res.data;
      setAttemptsCount(ex.attempts_count || 0);
      form.setFieldsValue({
        title: ex.title,
        description: ex.description,
        subject_id: ex.subject_id,
        exam_type: ex.exam_type,
        duration_minutes: ex.duration_minutes,
        start_time: ex.start_time?.slice(0, 16),
        end_time: ex.end_time?.slice(0, 16),
        max_attempts: ex.max_attempts,
        grading_method: ex.grading_method || 'highest',
        total_score_scale: ex.total_score_scale,
        shuffle_questions: ex.shuffle_questions,
        shuffle_options: ex.shuffle_options,
        review_mode: ex.review_mode,
        max_cheat_warnings: ex.max_cheat_warnings,
        classroom_ids: (ex.classrooms || []).map((c) => c.id),
      });
      setHasExistingPassword(Boolean(ex.has_password));

      if (ex.exam_type === 'fixed' && ex.exam_questions) {
        setSelectedQuestionIds(ex.exam_questions.map((eq) => eq.question_id));
      }
      if (ex.exam_type === 'matrix' && ex.matrices) {
        setMatrixRows(
          ex.matrices.map((m) => ({
            category_id: m.category_id,
            difficulty: m.difficulty,
            question_count: m.question_count,
            score_per_question: m.score_per_question,
          }))
        );
      }
    } catch {
      message.error('Không thể tải thông tin kỳ thi.');
    } finally {
      setLoading(false);
    }
  }, [id, form]);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchMeta();
      if (isEdit) {
        loadExam();
      }
    }, 0);
    return () => clearTimeout(load);
  }, [isEdit, fetchMeta, loadExam]);

  const loadAvailableQuestions = async (subjectId) => {
    try {
      const res = await api.get('/teacher/questions', { params: { per_page: 100, subject_id: subjectId } });
      setAvailableQuestions(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleNextFromStep0 = async () => {
    try {
      await form.validateFields();
      if (structureLocked) {
        setCurrentStep(2);
        return;
      }
      const currentSubjectId = form.getFieldValue('subject_id');
      loadAvailableQuestions(currentSubjectId);
      setCurrentStep(1);
    } catch {
      // Form validation error
    }
  };

  // Matrix actions
  const handleAddMatrixRow = () => {
    setMatrixRows([
      ...matrixRows,
      { category_id: categories[0]?.id || null, difficulty: 'remember', question_count: 5, score_per_question: 1.0 },
    ]);
  };

  const handleRemoveMatrixRow = (index) => {
    setMatrixRows(matrixRows.filter((_, i) => i !== index));
  };

  const handleMatrixChange = (index, field, value) => {
    const updated = [...matrixRows];
    updated[index][field] = value;
    setMatrixRows(updated);
  };

  const handleCheckMatrix = async () => {
    try {
      const res = await api.post('/teacher/exams/matrix/check', { matrices: matrixRows });
      setMatrixCheckResult(res.data);
      if (res.data.is_valid) {
        message.success('Cấu hình ma trận hợp lệ! Kho câu hỏi đủ đáp ứng.');
      } else {
        message.warning('Có dòng ma trận không đủ câu hỏi trong ngân hàng.');
      }
    } catch (err) {
      message.error(err.response?.data?.message || 'Lỗi kiểm tra ma trận.');
    }
  };

  const handleFinish = async () => {
    const values = form.getFieldsValue();
    setLoading(true);

    try {
      let examId = id || savedExamId;

      if (!examId) {
        const createRes = await api.post('/teacher/exams', values);
        examId = createRes.data.exam.id;
        setSavedExamId(examId);
      } else {
        const payload = structureLocked ? {
          title: values.title,
          description: values.description,
          end_time: values.end_time,
          review_mode: values.review_mode,
          grading_method: values.grading_method,
        } : values;
        await api.put(`/teacher/exams/${examId}`, payload);
      }

      // Save questions or matrix
      if (structureLocked) {
        message.success('Đã cập nhật thông tin kỳ thi.');
        navigate('/teacher/exams');
        return;
      }
      if (values.exam_type === 'fixed') {
        const scorePerQ = values.total_score_scale / (selectedQuestionIds.length || 1);
        const questionsPayload = selectedQuestionIds.map((qId, idx) => ({
          question_id: qId,
          score: scorePerQ,
          order_index: idx + 1,
        }));
        await api.put(`/teacher/exams/${examId}/questions`, { questions: questionsPayload });
      } else {
        await api.put(`/teacher/exams/${examId}/matrix`, { matrices: matrixRows });
      }

      message.success(isEdit ? 'Cập nhật kỳ thi thành công!' : 'Tạo kỳ thi thành công!');
      navigate('/teacher/exams');
    } catch (err) {
      message.error(err.response?.data?.message || 'Có lỗi xảy ra.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/teacher/exams')} style={{ marginBottom: 16 }}>
        Quay lại danh sách đề thi
      </Button>

      <Title level={3}>{isEdit ? 'Chỉnh sửa Kỳ thi' : 'Tạo mới Kỳ thi'}</Title>
      {structureLocked && <Alert type="info" showIcon style={{ marginBottom: 16 }} message="Kỳ thi đã có thí sinh dự thi. Chỉ có thể sửa tiêu đề, mô tả, hạn kết thúc, cách tính điểm và chế độ xem kết quả." />}

      <Steps
        current={currentStep}
        items={[
          { title: 'Thông tin chung & Giám sát' },
          { title: 'Cấu hình Câu hỏi / Ma trận' },
          { title: 'Giao bài & Hoàn tất' },
        ]}
        style={{ marginBottom: 24 }}
      />

      {/* Step 0: General Configuration */}
      <div style={{ display: currentStep === 0 ? 'block' : 'none' }}>
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            exam_type: 'matrix',
            duration_minutes: 45,
            max_attempts: 1,
            grading_method: 'highest',
            total_score_scale: 10.0,
            shuffle_questions: true,
            shuffle_options: true,
            review_mode: 'after_closed',
            max_cheat_warnings: 3,
            ...initialDates,
          }}
        >
          <Row gutter={24}>
            <Col xs={24} md={14}>
              <Card title="Thông tin cơ bản" bordered={false}>
                <Form.Item name="title" label="Tiêu đề kỳ thi" rules={[{ required: true }]}>
                  <Input placeholder="Ví dụ: Kiểm tra giữa kỳ - Mạng máy tính" />
                </Form.Item>

                <Form.Item name="subject_id" label="Môn học" rules={[{ required: true }]}>
                  <Select
                    disabled={isEdit || Boolean(savedExamId)}
                    placeholder="Chọn môn học"
                    options={subjects.map((s) => ({ label: `${s.code} - ${s.name}`, value: s.id }))}
                  />
                </Form.Item>

                <Form.Item name="exam_type" label="Hình thức sinh đề" rules={[{ required: true }]}>
                  <Select
                    disabled={isEdit || Boolean(savedExamId)}
                    options={[
                      { label: 'Đề sinh tự động theo Ma trận nhận thức Bloom', value: 'matrix' },
                      { label: 'Đề thi cố định - Toàn bộ học sinh chung bộ câu hỏi', value: 'fixed' },
                    ]}
                  />
                </Form.Item>

                <Form.Item name="description" label="Ghi chú / Hướng dẫn thí sinh">
                  <Input.TextArea rows={3} placeholder="Hướng dẫn làm bài thi..." />
                </Form.Item>
              </Card>
            </Col>

            <Col xs={24} md={10}>
              <Card title="Cấu hình Ca thi & Chống gian lận" bordered={false}>
                <Row gutter={12}>
                  <Col span={12}>
                    <Form.Item name="duration_minutes" label="Thời gian làm bài (phút)" rules={[{ required: true }]}>
                      <InputNumber disabled={structureLocked} min={5} max={300} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="max_attempts" label="Số lần làm bài tối đa" rules={[{ required: true }]}>
                      <InputNumber disabled={structureLocked} min={0} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                </Row>

                <Row gutter={12}>
                  <Col span={12}>
                    <Form.Item name="start_time" label="Thời gian mở đề" rules={[{ required: true }]}>
                      <Input disabled={structureLocked} type="datetime-local" />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="end_time" label="Thời gian đóng đề" rules={[{ required: true }]}>
                      <Input type="datetime-local" />
                    </Form.Item>
                  </Col>
                </Row>

                <Form.Item name="review_mode" label="Chế độ xem lại bài thi">
                  <Select
                    options={[
                      { label: 'Xem đáp án & giải thích sau khi ca thi đóng (after_closed)', value: 'after_closed' },
                      { label: 'Xem ngay điểm và giải thích sau khi nộp (full_review)', value: 'full_review' },
                      { label: 'Chỉ xem điểm, ẩn đáp án chi tiết (score_only)', value: 'score_only' },
                      { label: 'Không xem điểm và đáp án (no_review)', value: 'no_review' },
                    ]}
                  />
                </Form.Item>

                <Form.Item name="grading_method" label="Cách tính điểm khi thi nhiều lần">
                  <Select
                    options={[
                      { label: 'Lấy điểm lần cao nhất (Highest)', value: 'highest' },
                      { label: 'Lấy điểm lần nộp cuối cùng (Latest)', value: 'latest' },
                      { label: 'Lấy điểm trung bình tất cả các lượt (Average)', value: 'average' },
                    ]}
                  />
                </Form.Item>

                <Row gutter={12}>
                  <Col span={12}>
                    <Form.Item name="max_cheat_warnings" label="Ngưỡng cảnh báo chuyển tab / Fullscreen">
                      <InputNumber disabled={structureLocked} min={1} max={10} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item
                      name="access_password"
                      label={hasExistingPassword ? 'Đổi mật khẩu phòng thi (đang bật)' : 'Mật khẩu phòng thi (tùy chọn)'}
                    >
                      <Input.Password disabled={structureLocked} placeholder="Để trống nếu không đặt mật khẩu" />
                    </Form.Item>
                  </Col>
                </Row>

                {isEdit && hasExistingPassword && (
                  <Form.Item name="clear_password" label="Gỡ bỏ mật khẩu phòng thi hiện tại" valuePropName="checked">
                    <Switch disabled={structureLocked} />
                  </Form.Item>
                )}

                <Row gutter={12}>
                  <Col span={12}>
                    <Form.Item name="shuffle_questions" label="Đảo thứ tự câu hỏi" valuePropName="checked">
                      <Switch disabled={structureLocked} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="shuffle_options" label="Đảo đáp án A, B, C, D" valuePropName="checked">
                      <Switch disabled={structureLocked} />
                    </Form.Item>
                  </Col>
                </Row>
              </Card>
            </Col>
          </Row>

          <div style={{ textAlign: 'right', marginTop: 24 }}>
            <Button type="primary" size="large" onClick={handleNextFromStep0}>
              {structureLocked ? 'Tiếp tục: Lưu thông tin' : 'Tiếp tục: Cấu hình câu hỏi'}
            </Button>
          </div>
        </Form>
      </div>

      {/* Step 1: Questions or Matrix Configuration */}
      <div style={{ display: currentStep === 1 ? 'block' : 'none' }}>
        {examType === 'fixed' ? (
          <Card title="Chọn câu hỏi cho Đề thi cố định">
            <Paragraph type="secondary">
              Đã chọn <b>{selectedQuestionIds.length} câu hỏi</b>. Toàn bộ học sinh sẽ làm chung bộ câu hỏi này (có thể xáo trộn thứ tự).
            </Paragraph>

            <Table
              dataSource={availableQuestions}
              rowKey="id"
              rowSelection={{
                selectedRowKeys: selectedQuestionIds,
                onChange: setSelectedQuestionIds,
              }}
              columns={[
                {
                  title: 'Nội dung câu hỏi',
                  dataIndex: 'content',
                  render: (content) => <MathContent content={content} />,
                },
                {
                  title: 'Độ khó',
                  dataIndex: 'difficulty',
                  width: 120,
                  render: (diff) => <Tag color="blue">{diff}</Tag>,
                },
                {
                  title: 'Chương',
                  dataIndex: ['category', 'name'],
                  width: 180,
                },
              ]}
              pagination={{ pageSize: 8 }}
            />
          </Card>
        ) : (
          <Card
            title="Thiết lập Ma trận nhận thức Bloom"
            extra={
              <Space>
                <Button icon={<PlusOutlined />} onClick={handleAddMatrixRow}>
                  Thêm dòng ma trận
                </Button>
                <Button type="primary" ghost onClick={handleCheckMatrix}>
                  Kiểm tra số lượng khả dụng
                </Button>
              </Space>
            }
          >
            <Paragraph type="secondary">
              Hệ thống sẽ tự động bốc ngẫu nhiên số lượng câu hỏi theo từng Chương và Mức độ khó cho mỗi thí sinh khi bấm bắt đầu làm bài.
            </Paragraph>

            {matrixCheckResult && (
              <Alert
                type={matrixCheckResult.is_valid ? 'success' : 'error'}
                showIcon
                message={
                  matrixCheckResult.is_valid
                    ? `Ma trận hợp lệ: Tổng ${matrixCheckResult.total_questions} câu hỏi, quy đổi điểm ${matrixCheckResult.total_score}.`
                    : 'Cảnh báo: Kho câu hỏi không đủ số lượng để đáp ứng cấu hình ma trận này!'
                }
                style={{ marginBottom: 16 }}
              />
            )}

            {matrixRows.map((row, idx) => (
              <Row key={idx} gutter={12} align="middle" style={{ marginBottom: 12 }}>
                <Col span={8}>
                  <label style={{ fontSize: 12, color: '#8c8c8c' }}>Chương / Chủ đề:</label>
                  <Select
                    style={{ width: '100%' }}
                    placeholder="Chọn chương"
                    value={row.category_id}
                    onChange={(val) => handleMatrixChange(idx, 'category_id', val)}
                    options={flattenCategories(categories)}
                  />
                </Col>
                <Col span={6}>
                  <label style={{ fontSize: 12, color: '#8c8c8c' }}>Mức độ Bloom:</label>
                  <Select
                    style={{ width: '100%' }}
                    value={row.difficulty}
                    onChange={(val) => handleMatrixChange(idx, 'difficulty', val)}
                    options={[
                      { label: 'Nhận biết (Remember)', value: 'remember' },
                      { label: 'Thông hiểu (Understand)', value: 'understand' },
                      { label: 'Vận dụng (Apply)', value: 'apply' },
                      { label: 'Vận dụng cao (High Apply)', value: 'high_apply' },
                    ]}
                  />
                </Col>
                <Col span={4}>
                  <label style={{ fontSize: 12, color: '#8c8c8c' }}>Số lượng câu:</label>
                  <InputNumber
                    min={1}
                    max={100}
                    style={{ width: '100%' }}
                    value={row.question_count}
                    onChange={(val) => handleMatrixChange(idx, 'question_count', val)}
                  />
                </Col>
                <Col span={4}>
                  <label style={{ fontSize: 12, color: '#8c8c8c' }}>Điểm mỗi câu:</label>
                  <InputNumber
                    min={0.1}
                    step={0.1}
                    style={{ width: '100%' }}
                    value={row.score_per_question}
                    onChange={(val) => handleMatrixChange(idx, 'score_per_question', val)}
                  />
                </Col>
                <Col span={2} style={{ paddingTop: 20 }}>
                  {matrixRows.length > 1 && (
                    <Button danger icon={<DeleteOutlined />} onClick={() => handleRemoveMatrixRow(idx)} />
                  )}
                </Col>
              </Row>
            ))}
          </Card>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24 }}>
          <Button onClick={() => setCurrentStep(0)}>Quay lại</Button>
          <Button type="primary" size="large" onClick={() => setCurrentStep(2)}>
            Tiếp tục: Giao bài cho lớp
          </Button>
        </div>
      </div>

      {/* Step 2: Classroom Assignment & Summary */}
      <div style={{ display: currentStep === 2 ? 'block' : 'none' }}>
        <Card title="Giao đề thi cho các lớp học">
          <Form form={form} layout="vertical">
            <Form.Item name="classroom_ids" label="Chọn các lớp học tham gia kỳ thi này">
              <Select
                mode="multiple"
                disabled={structureLocked}
                placeholder="Chọn lớp học"
                style={{ width: '100%' }}
                options={classrooms.map((c) => ({
                  label: `${c.name} (${c.class_code}) - ${c.total_students || 0} học sinh`,
                  value: c.id,
                }))}
              />
            </Form.Item>
          </Form>

          <Alert
            type="info"
            showIcon
            message="Thông báo phân phối đề"
            description="Chỉ những học sinh có trạng thái 'Đã duyệt' trong các lớp học được chọn mới có quyền truy cập làm bài thi này."
            style={{ marginTop: 16 }}
          />
        </Card>

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24 }}>
          <Button onClick={() => setCurrentStep(structureLocked ? 0 : 1)}>Quay lại</Button>
          <Button type="primary" size="large" icon={<CheckCircleOutlined />} loading={loading} onClick={handleFinish}>
            {isEdit ? 'Lưu cập nhật kỳ thi' : 'Hoàn tất & Lưu kỳ thi'}
          </Button>
        </div>
      </div>
    </div>
  );
}

