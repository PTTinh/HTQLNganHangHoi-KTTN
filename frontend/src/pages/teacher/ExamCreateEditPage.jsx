import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Spin,
  message,
} from 'antd';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  CheckOutlined,
  DeleteOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';
import PageHeader from '../../components/PageHeader';
import { checkExamStructure, saveExam } from '../../utils/examStructure';
import DateTimeField from '../../components/DateTimeField';

const STEP_LABELS = [
  'Thông tin chung & Giám sát',
  'Cấu hình Câu hỏi / Ma trận',
  'Giao bài & Hoàn tất',
];

const DIFFICULTY_META = {
  remember: { label: 'Nhận biết', cls: 'app-pill--blue' },
  understand: { label: 'Thông hiểu', cls: 'app-pill--green' },
  apply: { label: 'Vận dụng', cls: 'app-pill--amber' },
  high_apply: { label: 'Vận dụng cao', cls: 'app-pill--red' },
};

export default function ExamCreateEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [metaError, setMetaError] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [questionsError, setQuestionsError] = useState(false);
  const [partialSaveError, setPartialSaveError] = useState('');
  const busy = useRef(false);
  const createdId = useRef(null);
  const revision = useRef(0);
  const [examMeta, setExamMeta] = useState(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [subjects, setSubjects] = useState([]);
  const [categories, setCategories] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(isEdit);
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
  const watchedSubjectId = Form.useWatch('subject_id', form);
  const shuffleQuestions = Form.useWatch('shuffle_questions', form);
  const shuffleOptions = Form.useWatch('shuffle_options', form);
  const watchedClassroomIds = Form.useWatch('classroom_ids', form);
  const watchedDuration = Form.useWatch('duration_minutes', form);
  const watchedScale = Form.useWatch('total_score_scale', form);

  const [availableQuestions, setAvailableQuestions] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [questionSearch, setQuestionSearch] = useState('');
  const [selectedQuestionIds, setSelectedQuestionIds] = useState([]);
  const [invalidQuestionIds, setInvalidQuestionIds] = useState([]);
  const invalidPositions = selectedQuestionIds.flatMap((questionId, index) =>
    invalidQuestionIds.includes(questionId) ? [index + 1] : []
  );

  const [matrixRows, setMatrixRows] = useState([
    { category_id: null, difficulty: 'remember', question_count: 5, score_per_question: 1.0 },
  ]);
  const [matrixCheckResult, setMatrixCheckResult] = useState(null);
  const [structureErrors, setStructureErrors] = useState({});
  const [checkingMatrix, setCheckingMatrix] = useState(false);

  const fetchMeta = useCallback(async () => {
    setMetaError(false);
    try {
      const [subRes, catRes, classRes] = await Promise.all([
        api.get('/subjects', { params: { all: true } }),
        api.get('/teacher/categories'),
        api.get('/teacher/classrooms', { params: { all: true } }),
      ]);
      setSubjects(subRes.data || []);
      setCategories(catRes.data || []);
      setClassrooms(classRes.data || []);
    } catch {
      setMetaError(true);
    }
  }, []);

  const flattenCategories = (items, prefix = '') =>
    items.flatMap((c) => [
      { label: `${prefix}${c.name}`, value: c.id, subjectId: c.subject_id },
      ...flattenCategories(c.children_recursive || c.children || [], `${prefix}-- `),
    ]);
  const subjectCategories = flattenCategories(categories).filter((c) => c.subjectId === watchedSubjectId);

  const loadExam = useCallback(async () => {
    setInitializing(true);
    setLoadFailed(false);
    try {
      const res = await api.get(`/teacher/exams/${id}`);
      const ex = res.data;
      setExamMeta({ code: ex.exam_code, status: ex.status });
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
        setInvalidQuestionIds(ex.exam_questions
          .filter((eq) => eq.question?.category?.subject_id !== ex.subject_id)
          .map((eq) => eq.question_id));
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
      setLoadFailed(true);
    } finally {
      setInitializing(false);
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
    setQuestionsError(false);
    setLoadingQuestions(true);
    try {
      const res = await api.get('/teacher/questions', {
        params: { per_page: 100, subject_id: subjectId },
      });
      setAvailableQuestions(res.data.data || []);
    } catch {
      setQuestionsError(true);
    } finally {
      setLoadingQuestions(false);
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
      // Form validation handled inline
    }
  };

  const handleAddMatrixRow = () => {
    revision.current++;
    setMatrixCheckResult(null);
    setMatrixRows([
      ...matrixRows,
      {
        category_id: subjectCategories[0]?.value || null,
        difficulty: 'remember',
        question_count: 5,
        score_per_question: 1.0,
      },
    ]);
  };

  const handleRemoveMatrixRow = (index) => {
    setStructureErrors({});
    revision.current++;
    setMatrixCheckResult(null);
    setMatrixRows(matrixRows.filter((_, i) => i !== index));
  };

  const handleMatrixChange = (index, field, value) => {
    setStructureErrors({});
    revision.current++;
    setMatrixCheckResult(null);
    const updated = [...matrixRows];
    updated[index] = { ...updated[index], [field]: value };
    setMatrixRows(updated);
  };

  const validateStructure = async () => {
    const version = revision.current;
    setCheckingMatrix(true);
    const { errors, result } = await checkExamStructure(api, {
      type: examType, ids: selectedQuestionIds, invalidPositions, rows: matrixRows,
      categories: subjectCategories, subjectId: watchedSubjectId,
    });
    setCheckingMatrix(false);
    if (version !== revision.current) return false;
    setStructureErrors(errors);
    setMatrixCheckResult(result || null);
    if (!Object.keys(errors).length) return true;
    setCurrentStep(1);
    requestAnimationFrame(() => document.querySelector('.structure-error')?.focus());
    return false;
  };

  const advanceStructure = async () => {
    if (await validateStructure()) setCurrentStep(2);
  };

  const matrixTotals = useMemo(() => {
    const count = matrixRows.reduce((sum, r) => sum + Number(r.question_count || 0), 0);
    const points = matrixRows.reduce(
      (sum, r) => sum + Number(r.question_count || 0) * Number(r.score_per_question || 0),
      0
    );
    return { count, points: Number(points.toFixed(2)) };
  }, [matrixRows]);

  const filteredQuestions = useMemo(() => {
    const q = questionSearch.trim().toLowerCase();
    const matchingSubject = availableQuestions.filter((item) => item.category?.subject_id === watchedSubjectId);
    if (!q) return matchingSubject;
    return matchingSubject.filter(
      (item) =>
        item.content?.toLowerCase().includes(q) || item.category?.name?.toLowerCase().includes(q)
    );
  }, [availableQuestions, questionSearch, watchedSubjectId]);

  const subjectClassrooms = useMemo(
    () => classrooms.filter((c) => !watchedSubjectId || c.subject_id === watchedSubjectId),
    [classrooms, watchedSubjectId],
  );

  const selectedClassroomStats = useMemo(() => {
    const selectedSet = new Set(watchedClassroomIds || []);
    const matched = subjectClassrooms.filter((c) => selectedSet.has(c.id));
    const students = matched.reduce((sum, c) => sum + (c.total_students || 0), 0);
    return { count: matched.length, students };
  }, [subjectClassrooms, watchedClassroomIds]);

  const handleFinish = async () => {
    if (busy.current || checkingMatrix || metaError || loadFailed) return;
    busy.current = true;
    setLoading(true);
    try {
      try {
        await form.validateFields();
      } catch (err) {
        setCurrentStep(0);
        requestAnimationFrame(() => {
          const first = err.errorFields?.[0]?.name;
          if (first) form.scrollToField(first, { focus: true });
        });
        return;
      }
      const saved = await saveExam(api, {
        id: id || savedExamId, values: form.getFieldsValue(), locked: structureLocked,
        validateStructure, ids: selectedQuestionIds, rows: matrixRows,
        onCreated: newId => { createdId.current = newId; setSavedExamId(newId); },
      });
      if (!saved) return;
      message.success(isEdit ? 'Cập nhật kỳ thi thành công!' : 'Tạo kỳ thi thành công!');
      navigate('/teacher/exams');
    } catch (err) {
      if (createdId.current && !isEdit) setPartialSaveError('Đã tạo kỳ thi, cấu trúc chưa được lưu. Kiểm tra rồi lưu lại để tiếp tục với cùng kỳ thi.');
      const errors = err.response?.data?.errors || {};
      const rejectedIds = Object.keys(errors).flatMap((key) => {
        const match = /^questions\.(\d+)\.question_id$/.exec(key);
        return match ? [selectedQuestionIds[Number(match[1])]] : [];
      });
      if (rejectedIds.length) setInvalidQuestionIds(rejectedIds);
      if (Object.keys(errors).some((key) => /^(questions|matrices)\./.test(key))) {
        setStructureErrors(errors);
        setCurrentStep(1);
      }
      message.error(err.response?.data?.message || 'Có lỗi xảy ra.');
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  if (loadFailed || metaError) {
    return <Alert type="error" showIcon title={loadFailed ? 'Không thể tải kỳ thi để chỉnh sửa.' : 'Không thể tải danh mục môn, lớp và chuyên đề.'}
      action={<Button onClick={loadFailed ? loadExam : fetchMeta}>Thử lại</Button>} />;
  }
  if (initializing) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="teacher-page teacher-exam-builder">
      <PageHeader
        title={isEdit ? 'Chỉnh sửa kỳ thi' : 'Tạo kỳ thi'}
        subtitle={examMeta ? [examMeta.code && "Mã phòng " + examMeta.code, { draft: "Bản nháp", published: "Đang phát hành", closed: "Đã đóng" }[examMeta.status]].filter(Boolean).join(" · ") : "Ba bước gồm thiết lập chung, chọn câu hỏi và giao cho lớp."}
        backText="Quay lại danh sách đề thi"
        onBack={() => navigate('/teacher/exams')}
        extra={
          <Button
            type="primary"
            icon={<CheckCircleOutlined />}
            loading={loading}
            onClick={handleFinish}
          >
            {isEdit ? 'Lưu cập nhật' : 'Hoàn tất & Lưu kỳ thi'}
          </Button>
        }
      />

      {partialSaveError && <Alert type="warning" showIcon title={partialSaveError} />}
      {structureLocked && (
        <div className="soft-banner soft-banner--blue" style={{ marginBottom: 16 }}>
          <span>
            Kỳ thi đã có thí sinh dự thi ({attemptsCount} lượt). Chỉ có thể sửa tiêu đề, mô tả,
            hạn kết thúc, cách tính điểm và chế độ xem kết quả.
          </span>
        </div>
      )}

      <div
        className="app-card exam-stepper"
        style={{
          padding: '10px 14px',
          marginBottom: 20,
        }}
      >
        {STEP_LABELS.map((label, idx) => {
          const isActive = currentStep === idx;
          const isCompleted = currentStep > idx;
          const isDisabled = idx === 1 && structureLocked;
          return (
            <button
              key={label}
              type="button"
              disabled={isDisabled}
              aria-current={isActive ? 'step' : undefined}
              onClick={() => {
                if (isDisabled || checkingMatrix || busy.current) return;
                if (currentStep === 0 && idx > 0) void handleNextFromStep0();
                else if (currentStep === 1 && idx === 2) void advanceStructure();
                else setCurrentStep(idx);
              }}
              style={{
                border: 'none',
                borderRadius: 10,
                background: isActive ? 'var(--brand-soft)' : 'transparent',
                padding: '10px 14px',
                fontSize: 13.5,
                fontWeight: isActive ? 700 : 600,
                color: isDisabled
                  ? 'var(--text-muted)'
                  : isActive
                  ? 'var(--brand-primary)'
                  : isCompleted
                  ? 'var(--text-primary)'
                  : 'var(--text-muted)',
                cursor: isDisabled ? 'not-allowed' : 'pointer',
                fontFamily: 'inherit',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                transition: 'all 0.15s ease',
              }}
            >
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 12.5,
                  fontWeight: 700,
                  flexShrink: 0,
                  background: isActive
                    ? 'var(--brand-primary)'
                    : isCompleted
                    ? 'var(--success-soft)'
                    : 'var(--border-color)',
                  color: isActive ? 'var(--on-accent)' : isCompleted ? 'var(--success)' : 'var(--text-secondary)',
                }}
              >
                {isCompleted ? <CheckOutlined /> : idx + 1}
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div className="teacher-builder-columns">
      {/* Step 0: General & Anti-Cheat */}
      <section className="teacher-builder-column teacher-builder-general" aria-label="Thông tin chung và giám sát" style={{ display: currentStep === 0 ? 'block' : 'none' }}>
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
                title="1. Thông tin chung & Giám sát"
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
                    onChange={(nextSubjectId) => {
                      setSelectedQuestionIds([]);
                      setInvalidQuestionIds([]);
                      setAvailableQuestions([]);
                      setMatrixRows((rows) => rows.map((row) => ({ ...row, category_id: null })));
                      revision.current++;
                      setMatrixCheckResult(null);
                      setStructureErrors({});
                      const allowedIds = new Set(
                        classrooms.filter((c) => c.subject_id === nextSubjectId).map((c) => c.id),
                      );
                      const currentIds = form.getFieldValue('classroom_ids') || [];
                      form.setFieldValue(
                        'classroom_ids',
                        currentIds.filter((cid) => allowedIds.has(cid)),
                      );
                    }}
                    options={subjects.map((s) => ({
                      label: `${s.name} (${s.code})`,
                      value: s.id,
                    }))}
                  />
                </Form.Item>

                <Row gutter={12}>
                  <Col xs={24} sm={16}>
                    <Form.Item
                      name="exam_type"
                      label="Hình thức sinh đề"
                      rules={[{ required: true }]}
                    >
                      <Select
                        disabled={isEdit || Boolean(savedExamId)}
                        options={[
                          {
                            label: 'Tự động theo Ma trận Bloom',
                            value: 'matrix',
                          },
                          {
                            label: 'Đề thi cố định (chung bộ câu hỏi)',
                            value: 'fixed',
                          },
                        ]}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={8}>
                    <Form.Item
                      name="total_score_scale"
                      label="Thang điểm"
                      rules={[{ required: true }]}
                    >
                      <InputNumber
                        disabled={structureLocked}
                        min={1}
                        max={100}
                        step={0.5}
                        style={{ width: '100%' }}
                      />
                    </Form.Item>
                  </Col>
                </Row>

                <Form.Item
                  name="description"
                  label="Ghi chú / Hướng dẫn thí sinh (tùy chọn)"
                  style={{ marginBottom: 0 }}
                >
                  <Input.TextArea rows={4} placeholder="Hướng dẫn làm bài thi cho học sinh..." />
                </Form.Item>
              </Card>
            </Col>

            <Col xs={24} lg={11}>
              <Card
                className="app-card"
                variant="borderless"
                title="2. Cấu hình Ca thi & Chống gian lận"
                style={{ height: '100%' }}
              >
                <Row gutter={12}>
                  <Col xs={12}>
                    <Form.Item
                      name="duration_minutes"
                      label="Thời lượng (phút)"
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
                      label="Số lượt làm tối đa (0 = ∞)"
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
                              : Promise.reject(
                                  new Error('Thời gian đóng đề phải sau thời gian mở đề.')
                                );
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
                    <Form.Item name="max_cheat_warnings" label="Ngưỡng cảnh báo" extra="Đề mới: đạt ngưỡng thì giám thị xem xét; học sinh tiếp tục làm trong lúc chờ. Đề cũ giữ chính sách đã công bố.">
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
                      <Input.Password disabled={structureLocked} placeholder="Tùy chọn" />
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

                <div
                  style={{
                    padding: '12px 14px',
                    background: 'var(--bg-subtle)',
                    borderRadius: 10,
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <Row gutter={12}>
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
                </div>
              </Card>
            </Col>
          </Row>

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
            <div className="soft-banner soft-banner--blue" style={{ padding: '10px 16px' }}>
              <Space size={16} wrap>
                <span>
                  Đảo thứ tự câu hỏi: <strong>{shuffleQuestions ? 'Bật' : 'Tắt'}</strong>
                </span>
                <span>·</span>
                <span>
                  Đảo đáp án A, B, C, D: <strong>{shuffleOptions ? 'Bật' : 'Tắt'}</strong>
                </span>
              </Space>
            </div>

            <Button
              type="primary"
              size="large"
              icon={<ArrowRightOutlined />}
              iconPlacement="end"
              onClick={handleNextFromStep0}
            >
              {structureLocked ? 'Tiếp tục: Giao bài & Lưu' : 'Tiếp tục: Cấu hình câu hỏi'}
            </Button>
          </div>
        </Form>
      </section>

      {/* Step 1: Questions or Matrix */}
      <section inert={loading || checkingMatrix} className="teacher-builder-column teacher-builder-questions" aria-label="Cấu hình câu hỏi và ma trận" style={{ display: currentStep === 1 ? 'block' : 'none' }}>
        {questionsError && examType === 'fixed' && <Alert type="error" title="Không thể tải kho câu hỏi."
          action={<Button onClick={() => loadAvailableQuestions(watchedSubjectId)}>Thử lại</Button>} />}
        {(structureErrors.questions || structureErrors.matrices) && (
          <div className="structure-error" tabIndex={-1} role="alert">{(structureErrors.questions || structureErrors.matrices).join(' ')}</div>
        )}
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
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
                marginBottom: 16,
              }}
            >
              <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                Toàn bộ học sinh sẽ làm chung bộ câu hỏi này (có thể xáo trộn thứ tự theo cấu
                hình).
              </span>
              <Input
                placeholder="Lọc nhanh theo nội dung hoặc chương..."
                prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
                value={questionSearch}
                onChange={(e) => setQuestionSearch(e.target.value)}
                style={{ width: 280 }}
                allowClear
              />
            </div>

            {invalidPositions.length > 0 && (
              <Alert type="error" showIcon role="alert"
                title={`Câu số ${invalidPositions.join(', ')} cần được thay bằng câu thuộc môn đã chọn.`}
                action={<Button onClick={() => {
                  setSelectedQuestionIds((ids) => ids.filter((id) => !invalidQuestionIds.includes(id)));
                  setInvalidQuestionIds([]);
                  setStructureErrors({});
                }}>Bỏ câu không hợp lệ</Button>}
              />
            )}
            {!invalidPositions.length && Object.keys(structureErrors).some((key) => key.startsWith('questions.')) && (
              <Alert type="error" showIcon title={Object.entries(structureErrors)
                .filter(([key]) => key.startsWith('questions.')).flatMap(([, messages]) => messages).join(' ')} />
            )}
            <Table
              className="app-table"
              dataSource={filteredQuestions}
              loading={loadingQuestions}
              rowKey="id"
              scroll={{ x: 'max-content' }}
              rowSelection={{
                selectedRowKeys: selectedQuestionIds,
                preserveSelectedRowKeys: true,
                onChange: (ids) => {
                  setSelectedQuestionIds(ids);
                  setStructureErrors({});
                },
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
                  width: 145,
                  render: (diff) => {
                    const meta = DIFFICULTY_META[diff] || {
                      label: diff,
                      cls: 'app-pill--slate',
                    };
                    return <span className={`app-pill ${meta.cls}`}>{meta.label}</span>;
                  },
                },
                {
                  title: 'Chương',
                  dataIndex: ['category', 'name'],
                  width: 210,
                  render: (name) => name || '—',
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
              <Space wrap>
                <Button icon={<PlusOutlined />} onClick={handleAddMatrixRow}>
                  Thêm dòng ma trận
                </Button>
                <Button
                  type="primary"
                  ghost
                  loading={checkingMatrix}
                  onClick={validateStructure}
                >
                  Kiểm tra số lượng khả dụng
                </Button>
              </Space>
            }
          >
            <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 16 }}>
              Hệ thống sẽ tự động bốc ngẫu nhiên số lượng câu hỏi theo từng Chương và Mức độ khó cho
              mỗi thí sinh khi bắt đầu làm bài.
            </p>

            {matrixCheckResult && (
              <Alert
                type={matrixCheckResult.is_valid ? 'success' : 'error'}
                showIcon
                title={
                  matrixCheckResult.is_valid
                    ? `Ma trận hợp lệ: Tổng ${matrixCheckResult.total_questions} câu hỏi, tổng điểm ${matrixCheckResult.total_score}.`
                    : 'Cảnh báo: Kho câu hỏi không đủ số lượng để đáp ứng cấu hình ma trận này!'
                }
                style={{ marginBottom: 16 }}
              />
            )}

            {matrixRows.map((row, idx) => (
              <Row
                key={idx}
                gutter={[12, 10]}
                align="bottom"
                style={{
                  marginBottom: 12,
                  padding: 12,
                  background: 'var(--bg-subtle)',
                  borderRadius: 10,
                  border: '1px solid var(--border-color)',
                }}
              >
                {Object.entries(structureErrors).filter(([key]) => key.startsWith(`matrices.${idx}.`)).map(([key, errors]) => (
                  <Col span={24} key={key}><div className="structure-error" tabIndex={-1} role="alert" id={`matrix-error-${key}`}>
                    Dòng {idx + 1}. {errors.join(' ')}
                  </div></Col>
                ))}
                <Col xs={24} md={9}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--text-muted)',
                      marginBottom: 4,
                    }}
                  >
                    Chương / Chủ đề:
                  </label>
                  <Select
                    style={{ width: '100%' }}
                    placeholder="Chọn chương"
                    aria-label={`Chuyên đề dòng ma trận ${idx + 1}`}
                    aria-describedby={structureErrors[`matrices.${idx}.category_id`] ? `matrix-error-matrices.${idx}.category_id` : undefined}
                    status={structureErrors[`matrices.${idx}.category_id`] ? 'error' : undefined}
                    value={subjectCategories.some((c) => c.value === row.category_id) ? row.category_id : undefined}
                    onChange={(val) => handleMatrixChange(idx, 'category_id', val)}
                    options={subjectCategories}
                  />
                </Col>
                <Col xs={12} md={6}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--text-muted)',
                      marginBottom: 4,
                    }}
                  >
                    Mức độ Bloom:
                  </label>
                  <Select
                    style={{ width: '100%' }}
                    aria-label={`Mức độ Bloom dòng ma trận ${idx + 1}`}
                    aria-describedby={structureErrors[`matrices.${idx}.difficulty`] ? `matrix-error-matrices.${idx}.difficulty` : undefined}
                    status={structureErrors[`matrices.${idx}.difficulty`] ? 'error' : undefined}
                    value={row.difficulty}
                    onChange={(val) => handleMatrixChange(idx, 'difficulty', val)}
                    options={[
                      { label: 'Nhận biết', value: 'remember' },
                      { label: 'Thông hiểu', value: 'understand' },
                      { label: 'Vận dụng', value: 'apply' },
                      { label: 'Vận dụng cao', value: 'high_apply' },
                    ]}
                  />
                </Col>
                <Col xs={12} md={3}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--text-muted)',
                      marginBottom: 4,
                    }}
                  >
                    Số lượng:
                  </label>
                  <InputNumber
                    min={1}
                    max={100}
                    style={{ width: '100%' }}
                    aria-label={`Số câu dòng ma trận ${idx + 1}`}
                    aria-describedby={structureErrors[`matrices.${idx}.question_count`] ? `matrix-error-matrices.${idx}.question_count` : undefined}
                    status={structureErrors[`matrices.${idx}.question_count`] ? 'error' : undefined}
                    value={row.question_count}
                    onChange={(val) => handleMatrixChange(idx, 'question_count', val)}
                  />
                </Col>
                <Col xs={12} md={4}>
                  <label
                    style={{
                      display: 'block',
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--text-muted)',
                      marginBottom: 4,
                    }}
                  >
                    Điểm / câu:
                  </label>
                  <InputNumber
                    min={0.01}
                    step={0.1}
                    style={{ width: '100%' }}
                    aria-label={`Điểm mỗi câu dòng ma trận ${idx + 1}`}
                    aria-describedby={structureErrors[`matrices.${idx}.score_per_question`] ? `matrix-error-matrices.${idx}.score_per_question` : undefined}
                    status={structureErrors[`matrices.${idx}.score_per_question`] ? 'error' : undefined}
                    value={row.score_per_question}
                    onChange={(val) => handleMatrixChange(idx, 'score_per_question', val)}
                  />
                </Col>
                <Col xs={24} md={2} style={{ textAlign: 'right' }}>
                  {matrixRows.length > 1 && (
                    <Button
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => handleRemoveMatrixRow(idx)}
                      aria-label={`Xóa dòng ma trận ${idx + 1}`}
                    />
                  )}
                </Col>
              </Row>
            ))}

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 16,
                marginTop: 14,
                fontSize: 13.5,
                fontWeight: 700,
                color: 'var(--brand-primary)',
              }}
            >
              <span>
                Tổng: {matrixTotals.count} câu | {matrixTotals.points} điểm
              </span>
            </div>
          </Card>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            marginTop: 20,
          }}
        >
          <Button icon={<ArrowLeftOutlined />} onClick={() => setCurrentStep(0)}>
            Quay lại
          </Button>
          <Button
            type="primary"
            size="large"
            icon={<ArrowRightOutlined />}
            iconPlacement="end"
            loading={checkingMatrix}
            onClick={advanceStructure}
          >
            Tiếp tục: Giao bài cho lớp
          </Button>
        </div>
      </section>

      {/* Step 2: Classroom Assignment */}
      <section className="teacher-builder-column teacher-builder-assignment" aria-label="Giao bài và hoàn tất" style={{ display: currentStep === 2 ? 'block' : 'none' }}>
        <Row gutter={[20, 20]}>
          <Col xs={24} lg={15}>
            <Card
              className="app-card"
              variant="borderless"
              title="3. Giao bài & Hoàn tất"
              style={{ height: '100%' }}
            >
              <Form form={form} layout="vertical" requiredMark={false}>
                <Form.Item name="classroom_ids" label="Chọn các lớp học tham gia kỳ thi này">
                  <Select
                    mode="multiple"
                    disabled={structureLocked}
                    placeholder={
                      watchedSubjectId
                        ? 'Chọn lớp học thuộc môn này'
                        : 'Vui lòng chọn môn học ở bước 1 trước'
                    }
                    style={{ width: '100%' }}
                    options={subjectClassrooms.map((c) => ({
                      label: `${c.name} (${c.class_code}) - ${c.total_students || 0} HS`,
                      value: c.id,
                    }))}
                  />
                </Form.Item>
              </Form>

              <div className="soft-banner soft-banner--blue" style={{ marginTop: 12 }}>
                <span>
                  <strong>Thông báo phân phối đề:</strong> Chỉ những học sinh có trạng thái
                  &ldquo;Đã duyệt&rdquo; trong các lớp học được chọn mới có quyền truy cập làm bài
                  thi này.
                </span>
              </div>
            </Card>
          </Col>

          <Col xs={24} lg={9}>
            <Card
              className="app-card"
              variant="borderless"
              title="Tổng quan cấu hình kỳ thi"
              style={{ height: '100%' }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13.5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Số lớp được chọn</span>
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {selectedClassroomStats.count} lớp
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Tổng số học sinh</span>
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {selectedClassroomStats.students} HS
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Tổng số câu hỏi</span>
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {examType === 'fixed' ? selectedQuestionIds.length : matrixTotals.count} câu
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Thang điểm quy đổi</span>
                  <strong style={{ color: 'var(--brand-primary)' }}>
                    {watchedScale || 10} điểm
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Thời lượng làm bài</span>
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {watchedDuration || 45} phút
                  </strong>
                </div>
              </div>
            </Card>
          </Col>
        </Row>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            marginTop: 20,
          }}
        >
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => setCurrentStep(structureLocked ? 0 : 1)}
          >
            Quay lại
          </Button>
          <Button
            type="primary"
            size="large"
            icon={<CheckCircleOutlined />}
            loading={loading}
            onClick={handleFinish}
          >
            {isEdit ? 'Lưu toàn bộ thay đổi' : 'Hoàn tất & Lưu kỳ thi'}
          </Button>
        </div>
      </section>
      </div>
    </div>
  );
}
