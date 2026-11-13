import React, { useCallback, useEffect, useState, useRef } from 'react';
import {
  Upload,
  Button,
  Card,
  Row,
  Col,
  Tag,
  Select,
  Input,
  Space,
  Radio,
  Alert,
  Modal,
  Form,
  message,
  Typography,
  Divider,
} from 'antd';
import {
  UploadOutlined,
  FileWordOutlined,
  FilePdfOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  SaveOutlined,
  FormOutlined,
  DownloadOutlined,
  EditOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import { renderAsync } from 'docx-preview';

const { Title, Text, Paragraph } = Typography;

export default function ImportPage() {
  const [uploading, setUploading] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [importHistory, setImportHistory] = useState([]);

  // Batch category
  const [batchCatId, setBatchCatId] = useState(null);

  // Quick Fixed Exam modal
  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [examForm] = Form.useForm();
  const [saving, setSaving] = useState(false);

  // Docx preview container ref
  const docxContainerRef = useRef(null);

  const fetchMeta = useCallback(async () => {
    try {
      const [catRes, classRes, subRes] = await Promise.all([
        api.get('/teacher/categories'),
        api.get('/teacher/classrooms', { params: { all: true } }),
        api.get('/subjects', { params: { all: true } }),
      ]);
      setCategories(catRes.data);
      setClassrooms(classRes.data);
      setSubjects(subRes.data);

      if (catRes.data.length > 0) {
        setBatchCatId(catRes.data[0].id);
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await api.get('/teacher/imports');
      setImportHistory(res.data.data || []);
    } catch (err) {
      console.error(err);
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

  const handleCancelDraft = async () => {
    if (importResult?.import_id) {
      try {
        await api.delete(`/teacher/imports/${importResult.import_id}`);
      } catch {}
    }
    setImportResult(null);
    setQuestions([]);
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
      setImportResult(res.data);
      const firstCatId = categories[0]?.id || null;
      const loadedQs = (res.data.draft_questions || []).map((q) => ({
        ...q,
        category_id: q.category_id || firstCatId,
      }));
      setQuestions(loadedQs);
      message.success(`Đã mở lại bản nháp: ${res.data.original_filename}`);

      // If docx and file_url exists, render docx preview
      if (res.data.file_type === 'docx' && res.data.file_url) {
        setTimeout(async () => {
          if (docxContainerRef.current) {
            try {
              const fileRes = await fetch(res.data.file_url);
              const blob = await fileRes.blob();
              docxContainerRef.current.innerHTML = '';
              await renderAsync(blob, docxContainerRef.current);
            } catch (err) {
              console.error('Docx render error:', err);
            }
          }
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
    try {
      await api.put(`/teacher/imports/${importResult.import_id}/draft`, {
        questions,
      });
      message.success('Đã lưu tiến độ bản nháp!');
      fetchHistory();
    } catch {
      message.error('Không thể lưu bản nháp.');
    }
  };

  const handleUpload = async (file) => {
    const formData = new FormData();
    formData.append('file', file);

    setUploading(true);
    setImportResult(null);
    try {
      const res = await api.post('/teacher/imports/parse', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportResult(res.data);

      // Default all questions to first category if available
      const firstCatId = categories[0]?.id || null;
      const initialQs = (res.data.draft_questions || []).map((q) => ({
        ...q,
        category_id: firstCatId,
      }));
      setQuestions(initialQs);

      message.success(`Bóc tách thành công ${res.data.total_parsed} câu hỏi!`);

      // If docx, render preview
      if (res.data.file_type === 'docx' && res.data.file_url) {
        loadDocxPreview(res.data.file_url);
      }
    } catch (err) {
      message.error(err.response?.data?.message || 'Lỗi bóc tách file.');
    } finally {
      setUploading(false);
    }
  };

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

  // Update question locally
  const updateQuestion = (index, field, value) => {
    const updated = [...questions];
    updated[index][field] = value;

    // Re-validate errors
    const q = updated[index];
    const errors = [...(q.answer_key_errors || [])];
    if (!q.content || !q.content.trim()) errors.push('Nội dung câu hỏi bị trống.');
    const labels = (q.options || []).map((o) => o.label);
    const missing = ['A', 'B', 'C', 'D'].filter((label) => !labels.includes(label));
    if (missing.length) errors.push(`Thiếu phương án: ${missing.join(', ')}.`);
    [...new Set(labels)].forEach((label) => {
      const count = labels.filter((value) => value === label).length;
      if (count > 1) errors.push(`Nhãn phương án ${label} bị trùng (${count} lần).`);
    });
    (q.options || []).forEach((option) => {
      if (!option.content?.trim()) errors.push(`Nội dung phương án ${option.label} bị trống.`);
    });
    const correctCount = (q.options || []).filter((o) => o.is_correct).length;
    if (correctCount === 0) errors.push('Chưa xác định được đáp án đúng.');
    else if (correctCount > 1) errors.push(`Đáp án đúng xung đột hoặc có nhiều phương án được đánh dấu: ${q.options.filter((o) => o.is_correct).map((o) => o.label).join(', ')}.`);

    q.has_error = errors.length > 0;
    q.errors = errors;

    setQuestions(updated);
  };

  const handleSelectCorrectOption = (qIndex, optIndex) => {
    const updated = [...questions];
    const opts = updated[qIndex].options;
    opts.forEach((o, i) => {
      o.is_correct = i === optIndex;
    });
    updated[qIndex].answer_key_errors = [];
    updateQuestion(qIndex, 'options', opts);
  };

  const handleApplyBatchCategory = (catId) => {
    setBatchCatId(catId);
    setQuestions(questions.map((q) => ({ ...q, category_id: catId })));
    message.success('Đã áp dụng danh mục cho toàn bộ câu hỏi!');
  };

  const totalValid = questions.filter((q) => !q.has_error).length;
  const totalErrors = questions.length - totalValid;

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

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>Bóc tách đề thi tự động từ Word / PDF</Title>
          <Text type="secondary">Nhận diện cấu trúc văn bản (Regex), chia đôi màn hình vừa xem file vừa sửa lỗi</Text>
        </div>

        {importResult && (
          <Space>
            <Button
              icon={<SaveOutlined />}
              onClick={handleSaveDraftProgress}
            >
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
              style={{ background: '#52c41a' }}
              icon={<FormOutlined />}
              disabled={totalErrors > 0}
              onClick={() => {
                examForm.setFieldsValue({
                  title: importResult.original_filename.replace(/\.(docx|pdf)$/i, ''),
                  subject_id: subjects[0]?.id,
                  duration_minutes: 45,
                  start_time: new Date().toISOString().slice(0, 16),
                  end_time: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16),
                });
                setIsExamModalOpen(true);
              }}
            >
              Lưu & Tạo đề thi cố định ngay
            </Button>
          </Space>
        )}
      </div>

      {!importResult ? (
        <Card style={{ textAlign: 'center', padding: '40px 20px', borderRadius: 12 }}>
          <Upload.Dragger
            accept=".docx,.pdf"
            beforeUpload={(file) => {
              handleUpload(file);
              return false;
            }}
            showUploadList={false}
            style={{ padding: 40 }}
          >
            <p className="ant-upload-drag-icon">
              <FileWordOutlined style={{ fontSize: 56, color: '#1677ff' }} />
            </p>
            <Title level={4}>Kéo thả hoặc bấm để tải lên file đề thi Word (.docx) hoặc PDF (.pdf)</Title>
            <Paragraph type="secondary">
              Hệ thống tự động nhận dạng: <code>Câu 1:</code>, <code>A. B. C. D.</code>, dấu sao <code>*A.</code> hoặc gạch chân / chữ đỏ làm đáp án đúng, hoặc bảng đáp án cuối bài.
            </Paragraph>
            <Button type="primary" size="large" icon={<UploadOutlined />} loading={uploading}>
              Chọn file từ máy tính
            </Button>
          </Upload.Dragger>

          <Divider plain><Text type="secondary">Hoặc thử nghiệm nhanh với dữ liệu mẫu</Text></Divider>
          <Button
            type="dashed"
            icon={<DownloadOutlined />}
            onClick={async () => {
              try {
                const response = await fetch('/storage/samples/de_thi_mau.docx');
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

          {importHistory.length > 0 && (
            <div style={{ marginTop: 32, textAlign: 'left' }}>
              <Divider plain><Text strong>Lịch sử các file đã bóc tách gần đây</Text></Divider>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {importHistory.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 12px',
                      background: '#fafafa',
                      borderRadius: 6,
                      border: '1px solid #f0f0f0',
                    }}
                  >
                    <Space>
                      {item.file_type === 'docx' ? <FileWordOutlined style={{ color: '#1677ff' }} /> : <FilePdfOutlined style={{ color: '#ff4d4f' }} />}
                      <b>{item.original_filename}</b>
                      <Tag color={item.status === 'completed' ? 'success' : item.status === 'draft' ? 'warning' : 'error'}>
                        {item.status === 'completed' ? `Đã lưu (${item.questions_count || item.parsed_count} câu)` : item.status === 'draft' ? 'Bản nháp' : 'Lỗi'}
                      </Tag>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {new Date(item.created_at).toLocaleString('vi-VN')}
                      </Text>
                    </Space>
                    <Space>
                      {item.status === 'draft' && (
                        <Button
                          size="small"
                          type="primary"
                          ghost
                          icon={<EditOutlined />}
                          onClick={() => handleReopenDraft(item.id)}
                        >
                          Mở lại bản nháp
                        </Button>
                      )}
                      <Button size="small" danger type="text" onClick={() => handleDeleteHistoryItem(item.id)}>
                        Xóa
                      </Button>
                    </Space>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      ) : (
        <div>
          {/* Top Control Bar */}
          <Card size="small" style={{ marginBottom: 16, background: '#fafafa' }}>
            <Row align="middle" justify="space-between">
              <Col>
                <Space size="large">
                  <span>
                    Tổng cộng: <b>{questions.length} câu hỏi</b>
                  </span>
                  <span>
                    Hợp lệ: <b style={{ color: '#52c41a' }}>{totalValid} câu</b>
                  </span>
                  {totalErrors > 0 && (
                    <Tag color="error" icon={<ExclamationCircleOutlined />}>
                      {totalErrors} câu cần sửa lỗi
                    </Tag>
                  )}
                </Space>
              </Col>
              <Col>
                <Space>
                  <span>Gán danh mục cho tất cả:</span>
                  <Select
                    style={{ width: 240 }}
                    value={batchCatId}
                    onChange={handleApplyBatchCategory}
                    options={flattenCategories(categories)}
                  />
                  <Button danger onClick={handleCancelDraft}>Hủy & Xóa nháp</Button>
                </Space>
              </Col>
            </Row>
          </Card>

          {/* Split-Screen: Left File Viewer | Right Editable Question Cards */}
          <Row gutter={16}>
            {/* Left Column: Original Document */}
            <Col xs={24} md={11}>
              <Card
                title={
                  <Space>
                    {importResult.file_type === 'docx' ? <FileWordOutlined /> : <FilePdfOutlined />}
                    <span>Bản xem trước file gốc ({importResult.original_filename})</span>
                  </Space>
                }
                style={{ height: 'calc(100vh - 240px)', overflowY: 'auto' }}
              >
                {importResult.file_type === 'pdf' ? (
                  <iframe
                    src={importResult.file_url}
                    title="PDF Preview"
                    style={{ width: '100%', height: 'calc(100vh - 300px)', border: 'none' }}
                  />
                ) : (
                  <div
                    ref={docxContainerRef}
                    style={{ background: '#fff', padding: 16, minHeight: 400 }}
                  />
                )}
              </Card>
            </Col>

            {/* Right Column: Question Cards */}
            <Col xs={24} md={13}>
              <div style={{ height: 'calc(100vh - 240px)', overflowY: 'auto', paddingRight: 8 }}>
                {questions.map((q, qIndex) => (
                  <Card
                    key={q.temp_id || qIndex}
                    size="small"
                    style={{
                      marginBottom: 16,
                      border: q.has_error ? '2px solid #ff4d4f' : '1px solid #d9d9d9',
                      borderRadius: 8,
                    }}
                    title={
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Space>
                          <span style={{ fontWeight: 'bold' }}>Câu {qIndex + 1}</span>
                          {q.source_page != null && <Tag color="blue">Trang {q.source_page}</Tag>}
                          {q.has_error ? (
                            <Tag color="red">Lỗi cú pháp</Tag>
                          ) : (
                            <Tag color="green">Hợp lệ</Tag>
                          )}
                        </Space>
                        <Space>
                          <Select
                            size="small"
                            style={{ width: 140 }}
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
                            style={{ width: 160 }}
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
                        message={q.errors.join(' | ')}
                        style={{ marginBottom: 12 }}
                      />
                    )}

                    <Input.TextArea
                      rows={3}
                      value={q.content}
                      onChange={(e) => updateQuestion(qIndex, 'content', e.target.value)}
                      style={{ marginBottom: 12 }}
                    />

                    <div style={{ marginBottom: 8 }}>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        Chọn nút tròn trước phương án để xác định đáp án đúng:
                      </Text>
                    </div>

                    {(q.options || []).map((opt, optIndex) => (
                      <div
                        key={opt.label || optIndex}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          marginBottom: 8,
                          background: opt.is_correct ? '#f6ffed' : 'transparent',
                          padding: '4px 8px',
                          borderRadius: 4,
                        }}
                      >
                        <Radio
                          checked={opt.is_correct}
                          onChange={() => handleSelectCorrectOption(qIndex, optIndex)}
                          style={{ marginRight: 8 }}
                        />
                        <b style={{ width: 24 }}>{opt.label}.</b>
                        <Input
                          size="small"
                          value={opt.content}
                          onChange={(e) => {
                            const newOpts = [...q.options];
                            newOpts[optIndex].content = e.target.value;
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
            </Col>
          </Row>
        </div>
      )}

      {/* Modal Quick Create Fixed Exam */}
      <Modal
        title="Tạo đề thi cố định từ bộ câu hỏi vừa bóc tách"
        open={isExamModalOpen}
        onCancel={() => setIsExamModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form
          form={examForm}
          layout="vertical"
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
            <Select options={subjects.map((s) => ({ label: `${s.code} - ${s.name}`, value: s.id }))} />
          </Form.Item>

          <Form.Item name="classroom_id" label="Giao cho lớp học (tùy chọn)">
            <Select
              allowClear
              placeholder="Chọn lớp học nhận đề"
              options={classrooms.map((c) => ({ label: `${c.name} (${c.class_code})`, value: c.id }))}
            />
          </Form.Item>

          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="duration_minutes" label="Thời gian (phút)" rules={[{ required: true }]}>
                <Input type="number" min={5} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="start_time" label="Bắt đầu" rules={[{ required: true }]}>
                <Input type="datetime-local" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="end_time" label="Kết thúc" rules={[{ required: true }]}>
                <Input type="datetime-local" />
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

