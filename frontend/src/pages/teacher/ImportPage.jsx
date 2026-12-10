import RecordActions from '../../components/ui/RecordActions';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Upload,
  Button,
  Card,
  Row,
  Col,
  Select,
  Input,
  Space,
  Alert,
  Modal,
  Drawer,
  Spin,
  Form,
  Empty,
  message,
  Popconfirm,
} from 'antd';
import {
  CloudUploadOutlined,
  MoreOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  FileWordOutlined,
  FormOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
  SaveOutlined,
  SearchOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import { useBlocker } from 'react-router-dom';
import RecordTable from '../../components/ui/RecordTable';
import api from '../../api/client';
import { renderAsync } from 'docx-preview';
import PageHeader from '../../components/PageHeader';
import DateTimeField from '../../components/DateTimeField';
import ExamReviewCard from '../../components/import/ExamReviewCard';
import ExamTextEditor from '../../components/import/ExamTextEditor';
import { patchReviewedQuestion } from '../../utils/questionReviewPatch';
import {
  findQuestionIndexAtOffset,
  parseTextToQuestions,
  serializeQuestionsWithRanges,
  toggleCorrectOptionInText,
} from '../../utils/examTextParser';

export default function ImportPage() {
  const [uploading, setUploading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [savedDraft, setSavedDraft] = useState(null);
  const [draftFailed, setDraftFailed] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [metaError, setMetaError] = useState('');
  const [leaveReview, setLeaveReview] = useState(false);
  const [editorText, setEditorText] = useState('');
  const [questionRanges, setQuestionRanges] = useState([]);
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(-1);
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [reviewSearch, setReviewSearch] = useState('');
  const [categories, setCategories] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [importHistory, setImportHistory] = useState([]);

  const [batchCatId, setBatchCatId] = useState(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [previewDrawerOpen, setPreviewDrawerOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState('');

  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [examForm] = Form.useForm();
  const modalSubjectId = Form.useWatch('subject_id', examForm);
  const [saving, setSaving] = useState(false);

  const dirty = Boolean(importResult && savedDraft && (savedDraft.questions !== questions || savedDraft.text !== editorText));
  const blocker = useBlocker(dirty);
  useEffect(() => {
    if (!dirty) return;
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const docxContainerRef = useRef(null);
  const previewLoadedKeyRef = useRef(null);
  const pdfBlobUrlRef = useRef('');
  const editorHandleRef = useRef(null);
  const questionCardRefs = useRef({});
  const editorTextRef = useRef(editorText);
  const questionsRef = useRef(questions);
  const questionRangesRef = useRef(questionRanges);

  useEffect(() => {
    editorTextRef.current = editorText;
  }, [editorText]);

  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  useEffect(() => {
    questionRangesRef.current = questionRanges;
  }, [questionRanges]);

  const fetchMeta = useCallback(async () => {
    setMetaError('');
    try {
      const [catRes, classRes, subRes] = await Promise.all([
        api.get('/teacher/categories'),
        api.get('/teacher/classrooms', { params: { all: true } }),
        api.get('/subjects', { params: { all: true } }),
      ]);
      setCategories(catRes.data || []);
      setClassrooms(classRes.data || []);
      setSubjects(subRes.data || []);

      if (catRes.data?.length > 0) {
        const firstId = catRes.data[0].id;
        setBatchCatId((prev) => prev || firstId);
        setQuestions((prev) => {
          if (!prev.some((q) => !q.category_id)) return prev;
          const next = prev.map((q) => (q.category_id ? q : { ...q, category_id: firstId }));
          questionsRef.current = next;
          return next;
        });
      }
    } catch {
      setMetaError('Không thể tải môn, lớp và chuyên đề.');
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    setHistoryError('');
    setHistoryLoading(true);
    try {
      const res = await api.get('/teacher/imports');
      setImportHistory(res.data.data || []);
    } catch {
      setHistoryError('Không thể tải lịch sử bóc tách.');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchMeta();
      fetchHistory();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchMeta, fetchHistory]);

  const defaultCategoryId = useMemo(
    () => batchCatId || categories[0]?.id || null,
    [batchCatId, categories],
  );

  const categoryOptions = useMemo(() => {
    const flatten = (items, prefix = '') =>
      items.flatMap((c) => [
        { label: `${prefix}${c.name}`, value: c.id, subjectId: c.subject_id },
        ...flatten(c.children_recursive || c.children || [], `${prefix}-- `),
      ]);
    return flatten(categories);
  }, [categories]);

  const categorySubjects = useMemo(() => new Map(categoryOptions.map((c) => [c.value, c.subjectId])), [categoryOptions]);
  const mismatchedQuestions = isExamModalOpen && modalSubjectId
    ? questions.flatMap((q, index) => categorySubjects.get(q.category_id || defaultCategoryId) === modalSubjectId ? [] : [index + 1])
    : [];

  const revokePdfPreviewUrl = useCallback(() => {
    if (pdfBlobUrlRef.current) {
      URL.revokeObjectURL(pdfBlobUrlRef.current);
      pdfBlobUrlRef.current = '';
    }
    setPdfPreviewUrl('');
  }, []);

  useEffect(() => () => revokePdfPreviewUrl(), [revokePdfPreviewUrl]);

  const loadSourcePreview = useCallback(
    async (importId, fileType) => {
      const key = `${importId}:${fileType}`;
      if (!importId || previewLoadedKeyRef.current === key) return;

      setPreviewLoading(true);
      setPreviewError('');
      try {
        const res = await api.get(`/teacher/imports/${importId}/file`, {
          responseType: 'blob',
        });

        if (fileType === 'pdf') {
          const pdfBlob = new Blob([res.data], { type: 'application/pdf' });
          const nextUrl = URL.createObjectURL(pdfBlob);
          revokePdfPreviewUrl();
          pdfBlobUrlRef.current = nextUrl;
          setPdfPreviewUrl(nextUrl);
          previewLoadedKeyRef.current = key;
        } else if (docxContainerRef.current) {
          docxContainerRef.current.innerHTML = '';
          await renderAsync(res.data, docxContainerRef.current);
          previewLoadedKeyRef.current = key;
        }
      } catch (e) {
        console.error('Source preview error:', e);
        setPreviewError(
          fileType === 'pdf'
            ? 'Không thể tải tài liệu PDF gốc.'
            : 'Không thể hiển thị xem trước tài liệu Word này.',
        );
      } finally {
        setPreviewLoading(false);
      }
    },
    [revokePdfPreviewUrl],
  );

  useEffect(() => {
    if (previewDrawerOpen && importResult?.import_id && importResult?.file_type) {
      const timer = setTimeout(() => {
        void loadSourcePreview(importResult.import_id, importResult.file_type);
      }, 60);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [previewDrawerOpen, importResult, loadSourcePreview]);

  const resetReviewSession = useCallback(() => {
    editorTextRef.current = '';
    questionsRef.current = [];
    questionRangesRef.current = [];
    setImportResult(null);
    setSavedDraft(null);
    setDraftFailed(false);
    setQuestions([]);
    setEditorText('');
    setQuestionRanges([]);
    setActiveQuestionIndex(-1);
    setOnlyErrors(false);
    setReviewSearch('');
    setPreviewDrawerOpen(false);
    setPreviewError('');
    previewLoadedKeyRef.current = null;
    revokePdfPreviewUrl();
  }, [revokePdfPreviewUrl]);

  const initializeReviewSession = useCallback(
    (data) => {
      const fallbackCatId = batchCatId || categories[0]?.id || null;
      const loadedQs = (data.draft_questions || []).map((q) => ({
        ...q,
        category_id: q.category_id || fallbackCatId,
      }));
      const serialized = serializeQuestionsWithRanges(loadedQs);

      editorTextRef.current = serialized.text;
      questionsRef.current = loadedQs;
      questionRangesRef.current = serialized.ranges;
      setImportResult(data);
      setSavedDraft({ questions: loadedQs, text: serialized.text });
      setDraftFailed(false);
      setQuestions(loadedQs);
      setEditorText(serialized.text);
      setQuestionRanges(serialized.ranges);
      setActiveQuestionIndex(loadedQs.length > 0 ? 0 : -1);
      setOnlyErrors(false);
      setReviewSearch('');
      setPreviewDrawerOpen(false);
      setPreviewError('');
      previewLoadedKeyRef.current = null;
      revokePdfPreviewUrl();
    },
    [batchCatId, categories, revokePdfPreviewUrl],
  );

  const scrollLeftCardIntoView = useCallback((qIndex, block = 'nearest') => {
    const node = questionCardRefs.current[qIndex];
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block });
    }
  }, []);

  const handleCancelDraft = async () => {
    if (importResult?.import_id) {
      try {
        await api.delete(`/teacher/imports/${importResult.import_id}`);
      } catch (error) {
        message.error(error.response?.data?.message || 'Không thể xóa bản nháp. Vui lòng thử lại.');
        return;
      }
    }
    resetReviewSession();
    fetchHistory();
  };

  const handleDeleteHistoryItem = async (id) => {
    try {
      const res = await api.delete(`/teacher/imports/${id}`);
      message.success(res.data.message);
      fetchHistory();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể xóa bản ghi.');
    }
  };

  const handleReopenDraft = async (id) => {
    setUploading(true);
    try {
      const res = await api.get(`/teacher/imports/${id}`);
      initializeReviewSession(res.data);
      message.success(`Đã mở lại bản nháp: ${res.data.original_filename}`);
    } catch {
      message.error('Không thể mở bản nháp.');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveDraftProgress = async () => {
    if (!importResult?.import_id) return;
    if (editorText.trim() && !questions.length) {
      message.warning('Văn bản chưa có câu nhận diện được. Hãy sửa định dạng trước khi lưu nháp.');
      return;
    }
    setDraftFailed(false);
    setSavingDraft(true);
    try {
      await api.put(`/teacher/imports/${importResult.import_id}/draft`, {
        questions,
      });
      setSavedDraft({ questions, text: editorText });
      message.success('Đã lưu tiến độ bản nháp!');
      fetchHistory();
    } catch {
      setDraftFailed(true);
      message.error('Không thể lưu bản nháp.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleUpload = async (file) => {
    const formData = new FormData();
    formData.append('file', file);

    setUploading(true);
    resetReviewSession();
    try {
      const res = await api.post('/teacher/imports/parse', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      initializeReviewSession(res.data);
      message.success(`Bóc tách thành công ${res.data.total_parsed} câu hỏi!`);
    } catch (err) {
      message.error(err.response?.data?.message || 'Lỗi bóc tách file.');
    } finally {
      setUploading(false);
    }
  };

  const handleEditorChange = useCallback(
    (nextText, cursorOffset) => {
      const parsed = parseTextToQuestions(nextText, questionsRef.current, defaultCategoryId);
      editorTextRef.current = nextText;
      questionsRef.current = parsed.questions;
      questionRangesRef.current = parsed.ranges;
      setEditorText(nextText);
      setQuestions(parsed.questions);
      setQuestionRanges(parsed.ranges);

      const nextActive = findQuestionIndexAtOffset(cursorOffset, parsed.ranges);
      if (nextActive >= 0) {
        setActiveQuestionIndex((prev) => {
          if (prev !== nextActive) {
            requestAnimationFrame(() => scrollLeftCardIntoView(nextActive, 'nearest'));
          }
          return nextActive;
        });
      } else {
        setActiveQuestionIndex(-1);
      }
    },
    [defaultCategoryId, scrollLeftCardIntoView],
  );

  const handleEditorCursorChange = useCallback(
    (cursorOffset) => {
      const nextActive = findQuestionIndexAtOffset(cursorOffset, questionRangesRef.current);
      if (nextActive >= 0) {
        setActiveQuestionIndex((prev) => {
          if (prev !== nextActive) {
            requestAnimationFrame(() => scrollLeftCardIntoView(nextActive, 'nearest'));
          }
          return nextActive;
        });
      }
    },
    [scrollLeftCardIntoView],
  );

  const handleNormalizeEditor = useCallback(() => {
    const currentQuestions = questionsRef.current;
    if (currentQuestions.length === 0) return;

    const normalized = serializeQuestionsWithRanges(currentQuestions, { renumber: true });
    const reparsed = parseTextToQuestions(normalized.text, currentQuestions, defaultCategoryId);
    editorTextRef.current = normalized.text;
    questionsRef.current = reparsed.questions;
    questionRangesRef.current = reparsed.ranges;
    setEditorText(normalized.text);
    setQuestions(reparsed.questions);
    setQuestionRanges(reparsed.ranges);
    message.success('Đã chuẩn hóa định dạng và đánh số lại câu hỏi!');
  }, [defaultCategoryId]);

  const handleQuestionMetaChange = useCallback((qIndex, field, value) => {
    if (['content', 'explanation', 'options'].includes(field)) {
      const result = patchReviewedQuestion(editorTextRef.current, questionsRef.current, qIndex, field, value, defaultCategoryId);
      if (!result) {
        message.warning('Gợi ý làm thay đổi cấu trúc câu hỏi. Hãy đối chiếu và sửa trực tiếp trong trình soạn thảo.');
        return false;
      }
      editorTextRef.current = result.text;
      questionsRef.current = result.questions;
      questionRangesRef.current = result.ranges;
      setEditorText(result.text);
      setQuestions(result.questions);
      setQuestionRanges(result.ranges);
      return true;
    }
    setQuestions((prev) => {
      const next = prev.map((question, idx) =>
        idx === qIndex ? { ...question, [field]: value } : question,
      );
      questionsRef.current = next;
      return next;
    });
  }, [defaultCategoryId]);

  const handleJumpToEditor = useCallback((qIndex, shouldFocus = false) => {
    setActiveQuestionIndex(qIndex);
    requestAnimationFrame(() => {
      editorHandleRef.current?.scrollToQuestion(qIndex, shouldFocus, { onlyEditor: !shouldFocus });
    });
  }, []);

  const handleSelectCorrectOption = useCallback(
    (qIndex, optIndex) => {
      const result = toggleCorrectOptionInText(
        editorTextRef.current,
        qIndex,
        optIndex,
        questionsRef.current,
        defaultCategoryId,
      );
      editorTextRef.current = result.text;
      questionsRef.current = result.questions;
      questionRangesRef.current = result.ranges;
      setEditorText(result.text);
      setQuestions(result.questions);
      setQuestionRanges(result.ranges);
      handleJumpToEditor(qIndex);
    },
    [defaultCategoryId, handleJumpToEditor],
  );

  const handleSelectPaletteQuestion = useCallback(
    (qIndex) => {
      if (onlyErrors && !questionsRef.current[qIndex]?.has_error) {
        setOnlyErrors(false);
      }
      if (reviewSearch.trim()) {
        setReviewSearch('');
      }
      handleJumpToEditor(qIndex);
      requestAnimationFrame(() => scrollLeftCardIntoView(qIndex, 'start'));
    },
    [onlyErrors, reviewSearch, handleJumpToEditor, scrollLeftCardIntoView],
  );

  const handleApplyBatchCategory = (catId) => {
    setBatchCatId(catId);
    setQuestions((prev) => {
      const next = prev.map((q) => ({ ...q, category_id: catId }));
      questionsRef.current = next;
      return next;
    });
    message.success('Đã áp dụng danh mục cho toàn bộ câu hỏi!');
  };

  const totalValid = questions.filter((q) => !q.has_error).length;
  const totalErrors = questions.length - totalValid;

  const filteredQuestionEntries = useMemo(() => {
    const query = reviewSearch.trim().toLowerCase();
    return questions
      .map((q, idx) => ({ q, idx }))
      .filter(({ q }) => {
        if (onlyErrors && !q.has_error) return false;
        if (!query) return true;
        const inStem = q.content?.toLowerCase().includes(query);
        const inOptions = (q.options || []).some((opt) =>
          opt.content?.toLowerCase().includes(query),
        );
        return Boolean(inStem || inOptions);
      });
  }, [questions, onlyErrors, reviewSearch]);

  const handleConfirmSave = async (examData = null) => {
    if (questions.length === 0) {
      message.error('Chưa có câu hỏi nào để lưu.');
      return;
    }
    if (totalErrors > 0) {
      message.error(`Còn ${totalErrors} câu hỏi bị lỗi cấu trúc. Vui lòng rà soát lại trước khi lưu!`);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        questions: questions.map((q) => ({
          content: q.content,
          difficulty: q.difficulty || 'remember',
          category_id: q.category_id || defaultCategoryId,
          explanation: q.explanation || null,
          options: q.options.map((o) => ({
            label: o.label,
            content: o.content,
            is_correct: o.is_correct,
          })),
        })),
        create_exam: examData || undefined,
      };

      const res = await api.post(`/teacher/imports/${importResult.import_id}/confirm`, payload);
      message.success(res.data.message);
      setIsExamModalOpen(false);
      resetReviewSession();
      fetchHistory();
    } catch (err) {
      const errors = Object.entries(err.response?.data?.errors || {})
        .filter(([key]) => /^questions\.\d+\.category_id$/.test(key)).flatMap(([, messages]) => messages);
      if (examData && errors.length) {
        examForm.setFields([{ name: 'subject_id', errors }]);
      }
      message.error(err.response?.data?.message || 'Có lỗi khi lưu câu hỏi.');
    } finally {
      setSaving(false);
    }
  };

  const renderHistoryActions = record => (
    <RecordActions menu={{ items: [
      ...(record.status === 'draft' ? [{
        key: 'resume', label: 'Tiếp tục chỉnh sửa', onClick: () => handleReopenDraft(record.id),
      }] : []),
      { key: 'delete', label: 'Xóa bản ghi', danger: true,
        onClick: () => Modal.confirm({
          title: 'Xóa bản ghi “' + record.original_filename + '”?', okText: 'Xóa', cancelText: 'Hủy',
          okButtonProps: { danger: true }, onOk: () => handleDeleteHistoryItem(record.id),
        }) },
    ] }}>
      <Button icon={<MoreOutlined />} aria-label={'Thao tác với ' + record.original_filename} />
    </RecordActions>
  );

  const historyColumns = [
    {
      title: 'Tên file',
      dataIndex: 'original_filename',
      key: 'original_filename',
      render: (name, item) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: item.file_type === 'docx' ? 'var(--brand-soft)' : 'var(--danger-soft)',
              color: item.file_type === 'docx' ? 'var(--brand-primary)' : 'var(--danger)',
              fontSize: 11,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {item.file_type === 'docx' ? 'W' : 'PDF'}
          </span>
          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{name}</span>
        </div>
      ),
    },
    {
      title: 'Ngày tải lên',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 160,
      render: (t) => (
        <span style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>
          {new Date(t).toLocaleString('vi-VN')}
        </span>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status) => {
        if (status === 'completed') {
          return <span className="app-pill app-pill--green">Hoàn tất</span>;
        }
        if (status === 'draft') {
          return <span className="app-pill app-pill--amber">Bản nháp</span>;
        }
        return <span className="app-pill app-pill--red">Lỗi</span>;
      },
    },
    {
      title: 'Số câu nhận dạng',
      key: 'parsed_count',
      width: 140,
      render: (_, item) => (
        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
          {item.status === 'completed'
            ? `Đã lưu (${item.questions_count || item.parsed_count} câu)`
            : `${item.parsed_count || 0} câu`}
        </span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 88,
      align: 'center',
      render: (_, record) => renderHistoryActions(record),
    },
  ];

  return (
    <div className={`teacher-page teacher-import${importResult ? ' is-reviewing' : ''}`}>
      <PageHeader
        title={importResult ? 'Rà soát đề thi sau khi bóc tách' : 'Bóc tách Word/PDF'}
        subtitle={
          importResult
            ? 'Đối chiếu và chọn đáp án ở khung trái hoặc chỉnh sửa trực tiếp nội dung đề thi ở khung phải.'
            : 'Tải lên file đề thi để hệ thống tự động nhận dạng và trích xuất câu hỏi.'
        }
        backText={importResult ? 'Quay lại tải file' : undefined}
        onBack={
          importResult
            ? () => {
                if (dirty) { setLeaveReview(true); return; }
                resetReviewSession();
                fetchHistory();
              }
            : undefined
        }
        extra={
          !importResult ? (
            <Button icon={<QuestionCircleOutlined />} onClick={() => setGuideOpen(true)}>
              Hướng dẫn định dạng
            </Button>
          ) : (
            <Space wrap>
              <span role="status">{savingDraft ? 'Đang lưu…' : draftFailed ? 'Lưu thất bại' : dirty ? 'Có thay đổi chưa lưu' : 'Đã lưu nháp'}</span>
              <Button icon={<SaveOutlined />} loading={savingDraft} disabled={saving} onClick={handleSaveDraftProgress}>
                Lưu bản nháp
              </Button>
              <Button
                type="primary"
                icon={<CheckCircleOutlined />}
                disabled={savingDraft || totalErrors > 0 || questions.length === 0}
                loading={saving}
                onClick={() => handleConfirmSave(null)}
              >
                Lưu vào Ngân hàng ({totalValid}/{questions.length})
              </Button>
              <Button
                type="primary"
                style={{ background: 'var(--success)', borderColor: 'var(--success)', color: 'var(--on-accent)' }}
                icon={<FormOutlined />}
                disabled={savingDraft || totalErrors > 0 || questions.length === 0}
                onClick={() => {
                  examForm.setFieldsValue({
                    title: importResult.original_filename.replace(/\.(docx|pdf)$/i, ''),
                    subject_id: categorySubjects.get(questions[0]?.category_id || defaultCategoryId) || subjects[0]?.id,
                    classroom_id: undefined,
                    duration_minutes: 45,
                    start_time: new Date().toISOString(),
                    end_time: new Date(Date.now() + 7 * 86400000).toISOString(),
                  });
                  setIsExamModalOpen(true);
                }}
              >
                Lưu &amp; Tạo đề thi cố định ngay
              </Button>
            </Space>
          )
        }
      />

      <Modal title="Rời bản nháp đang sửa?" open={leaveReview || blocker.state === 'blocked'}
        okText="Rời bản nháp" cancelText="Tiếp tục chỉnh sửa"
        onCancel={() => { setLeaveReview(false); if (blocker.state === 'blocked') blocker.reset(); }}
        onOk={() => {
          setLeaveReview(false);
          if (blocker.state === 'blocked') blocker.proceed();
          else { resetReviewSession(); fetchHistory(); }
        }}>
        Những thay đổi kể từ lần lưu gần nhất sẽ bị mất.
      </Modal>
      {metaError && <Alert type="error" title={metaError} action={<Button onClick={fetchMeta}>Thử lại</Button>} />}
      {!importResult ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <Card className="app-card upload-dropzone" variant="borderless">
            <Upload.Dragger
              disabled={uploading}
              accept=".docx,.pdf"
              beforeUpload={(file) => {
                handleUpload(file);
                return false;
              }}
              showUploadList={false}
              className="record-upload-target"
            >
              <div className="upload-dropzone-icon">
                <CloudUploadOutlined />
              </div>
              <h2
                style={{
                  fontSize: 17.5,
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  margin: '0 0 8px',
                }}
              >
                Kéo thả tệp Word hoặc PDF vào đây hoặc bấm để chọn
              </h2>
              <p className="kttn-exam-facts" style={{ justifyContent: 'center' }}>DOCX, PDF</p>
            </Upload.Dragger>

            <div style={{ marginTop: 14, textAlign: 'center' }}>
              <Button
                disabled={uploading}
                icon={<FileWordOutlined />}
                onClick={async () => {
                  try {
                    const response = await fetch('/storage/samples/de_thi_mau.docx');
                    if (!response.ok) throw new Error('Sample document unavailable');
                    const blob = await response.blob();
                    const file = new File([blob], 'de_thi_mau.docx', { type: blob.type });
                    handleUpload(file);
                  } catch {
                    message.error('Không tìm thấy file mẫu.');
                  }
                }}
              >
                Dùng tài liệu mẫu
              </Button>
            </div>
          </Card>

          <Card
            className="app-card kttn-import-history"
            variant="borderless"
            title="Lịch sử nhập"
            extra={
              <Button
                size="small"
                icon={<ReloadOutlined />}
                loading={historyLoading}
                onClick={fetchHistory}
              >
                Làm mới
              </Button>
            }
            styles={{ body: { padding: 0 } }}
          >
            <RecordTable error={historyError} onRetry={fetchHistory} headingKey="original_filename"
              mobileRender={(record, cell) => <>
                <div className="record-heading"><h3>{record.original_filename}</h3>
                  {renderHistoryActions(record)}
                </div>
                <div className="record-facts">{cell('status')}{cell('parsed_count')}</div>
                <p className="record-secondary">{cell('created_at')}</p>
              </>}
              className="app-table"
              dataSource={importHistory}
              columns={historyColumns}
              rowKey="id"
              loading={historyLoading}
              scroll={{ x: 640 }}
              tableLayout="fixed"
              pagination={{ pageSize: 8, hideOnSinglePage: true }}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="Chưa có file nào được bóc tách gần đây"
                  />
                ),
              }}
            />
          </Card>
        </div>
      ) : (
        <div>
          <Card className="app-card" variant="borderless" style={{ marginBottom: 16 }}>
            <div className="exam-review-summary-bar">
              <Space size={10} wrap>
                <span className="app-pill app-pill--slate">
                  Tổng cộng: {questions.length} câu hỏi
                </span>
                <span className="app-pill app-pill--green">
                  <CheckCircleOutlined /> Hợp lệ: {totalValid} câu
                </span>
                {totalErrors > 0 && (
                  <span className="app-pill app-pill--red">
                    <ExclamationCircleOutlined /> {totalErrors} câu cần sửa
                  </span>
                )}
                <Button
                  size="small"
                  type={onlyErrors ? 'primary' : 'default'}
                  onClick={() => setOnlyErrors((value) => !value)}
                  aria-pressed={onlyErrors}
                >
                  {onlyErrors ? 'Hiện tất cả câu hỏi' : 'Chỉ hiện câu cần sửa'}
                </Button>
              </Space>

              <Space className="app-toolbar" size={10} wrap>
                {importResult.file_url && (
                  <Button
                    icon={<EyeOutlined />}
                    onClick={() => setPreviewDrawerOpen(true)}
                  >
                    Xem file gốc
                  </Button>
                )}
                <span style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 500 }}>
                  Gán danh mục cho tất cả:
                </span>
                <Select
                  style={{ width: 220 }}
                  value={batchCatId}
                  onChange={handleApplyBatchCategory}
                  options={categoryOptions}
                />
                <Popconfirm
                  title="Xóa bản nháp này?"
                  description="Các chỉnh sửa trong bản nháp sẽ bị mất."
                  onConfirm={handleCancelDraft}
                  okText="Xóa bản nháp"
                  cancelText="Giữ lại"
                >
                  <Button danger icon={<DeleteOutlined />}>
                    Hủy &amp; Xóa nháp
                  </Button>
                </Popconfirm>
              </Space>
            </div>
          </Card>

          {questions.length > 0 && (
            <nav className="exam-review-palette" aria-label="Chọn nhanh câu hỏi">
              {questions.map((q, idx) => {
                const isActive = idx === activeQuestionIndex;
                const displayNum = q.question_number ?? idx + 1;
                return (
                  <button
                    key={q.temp_id || idx}
                    type="button"
                    className={`exam-review-palette-btn ${q.has_error ? 'has-error' : 'is-valid'}${
                      isActive ? ' is-active' : ''
                    }`}
                    title={
                      q.has_error
                        ? `Câu ${displayNum}: ${(q.errors || []).join(' ')}`
                        : `Câu ${displayNum}: Hợp lệ`
                    }
                    aria-label={`Đến câu ${displayNum}${q.has_error ? ' (cần sửa)' : ''}`}
                    aria-current={isActive ? 'true' : undefined}
                    onClick={() => handleSelectPaletteQuestion(idx)}
                  >
                    {displayNum}
                  </button>
                );
              })}
            </nav>
          )}

          <Row className="exam-review-grid" gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <Card
                className="app-card exam-review-panel-card exam-review-preview-panel"
                variant="borderless"
                title={
                  <Space size={8}>
                    <FileTextOutlined style={{ color: 'var(--brand-primary)' }} />
                    <span>
                      Hiển thị câu hỏi trên đề ({filteredQuestionEntries.length}/{questions.length} câu)
                    </span>
                  </Space>
                }
                extra={
                  <Input
                    className="exam-review-search"
                    size="small"
                    aria-label="Tìm nội dung hoặc đáp án"
                    placeholder="Tìm nội dung hoặc đáp án..."
                    prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
                    value={reviewSearch}
                    onChange={(e) => setReviewSearch(e.target.value)}
                    allowClear
                  />
                }
              >
                <div className="exam-review-questions-scroll">
                  {editorText.trim() !== '' && questions.length === 0 ? (
                    <Alert
                      type="warning"
                      showIcon
                      title="Chưa nhận diện được câu hỏi nào từ văn bản trong trình soạn thảo. Hãy bắt đầu mỗi câu bằng 'Câu 1:', 'Câu 1.' hoặc '1.' kèm các phương án A, B, C, D."
                      style={{ marginBottom: 12 }}
                    />
                  ) : filteredQuestionEntries.length === 0 ? (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description={
                        onlyErrors && totalErrors === 0
                          ? 'Không còn câu hỏi cần sửa lỗi.'
                          : questions.length === 0
                            ? 'Bấm "+ Thêm câu mới" ở trình soạn thảo bên phải để bắt đầu soạn câu hỏi.'
                            : 'Không tìm thấy câu hỏi phù hợp.'
                      }
                    />
                  ) : (
                    filteredQuestionEntries.map(({ q, idx: qIndex }) => (
                      <ExamReviewCard
                        key={q.temp_id || qIndex}
                        question={q}
                        qIndex={qIndex}
                        isActive={qIndex === activeQuestionIndex}
                        categoryOptions={categoryOptions}
                        onSelectCorrectOption={handleSelectCorrectOption}
                        onChangeField={handleQuestionMetaChange}
                        onJumpToEditor={handleJumpToEditor}
                        cardRef={(el) => {
                          if (el) questionCardRefs.current[qIndex] = el;
                          else delete questionCardRefs.current[qIndex];
                        }}
                      />
                    ))
                  )}
                </div>
              </Card>
            </Col>

            <Col xs={24} lg={12}>
              <Card
                className="app-card exam-review-panel-card exam-review-editor-panel"
                variant="borderless"
                title={
                  <Space size={8}>
                    <FormOutlined style={{ color: 'var(--brand-primary)' }} />
                    <span>Trình soạn thảo đề thi</span>
                  </Space>
                }
                extra={
                  <span className="exam-editor-sync-hint">
                    Đồng bộ 2 chiều thời gian thực
                  </span>
                }
              >
                <ExamTextEditor
                  ref={editorHandleRef}
                  value={editorText}
                  onChange={handleEditorChange}
                  onCursorChange={handleEditorCursorChange}
                  onNormalize={handleNormalizeEditor}
                  questionRanges={questionRanges}
                  activeQuestionIndex={activeQuestionIndex}
                  totalQuestions={questions.length}
                />
              </Card>
            </Col>
          </Row>
        </div>
      )}

      <Drawer
        title={
          <Space size={8}>
            {importResult?.file_type === 'docx' ? <FileWordOutlined /> : <FilePdfOutlined />}
            <span>Tài liệu gốc: {importResult?.original_filename || ''}</span>
          </Space>
        }
        open={previewDrawerOpen}
        onClose={() => setPreviewDrawerOpen(false)}
        size="min(780px, 94vw)"
        className="exam-review-source-drawer"
      >
        <Spin spinning={previewLoading}>
          {previewError ? (
            <Alert type="error" showIcon title={previewError} />
          ) : importResult?.file_type === 'pdf' ? (
            pdfPreviewUrl ? (
              <iframe
                src={pdfPreviewUrl}
                title="Xem trước tài liệu PDF gốc"
                className="exam-review-drawer-pdf"
              />
            ) : (
              <div style={{ minHeight: 240 }} />
            )
          ) : (
            <div ref={docxContainerRef} className="exam-review-drawer-docx" />
          )}
        </Spin>
      </Drawer>

      <Modal
        title="Hướng dẫn định dạng file Word / PDF chuẩn"
        open={guideOpen}
        onCancel={() => setGuideOpen(false)}
        footer={[
          <Button key="ok" type="primary" onClick={() => setGuideOpen(false)}>
            Đã hiểu
          </Button>,
        ]}
      >
        <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          <p>Để hệ thống bóc tách tự động chính xác nhất, tài liệu nên tuân thủ cấu trúc sau:</p>
          <ul style={{ paddingLeft: 18, margin: '8px 0 12px' }}>
            <li>
              Mỗi câu hỏi bắt đầu bằng <code>Câu 1:</code> hoặc <code>Câu 1.</code>
            </li>
            <li>
              4 phương án bắt đầu trên dòng mới hoặc cách đều: <code>A.</code>, <code>B.</code>,{' '}
              <code>C.</code>, <code>D.</code>
            </li>
            <li>
              Đáp án đúng đánh dấu bằng dấu sao trước nhãn (<code>*A.</code>), gạch chân, tô màu đỏ,
              hoặc kèm <strong>Bảng đáp án</strong> ở cuối tài liệu.
            </li>
            <li>
              Công thức toán học hỗ trợ cú pháp KaTeX bọc trong <code>$...$</code>.
            </li>
          </ul>
        </div>
      </Modal>

      <Modal
        title="Tạo đề thi cố định từ bộ câu hỏi vừa bóc tách"
        forceRender
        open={isExamModalOpen}
        onCancel={() => setIsExamModalOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <Form
          form={examForm}
          layout="vertical"
          requiredMark={false}
          onFinish={(values) => {
            handleConfirmSave({
              title: values.title,
              subject_id: values.subject_id,
              classroom_id: values.classroom_id || null,
              duration_minutes: values.duration_minutes,
              start_time: values.start_time,
              end_time: values.end_time,
              review_mode: 'full_review',
            });
          }}
        >
          <Form.Item name="title" label="Tiêu đề kỳ thi" rules={[{ required: true }]}>
            <Input />
          </Form.Item>

          <Form.Item name="subject_id" label="Môn học" rules={[{ required: true }]}>
            <Select
              onChange={(nextSubjectId) => {
                const selectedClassId = examForm.getFieldValue('classroom_id');
                if (selectedClassId) {
                  const matched = classrooms.find((c) => c.id === selectedClassId);
                  if (matched && matched.subject_id !== nextSubjectId) {
                    examForm.setFieldValue('classroom_id', undefined);
                  }
                }
              }}
              options={subjects.map((s) => ({ label: `${s.code} - ${s.name}`, value: s.id }))}
            />
          </Form.Item>

          {mismatchedQuestions.length > 0 && (
            <Alert type="error" showIcon role="alert"
              title={`Câu số ${mismatchedQuestions.join(', ')} cần có chuyên đề thuộc môn đã chọn.`}
              description="Chọn lại môn hoặc đóng cửa sổ này để sửa chuyên đề của các câu trong bản nháp."
            />
          )}

          <Form.Item name="classroom_id" label="Giao cho lớp học (tùy chọn)">
            <Select
              allowClear
              placeholder="Chọn lớp học nhận đề"
              options={classrooms
                .filter((c) => !modalSubjectId || c.subject_id === modalSubjectId)
                .map((c) => ({
                  label: `${c.name} (${c.class_code})`,
                  value: c.id,
                }))}
            />
          </Form.Item>

          <Row gutter={12}>
            <Col xs={24} sm={8}>
              <Form.Item name="duration_minutes" label="Thời gian (phút)" rules={[{ required: true }]}>
                <Input type="number" min={5} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="start_time" label="Bắt đầu" rules={[{ required: true }]}>
                <DateTimeField />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                name="end_time"
                label="Kết thúc"
                dependencies={['start_time']}
                rules={[
                  { required: true, message: 'Vui lòng chọn thời gian kết thúc.' },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      return !value || new Date(value) > new Date(getFieldValue('start_time'))
                        ? Promise.resolve()
                        : Promise.reject(
                            new Error('Thời gian kết thúc phải sau thời gian bắt đầu.')
                          );
                    },
                  }),
                ]}
              >
                <DateTimeField />
              </Form.Item>
            </Col>
          </Row>

          <div style={{ textAlign: 'right', marginTop: 16 }}>
            <Space>
              <Button onClick={() => setIsExamModalOpen(false)}>Hủy</Button>
              <Button type="primary" htmlType="submit" loading={saving} disabled={mismatchedQuestions.length > 0}>
                Xác nhận tạo đề thi
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
