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
  Radio,
  Alert,
  Modal,
  Form,
  Table,
  Empty,
  message,
  Popconfirm,
} from 'antd';
import {
  CloudUploadOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  FilePdfOutlined,
  FileWordOutlined,
  FolderOpenOutlined,
  FormOutlined,
  QuestionCircleOutlined,
  ReloadOutlined,
  SaveOutlined,
  SearchOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import { renderAsync } from 'docx-preview';
import PageHeader from '../../components/PageHeader';
import MathContent from '../../components/MathContent';
import DateTimeField from '../../components/DateTimeField';

export default function ImportPage() {
  const [uploading, setUploading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [reviewSearch, setReviewSearch] = useState('');
  const [categories, setCategories] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [importHistory, setImportHistory] = useState([]);

  const [batchCatId, setBatchCatId] = useState(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [examForm] = Form.useForm();
  const [saving, setSaving] = useState(false);

  const docxContainerRef = useRef(null);

  const fetchMeta = useCallback(async () => {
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
        setBatchCatId(catRes.data[0].id);
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await api.get('/teacher/imports');
      setImportHistory(res.data.data || []);
    } catch (err) {
      console.error(err);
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

  const flattenCategories = (items, prefix = '') =>
    items.flatMap((c) => [
      { label: `${prefix}${c.name}`, value: c.id },
      ...flattenCategories(c.children_recursive || c.children || [], `${prefix}-- `),
    ]);

  const loadDocxPreview = async (url) => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      if (docxContainerRef.current) {
        docxContainerRef.current.innerHTML = '';
        await renderAsync(blob, docxContainerRef.current);
      }
    } catch (e) {
      console.error('Docx preview error:', e);
    }
  };

  const handleCancelDraft = async () => {
    if (importResult?.import_id) {
      try {
        await api.delete(`/teacher/imports/${importResult.import_id}`);
      } catch (error) {
        message.error(error.response?.data?.message || 'Không thể xóa bản nháp. Vui lòng thử lại.');
        return;
      }
    }
    setImportResult(null);
    setQuestions([]);
    setOnlyErrors(false);
    setReviewSearch('');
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
      setOnlyErrors(false);
      setReviewSearch('');
      setImportResult(res.data);
      const firstCatId = categories[0]?.id || null;
      const loadedQs = (res.data.draft_questions || []).map((q) => ({
        ...q,
        category_id: q.category_id || firstCatId,
      }));
      setQuestions(loadedQs);
      message.success(`Đã mở lại bản nháp: ${res.data.original_filename}`);

      if (res.data.file_type === 'docx' && res.data.file_url) {
        setTimeout(() => {
          loadDocxPreview(res.data.file_url);
        }, 300);
      }
    } catch {
      message.error('Không thể mở bản nháp.');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveDraftProgress = async () => {
    if (!importResult?.import_id) return;
    setSavingDraft(true);
    try {
      await api.put(`/teacher/imports/${importResult.import_id}/draft`, {
        questions,
      });
      message.success('Đã lưu tiến độ bản nháp!');
      fetchHistory();
    } catch {
      message.error('Không thể lưu bản nháp.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleUpload = async (file) => {
    const formData = new FormData();
    formData.append('file', file);

    setUploading(true);
    setOnlyErrors(false);
    setReviewSearch('');
    setImportResult(null);
    try {
      const res = await api.post('/teacher/imports/parse', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportResult(res.data);

      const firstCatId = categories[0]?.id || null;
      const initialQs = (res.data.draft_questions || []).map((q) => ({
        ...q,
        category_id: firstCatId,
      }));
      setQuestions(initialQs);

      message.success(`Bóc tách thành công ${res.data.total_parsed} câu hỏi!`);

      if (res.data.file_type === 'docx' && res.data.file_url) {
        setTimeout(() => {
          loadDocxPreview(res.data.file_url);
        }, 150);
      }
    } catch (err) {
      message.error(err.response?.data?.message || 'Lỗi bóc tách file.');
    } finally {
      setUploading(false);
    }
  };

  const updateQuestion = (index, field, value, overrides = {}) => {
    const q = { ...questions[index], ...overrides, [field]: value };
    const updated = questions.map((question, questionIndex) =>
      questionIndex === index ? q : question
    );
    const errors = [...(q.answer_key_errors || [])];
    if (!q.content || !q.content.trim()) errors.push('Nội dung câu hỏi bị trống.');
    const labels = (q.options || []).map((o) => o.label);
    const missing = ['A', 'B', 'C', 'D'].filter((label) => !labels.includes(label));
    if (missing.length) errors.push(`Thiếu phương án: ${missing.join(', ')}.`);
    [...new Set(labels)].forEach((label) => {
      const count = labels.filter((valueItem) => valueItem === label).length;
      if (count > 1) errors.push(`Nhãn phương án ${label} bị trùng (${count} lần).`);
    });
    (q.options || []).forEach((option) => {
      if (!option.content?.trim()) errors.push(`Nội dung phương án ${option.label} bị trống.`);
    });
    const correctCount = (q.options || []).filter((o) => o.is_correct).length;
    if (correctCount === 0) errors.push('Chưa xác định được đáp án đúng.');
    else if (correctCount > 1) {
      errors.push(
        `Đáp án đúng xung đột hoặc có nhiều phương án được đánh dấu: ${q.options
          .filter((o) => o.is_correct)
          .map((o) => o.label)
          .join(', ')}.`
      );
    }

    q.has_error = errors.length > 0;
    q.errors = errors;

    setQuestions(updated);
  };

  const handleSelectCorrectOption = (qIndex, optIndex) => {
    const opts = questions[qIndex].options.map((option, index) => ({
      ...option,
      is_correct: index === optIndex,
    }));
    updateQuestion(qIndex, 'options', opts, { answer_key_errors: [] });
  };

  const handleApplyBatchCategory = (catId) => {
    setBatchCatId(catId);
    setQuestions(questions.map((q) => ({ ...q, category_id: catId })));
    message.success('Đã áp dụng danh mục cho toàn bộ câu hỏi!');
  };

  const totalValid = questions.filter((q) => !q.has_error).length;
  const totalErrors = questions.length - totalValid;

  const filteredQuestionEntries = useMemo(() => {
    const query = reviewSearch.trim().toLowerCase();
    return questions
      .map((q, idx) => ({ q, idx }))
      .filter(({ q }) => (!onlyErrors || q.has_error) && (!query || q.content?.toLowerCase().includes(query)));
  }, [questions, onlyErrors, reviewSearch]);

  const handleConfirmSave = async (examData = null) => {
    if (totalErrors > 0) {
      message.error(`Còn ${totalErrors} câu hỏi bị lỗi cấu trúc. Vui lòng rà soát lại trước khi lưu!`);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        questions: questions.map((q) => ({
          content: q.content,
          difficulty: q.difficulty,
          category_id: q.category_id,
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
      setImportResult(null);
      setQuestions([]);
      fetchHistory();
    } catch (err) {
      message.error(err.response?.data?.message || 'Có lỗi khi lưu câu hỏi.');
    } finally {
      setSaving(false);
    }
  };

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
              background: item.file_type === 'docx' ? '#e0edff' : '#fee2e2',
              color: item.file_type === 'docx' ? '#2269eb' : '#dc2626',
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
      width: 175,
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
      width: 140,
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
      width: 170,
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
      width: 195,
      align: 'right',
      render: (_, item) => (
        <Space size={6}>
          {item.status === 'draft' && (
            <Button
              size="small"
              className="pill-btn pill-btn--blue"
              icon={<FolderOpenOutlined />}
              onClick={() => handleReopenDraft(item.id)}
            >
              Mở lại bản nháp
            </Button>
          )}
          <Popconfirm
            title="Xóa bản ghi bóc tách này?"
            onConfirm={() => handleDeleteHistoryItem(item.id)}
            okText="Xóa"
            cancelText="Hủy"
          >
            <Button
              size="small"
              className="pill-btn pill-btn--red"
              icon={<DeleteOutlined />}
              aria-label="Xóa bản ghi"
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className={`teacher-page teacher-import${importResult ? ' is-reviewing' : ''}`}>
      <PageHeader
        title={importResult ? 'Rà soát đề thi sau khi bóc tách' : 'Bóc tách Đề thi từ file Word/PDF'}
        subtitle={
          importResult
            ? 'Kiểm tra nội dung, sửa các câu hỏi có lỗi và lưu vào ngân hàng câu hỏi hoặc tạo đề thi cố định.'
            : 'Tải lên file đề thi để hệ thống tự động nhận dạng và trích xuất câu hỏi.'
        }
        backText={importResult ? 'Quay lại tải file' : undefined}
        onBack={
          importResult
            ? () => {
                setImportResult(null);
                setQuestions([]);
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
              <Button icon={<SaveOutlined />} loading={savingDraft} onClick={handleSaveDraftProgress}>
                Lưu bản nháp
              </Button>
              <Button
                type="primary"
                icon={<CheckCircleOutlined />}
                disabled={totalErrors > 0}
                loading={saving}
                onClick={() => handleConfirmSave(null)}
              >
                Lưu vào Ngân hàng ({totalValid}/{questions.length})
              </Button>
              <Button
                type="primary"
                style={{ background: '#16a34a', borderColor: '#16a34a' }}
                icon={<FormOutlined />}
                disabled={totalErrors > 0}
                onClick={() => {
                  examForm.setFieldsValue({
                    title: importResult.original_filename.replace(/\.(docx|pdf)$/i, ''),
                    subject_id: subjects[0]?.id,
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

      {!importResult ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="teacher-upload-layout">
          <Card className="app-card upload-dropzone" variant="borderless">
            <Upload.Dragger
              disabled={uploading}
              accept=".docx,.pdf"
              beforeUpload={(file) => {
                handleUpload(file);
                return false;
              }}
              showUploadList={false}
              style={{ padding: '26px 16px' }}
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
                Kéo thả hoặc bấm để tải lên file đề thi Word (.docx) hoặc PDF (.pdf)
              </h2>
              <p
                style={{
                  fontSize: 13,
                  color: 'var(--text-muted)',
                  maxWidth: 620,
                  margin: '0 auto 20px',
                  lineHeight: 1.55,
                }}
              >
                Hệ thống tự động nhận dạng Câu 1, A. B. C. D., dấu sao *A. hoặc gạch chân / chữ đỏ
                làm đáp án đúng, hoặc bảng đáp án cuối bài.
              </p>
              <Button type="primary" size="large" loading={uploading} style={{ minWidth: 215 }}>
                Chọn file từ máy tính
              </Button>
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
                Nạp file Word mẫu (de_thi_mau.docx)
              </Button>
            </div>
          </Card>
          <aside className="teacher-import-art" aria-hidden="true">
            <div className="teacher-document-art">
              <span className="teacher-document-format">DOCX / PDF</span>
              <i /><i /><i /><i />
              <span className="teacher-document-check"><CheckCircleOutlined /></span>
            </div>
            <div className="teacher-art-book">KNOWLEDGE</div>
            <div className="teacher-art-book teacher-art-book--second">PRACTICE</div>
          </aside>
          </div>

          <Card
            className="app-card"
            variant="borderless"
            title="Lịch sử bóc tách đề thi"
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
            <Table
              className="app-table"
              dataSource={importHistory}
              columns={historyColumns}
              rowKey="id"
              loading={historyLoading}
              scroll={{ x: 'max-content' }}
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
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <Space size={12} wrap>
                <span className="app-pill app-pill--slate">
                  Tổng cộng: {questions.length} câu hỏi
                </span>
                <span className="app-pill app-pill--green">
                  <CheckCircleOutlined /> Hợp lệ: {totalValid} câu
                </span>
                {totalErrors > 0 && (
                  <span className="app-pill app-pill--red">
                    <ExclamationCircleOutlined /> {totalErrors} câu cần sửa lỗi
                  </span>
                )}
                <Button
                  type={onlyErrors ? 'primary' : 'default'}
                  onClick={() => setOnlyErrors((value) => !value)}
                  aria-pressed={onlyErrors}
                >
                  {onlyErrors ? 'Hiện tất cả câu hỏi' : 'Chỉ hiện câu cần sửa'}
                </Button>
              </Space>

              <Space className="app-toolbar" wrap>
                <span style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 500 }}>
                  Gán danh mục cho tất cả:
                </span>
                <Select
                  style={{ width: 230 }}
                  value={batchCatId}
                  onChange={handleApplyBatchCategory}
                  options={flattenCategories(categories)}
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

          <Row className="teacher-import-review" gutter={[16, 16]}>
            <Col xs={24} lg={11}>
              <Card
                className="app-card import-preview"
                variant="borderless"
                title={
                  <Space>
                    {importResult.file_type === 'docx' ? <FileWordOutlined /> : <FilePdfOutlined />}
                    <span>Xem trước tài liệu gốc ({importResult.original_filename})</span>
                  </Space>
                }
              >
                {importResult.file_type === 'pdf' ? (
                  <iframe
                    src={importResult.file_url}
                    title="Xem trước tài liệu PDF gốc"
                    style={{ width: '100%', border: 'none' }}
                  />
                ) : (
                  <div
                    ref={docxContainerRef}
                    style={{ background: '#ffffff', padding: 12, minHeight: 400 }}
                  />
                )}
              </Card>
            </Col>

            <Col xs={24} lg={13}>
              <Card
                className="app-card"
                variant="borderless"
                title={`Danh sách câu hỏi (${questions.length} câu)`}
                extra={
                  <Input
                    size="small"
                    placeholder="Tìm theo nội dung câu hỏi..."
                    prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                    value={reviewSearch}
                    onChange={(e) => setReviewSearch(e.target.value)}
                    allowClear
                    style={{ width: 220 }}
                  />
                }
                style={{ marginBottom: 14 }}
              >
                <div className="import-questions">
                  {filteredQuestionEntries.length === 0 && (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description={
                        onlyErrors && totalErrors === 0
                          ? 'Không còn câu hỏi cần sửa lỗi.'
                          : 'Không tìm thấy câu hỏi phù hợp.'
                      }
                    />
                  )}
                  {filteredQuestionEntries.map(({ q, idx: qIndex }) => (
                    <Card
                      key={q.temp_id || qIndex}
                      size="small"
                      className="app-card"
                      style={{
                        marginBottom: 14,
                        borderColor: q.has_error ? '#dc2626' : 'var(--border-color)',
                        borderWidth: q.has_error ? 1.5 : 1,
                      }}
                      title={
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 8,
                          }}
                        >
                          <Space size={8} wrap>
                            <strong style={{ color: 'var(--text-primary)' }}>
                              Câu {qIndex + 1}
                            </strong>
                            {q.source_page != null && (
                              <span className="app-pill app-pill--blue">
                                Trang {q.source_page}
                              </span>
                            )}
                            {q.has_error ? (
                              <span className="app-pill app-pill--red">Lỗi cú pháp</span>
                            ) : (
                              <span className="app-pill app-pill--green">Hợp lệ</span>
                            )}
                          </Space>
                          <Space className="app-toolbar" size={8} wrap>
                            <Select
                              size="small"
                              style={{ width: 135 }}
                              value={q.difficulty}
                              onChange={(val) => updateQuestion(qIndex, 'difficulty', val)}
                              options={[
                                { label: 'Nhận biết', value: 'remember' },
                                { label: 'Thông hiểu', value: 'understand' },
                                { label: 'Vận dụng', value: 'apply' },
                                { label: 'Vận dụng cao', value: 'high_apply' },
                              ]}
                            />
                            <Select
                              size="small"
                              style={{ width: 165 }}
                              value={q.category_id}
                              onChange={(val) => updateQuestion(qIndex, 'category_id', val)}
                              options={flattenCategories(categories)}
                            />
                          </Space>
                        </div>
                      }
                    >
                      {q.has_error && (
                        <Alert
                          type="error"
                          showIcon
                          title={(q.errors || []).join(' | ')}
                          style={{ marginBottom: 12 }}
                        />
                      )}

                      <Input.TextArea
                        rows={3}
                        value={q.content}
                        onChange={(e) => updateQuestion(qIndex, 'content', e.target.value)}
                        style={{ marginBottom: 10 }}
                      />

                      <div className="question-preview">
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: 'var(--text-muted)',
                            marginBottom: 6,
                          }}
                        >
                          Xem trước hiển thị
                        </div>
                        <MathContent content={q.content} />
                        {(q.options || []).map((option, index) => (
                          <div key={index}>
                            <strong>{option.label}. </strong>
                            <MathContent content={option.content} />
                          </div>
                        ))}
                        {q.explanation && (
                          <div className="explanation-box">
                            <strong>Lời giải: </strong>
                            <MathContent content={q.explanation} />
                          </div>
                        )}
                      </div>

                      <div style={{ marginBottom: 8, fontSize: 12, color: 'var(--text-muted)' }}>
                        Chọn nút tròn trước phương án để xác định đáp án đúng:
                      </div>

                      {(q.options || []).map((opt, optIndex) => (
                        <div
                          key={opt.label || optIndex}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            marginBottom: 8,
                            background: opt.is_correct ? '#ecfdf5' : '#ffffff',
                            border: opt.is_correct
                              ? '1px solid #86efac'
                              : '1px solid var(--border-color)',
                            padding: '5px 10px',
                            borderRadius: 8,
                          }}
                        >
                          <Radio
                            checked={opt.is_correct}
                            onChange={() => handleSelectCorrectOption(qIndex, optIndex)}
                            style={{ marginRight: 8 }}
                          />
                          <strong style={{ width: 24 }}>{opt.label}.</strong>
                          <Input
                            size="small"
                            value={opt.content}
                            onChange={(e) => {
                              const newOpts = q.options.map((option, index) =>
                                index === optIndex
                                  ? { ...option, content: e.target.value }
                                  : option
                              );
                              updateQuestion(qIndex, 'options', newOpts);
                            }}
                          />
                        </div>
                      ))}

                      <div style={{ marginTop: 8 }}>
                        <Input
                          size="small"
                          placeholder="Lời giải / Giải thích chi tiết..."
                          value={q.explanation || ''}
                          onChange={(e) => updateQuestion(qIndex, 'explanation', e.target.value)}
                        />
                      </div>
                    </Card>
                  ))}
                </div>
              </Card>
            </Col>
          </Row>
        </div>
      )}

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
              options={subjects.map((s) => ({ label: `${s.code} - ${s.name}`, value: s.id }))}
            />
          </Form.Item>

          <Form.Item name="classroom_id" label="Giao cho lớp học (tùy chọn)">
            <Select
              allowClear
              placeholder="Chọn lớp học nhận đề"
              options={classrooms.map((c) => ({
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
              <Button type="primary" htmlType="submit" loading={saving}>
                Xác nhận tạo đề thi
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
