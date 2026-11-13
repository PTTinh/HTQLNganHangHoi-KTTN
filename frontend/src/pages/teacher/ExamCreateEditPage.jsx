import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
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
  Alert,
  message,
} from 'antd';
import {
  PlusOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  ArrowRightOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';
import PageHeader from '../../components/PageHeader';
import DateTimeField from '../../components/DateTimeField';

const STEP_LABELS = [
  '1  Thông tin chung & Giám sát',
  '2  Cấu hình Câu hỏi / Ma trận',
  '3  Giao bài & Hoàn tất',
];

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
    start_time: new Date().toISOString(),
    end_time: new Date(Date.now() + 7 * 86400000).toISOString(),
  }));
  const structureLocked = isEdit && attemptsCount > 0;

  const [form] = Form.useForm();
  const examType = Form.useWatch('exam_type', form);
  const shuffleQuestions = Form.useWatch('shuffle_questions', form);
  const shuffleOptions = Form.useWatch('shuffle_options', form);

  const [availableQuestions, setAvailableQuestions] = useState([]);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState([]);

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
        start_time: ex.start_time,
        end_time: ex.end_time,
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
      const res = await api.get('/teacher/questions', {
        params: { per_page: 100, subject_id: subjectId },
      });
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

  const handleAddMatrixRow = () => {
    setMatrixRows([
      ...matrixRows,
      {
        category_id: categories[0]?.id || null,
        difficulty: 'remember',
        question_count: 5,
        score_per_question: 1.0,
      },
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
    try {
      await form.validateFields();
    } catch {
      setCurrentStep(0);
      return;
    }

    const values = form.getFieldsValue();
    setLoading(true);

    try {
      let examId = id || savedExamId;

      if (!examId) {
        const createRes = await api.post('/teacher/exams', values);
        examId = createRes.data.exam.id;
        setSavedExamId(examId);
      } else {
        const payload = structureLocked
          ? {
              title: values.title,
              description: values.description,
              end_time: values.end_time,
              review_mode: values.review_mode,
              grading_method: values.grading_method,
            }
          : values;
        await api.put(`/teacher/exams/${examId}`, payload);
      }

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
      <PageHeader
        title={isEdit ? 'Chỉnh sửa Kỳ thi' : 'Tạo mới Kỳ thi'}
        backText="Quay lại danh sách đề thi"
        onBack={() => navigate('/teacher/exams')}
        extra={
          <Button type="primary" loading={loading} onClick={handleFinish}>
            {isEdit ? 'Lưu cập nhật' : 'Lưu bản nháp'}
          </Button>
        }
      />

      {structureLocked && (
        <div className="soft-banner soft-banner--blue" style={{ marginBottom: 16 }}>
          <span>
            Kỳ thi đã có thí sinh dự thi. Chỉ có thể sửa tiêu đề, mô tả, hạn kết thúc, cách tính điểm và chế độ xem kết quả.
          </span>
        </div>
      )}

      {/* Horizontal Stepper Bar matching Figma */}
      <div
        className="app-card exam-stepper"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          overflow: 'hidden',
          marginBottom: 20,
        }}
      >
        {STEP_LABELS.map((label, idx) => {
          const isActive = currentStep === idx;
          return (
            <button
              key={label}
              type="button"
              onClick={() => {
                if (idx === 1 && structureLocked) return;
                if (idx > 0 && currentStep === 0) {
                  if (idx === 1) handleNextFromStep0();
                  else setCurrentStep(idx);
                } else {
                  setCurrentStep(idx);
                }
              }}
              style={{
                border: 'none',
                borderBottom: `2px solid ${isActive ? '#2563eb' : 'transparent'}`,
                background: '#ffffff',
                padding: '15px 16px',
                fontSize: 13,
                fontWeight: isActive ? 700 : 500,
                color: isActive ? '#2563eb' : '#64748b',
                cursor: idx === 1 && structureLocked ? 'not-allowed' : 'pointer',
                fontFamily: 'inherit',
                transition: 'color 0.15s ease',
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Step 0: General & Anti-Cheat */}
      <div style={{ display: currentStep === 0 ? 'block' : 'none' }}>
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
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
          <Row gutter={[20, 20]}>
            <Col xs={24} lg={13}>
              <Card
                className="app-card"
                variant="borderless"
                title="Thông tin cơ bản"
                style={{ height: '100%' }}
              >
                <Form.Item
                  name="title"
                  label="Tiêu đề kỳ thi"
                  rules={[{ required: true, message: 'Vui lòng nhập tiêu đề kỳ thi!' }]}
                >
                  <Input placeholder="Ví dụ: Kiểm tra giữa kỳ - Mạng máy tính" />
                </Form.Item>

                <Form.Item
                  name="subject_id"
                  label="Môn học"
                  rules={[{ required: true, message: 'Vui lòng chọn môn học!' }]}
                >
                  <Select
                    disabled={isEdit || Boolean(savedExamId)}
                    placeholder="Chọn môn học"
                    options={subjects.map((s) => ({
                      label: `${s.name} (${s.code})`,
                      value: s.id,
                    }))}
                  />
                </Form.Item>

                <Form.Item
                  name="exam_type"
                  label="Hình thức sinh đề"
                  rules={[{ required: true }]}
                >
                  <Select
                    disabled={isEdit || Boolean(savedExamId)}
                    options={[
                      {
                        label: 'Đề sinh tự động theo Ma trận nhận thức Bloom',
                        value: 'matrix',
                      },
                      {
                        label: 'Đề thi cố định - Toàn bộ học sinh chung bộ câu hỏi',
                        value: 'fixed',
                      },
                    ]}
                  />
                </Form.Item>

                <Form.Item name="description" label="Ghi chú / Hướng dẫn thí sinh" style={{ marginBottom: 0 }}>
                  <Input.TextArea rows={4} placeholder="Hướng dẫn làm bài thi cho học sinh..." />
                </Form.Item>
              </Card>
            </Col>

            <Col xs={24} lg={11}>
              <Card
                className="app-card"
                variant="borderless"
                title="Cấu hình Ca thi & Chống gian lận"
                style={{ height: '100%' }}
              >
                <Row gutter={12}>
                  <Col xs={12}>
                    <Form.Item
                      name="duration_minutes"
                      label="Thời gian làm bài (phút)"
                      rules={[{ required: true }]}
                    >
                      <InputNumber
                        disabled={structureLocked}
                        min={5}
                        max={300}
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={12}>
                    <Form.Item
                      name="max_attempts"
                      label="Số lần làm bài tối đa"
                      rules={[{ required: true }]}
                    >
                      <InputNumber disabled={structureLocked} min={0} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                </Row>

                <Row gutter={12}>
                  <Col xs={24} sm={12}>
                    <Form.Item
                      name="start_time"
                      label="Thời gian mở đề"
                      rules={[{ required: true }]}
                    >
                      <DateTimeField disabled={structureLocked} />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item
                      name="end_time"
                      label="Thời gian đóng đề"
                      dependencies={['start_time']}
                      rules={[
                        { required: true, message: 'Vui lòng chọn thời gian đóng đề.' },
                        ({ getFieldValue }) => ({
                          validator(_, value) {
                            return !value || new Date(value) > new Date(getFieldValue('start_time'))
                              ? Promise.resolve()
                              : Promise.reject(new Error('Thời gian đóng đề phải sau thời gian mở đề.'));
                          },
                        }),
                      ]}
                    >
                      <DateTimeField />
                    </Form.Item>
                  </Col>
                </Row>

                <Form.Item name="review_mode" label="Chế độ xem lại bài thi">
                  <Select
                    options={[
                      {
                        label: 'Xem đáp án & giải thích sau khi ca thi đóng',
                        value: 'after_closed',
                      },
                      {
                        label: 'Xem ngay điểm và giải thích sau khi nộp',
                        value: 'full_review',
                      },
                      {
                        label: 'Chỉ xem điểm, ẩn đáp án chi tiết',
                        value: 'score_only',
                      },
                      { label: 'Không xem điểm và đáp án', value: 'no_review' },
                    ]}
                  />
                </Form.Item>

                <Form.Item name="grading_method" label="Cách tính điểm khi thi nhiều lần">
                  <Select
                    options={[
                      { label: 'Lấy điểm lần cao nhất', value: 'highest' },
                      { label: 'Lấy điểm lần nộp cuối cùng', value: 'latest' },
                      { label: 'Lấy điểm trung bình tất cả các lượt', value: 'average' },
                    ]}
                  />
                </Form.Item>

                <Row gutter={12}>
                  <Col xs={12}>
                    <Form.Item name="max_cheat_warnings" label="Ngưỡng cảnh báo">
                      <InputNumber
                        disabled={structureLocked}
                        min={1}
                        max={10}
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={12}>
                    <Form.Item
                      name="access_password"
                      label={hasExistingPassword ? 'Đổi mật khẩu (đang bật)' : 'Mật khẩu phòng thi'}
                    >
                      <Input.Password
                        disabled={structureLocked}
                        placeholder="Tùy chọn"
                      />
                    </Form.Item>
                  </Col>
                </Row>

                {isEdit && hasExistingPassword && (
                  <Form.Item
                    name="clear_password"
                    label="Gỡ bỏ mật khẩu phòng thi hiện tại"
                    valuePropName="checked"
                  >
                    <Switch disabled={structureLocked} />
                  </Form.Item>
                )}

                <Row gutter={12} style={{ marginTop: 4 }}>
                  <Col xs={12}>
                    <Form.Item
                      name="shuffle_questions"
                      label="Đảo thứ tự câu hỏi"
                      valuePropName="checked"
                      style={{ marginBottom: 0 }}
                    >
                      <Switch disabled={structureLocked} />
                    </Form.Item>
                  </Col>
                  <Col xs={12}>
                    <Form.Item
                      name="shuffle_options"
                      label="Đảo đáp án A, B, C, D"
                      valuePropName="checked"
                      style={{ marginBottom: 0 }}
                    >
                      <Switch disabled={structureLocked} />
                    </Form.Item>
                  </Col>
                </Row>
              </Card>
            </Col>
          </Row>

          {/* Bottom Summary Bar matching Figma */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 14,
              marginTop: 20,
            }}
          >
            <div
              className="app-card"
              style={{
                padding: '10px 18px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 20,
                flexWrap: 'wrap',
                fontSize: 13,
                color: '#2563eb',
                fontWeight: 500,
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: shuffleQuestions ? '#2563eb' : '#94a3b8',
                  }}
                />
                Đảo thứ tự câu hỏi: {shuffleQuestions ? 'Bật' : 'Tắt'}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: shuffleOptions ? '#2563eb' : '#94a3b8',
                  }}
                />
                Đảo đáp án A, B, C, D: {shuffleOptions ? 'Bật' : 'Tắt'}
              </span>
            </div>

            <Button type="primary" size="large" onClick={handleNextFromStep0}>
              {structureLocked ? 'Tiếp tục: Giao bài & Lưu' : 'Tiếp tục: Cấu hình câu hỏi'}{' '}
              <ArrowRightOutlined style={{ fontSize: 12, marginLeft: 4 }} />
            </Button>
          </div>
        </Form>
      </div>

      {/* Step 1: Questions or Matrix */}
      <div style={{ display: currentStep === 1 ? 'block' : 'none' }}>
        {examType === 'fixed' ? (
          <Card
            className="app-card"
            variant="borderless"
            title="Chọn câu hỏi cho Đề thi cố định"
            extra={
              <span className="app-pill app-pill--blue">
                Đã chọn {selectedQuestionIds.length} câu hỏi
              </span>
            }
          >
            <p style={{ color: '#64748b', fontSize: 13, marginBottom: 16 }}>
              Toàn bộ học sinh sẽ làm chung bộ câu hỏi này (có thể xáo trộn thứ tự theo cấu hình).
            </p>

            <Table
              className="app-table"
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
                  width: 130,
                  render: (diff) => <span className="app-pill app-pill--blue">{diff}</span>,
                },
                {
                  title: 'Chương',
                  dataIndex: ['category', 'name'],
                  width: 190,
                },
              ]}
              pagination={{ pageSize: 8 }}
            />
          </Card>
        ) : (
          <Card
            className="app-card"
            variant="borderless"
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
            <p style={{ color: '#64748b', fontSize: 13, marginBottom: 16 }}>
              Hệ thống sẽ tự động bốc ngẫu nhiên số lượng câu hỏi theo từng Chương và Mức độ khó cho mỗi thí sinh khi bấm bắt đầu làm bài.
            </p>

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
              <Row key={idx} gutter={[12, 10]} align="bottom" style={{ marginBottom: 14 }}>
                <Col xs={24} md={8}>
                  <label style={{ display: 'block', fontSize: 12, color: '#64748b', marginBottom: 4 }}>
                    Chương / Chủ đề:
                  </label>
                  <Select
                    style={{ width: '100%' }}
                    placeholder="Chọn chương"
                    value={row.category_id}
                    onChange={(val) => handleMatrixChange(idx, 'category_id', val)}
                    options={flattenCategories(categories)}
                  />
                </Col>
                <Col xs={12} md={6}>
                  <label style={{ display: 'block', fontSize: 12, color: '#64748b', marginBottom: 4 }}>
                    Mức độ Bloom:
                  </label>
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
                <Col xs={6} md={4}>
                  <label style={{ display: 'block', fontSize: 12, color: '#64748b', marginBottom: 4 }}>
                    Số lượng câu:
                  </label>
                  <InputNumber
                    min={1}
                    max={100}
                    style={{ width: '100%' }}
                    value={row.question_count}
                    onChange={(val) => handleMatrixChange(idx, 'question_count', val)}
                  />
                </Col>
                <Col xs={6} md={4}>
                  <label style={{ display: 'block', fontSize: 12, color: '#64748b', marginBottom: 4 }}>
                    Điểm mỗi câu:
                  </label>
                  <InputNumber
                    min={0.1}
                    step={0.1}
                    style={{ width: '100%' }}
                    value={row.score_per_question}
                    onChange={(val) => handleMatrixChange(idx, 'score_per_question', val)}
                  />
                </Col>
                <Col xs={24} md={2}>
                  {matrixRows.length > 1 && (
                    <Button
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => handleRemoveMatrixRow(idx)}
                    />
                  )}
                </Col>
              </Row>
            ))}
          </Card>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20 }}>
          <Button onClick={() => setCurrentStep(0)}>Quay lại</Button>
          <Button type="primary" size="large" onClick={() => setCurrentStep(2)}>
            Tiếp tục: Giao bài cho lớp <ArrowRightOutlined style={{ fontSize: 12, marginLeft: 4 }} />
          </Button>
        </div>
      </div>

      {/* Step 2: Classroom Assignment */}
      <div style={{ display: currentStep === 2 ? 'block' : 'none' }}>
        <Card className="app-card" variant="borderless" title="Giao đề thi cho các lớp học">
          <Form form={form} layout="vertical" requiredMark={false}>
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

          <div className="soft-banner soft-banner--blue" style={{ marginTop: 12 }}>
            <span>
              <strong>Thông báo phân phối đề:</strong> Chỉ những học sinh có trạng thái &ldquo;Đã duyệt&rdquo; trong các lớp học được chọn mới có quyền truy cập làm bài thi này.
            </span>
          </div>
        </Card>

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20 }}>
          <Button onClick={() => setCurrentStep(structureLocked ? 0 : 1)}>Quay lại</Button>
          <Button
            type="primary"
            size="large"
            icon={<CheckCircleOutlined />}
            loading={loading}
            onClick={handleFinish}
          >
            {isEdit ? 'Lưu cập nhật kỳ thi' : 'Hoàn tất & Lưu kỳ thi'}
          </Button>
        </div>
      </div>
    </div>
  );
}
