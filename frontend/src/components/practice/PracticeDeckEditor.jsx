import { useMemo, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Col,
  Empty,
  Input,
  Modal,
  Popconfirm,
  Radio,
  Row,
  Space,
  Tooltip,
  message,
} from 'antd';
import {
  ArrowDownOutlined,
  CheckCircleFilled,
  CheckCircleOutlined,
  CheckOutlined,
  DeleteOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  FormOutlined,
  KeyOutlined,
  PlusOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import MathContent from '../MathContent';
import ExamTextEditor from '../import/ExamTextEditor';
import { findQuestionIndexAtOffset } from '../../utils/examTextParser';
import { parsePracticeExam, serializePracticeExam } from '../../utils/practiceExamText';
import {
  applyQuickAnswerKeys,
  createEmptyPracticeQuestion,
  getNextOptionLabel,
  parseQuickAnswerKeys,
  selectCorrectOption,
  validatePracticeQuestion,
} from '../../utils/practiceDeckUtils';

export default function PracticeDeckEditor({
  mode = 'create',
  title,
  description,
  originalFilename,
  questions,
  draftText,
  titleError,
  saving,
  onTitleChange,
  onDescriptionChange,
  onQuestionsChange,
  onTextChange,
  onCancel,
  onSave,
}) {
  const [filterMode, setFilterMode] = useState('all');
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const [editingQuestionIdx, setEditingQuestionIdx] = useState(null);
  const [quickKeyOpen, setQuickKeyOpen] = useState(false);
  const [quickKeyText, setQuickKeyText] = useState('');

  const cardRefs = useRef({});
  const textPanelRef = useRef(null);
  const textEditorRef = useRef(null);
  const ranges = draftText.ranges ?? [];

  const validations = useMemo(
    () => questions.map((q) => validatePracticeQuestion(q)),
    [questions],
  );

  const validCount = useMemo(
    () => validations.filter((v) => v.valid).length,
    [validations],
  );
  const incompleteCount = questions.length - validCount;
  const allReady = !draftText.error && questions.length > 0 && incompleteCount === 0;

  const visibleEntries = useMemo(() => {
    return questions
      .map((q, idx) => ({ q, idx, validation: validations[idx] }))
      .filter(({ validation }) => (filterMode === 'incomplete' ? !validation.valid : true));
  }, [questions, validations, filterMode]);

  const parsedQuickKeys = useMemo(
    () => parseQuickAnswerKeys(quickKeyText, questions),
    [quickKeyText, questions],
  );

  const scrollToQuestion = (qIdx) => {
    setActiveQuestionIdx(qIdx);
    requestAnimationFrame(() => {
      const el = cardRefs.current[qIdx];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  };

  const handlePaletteSelect = (qIdx) => {
    if (filterMode === 'incomplete' && validations[qIdx]?.valid) {
      setFilterMode('all');
    }
    scrollToQuestion(qIdx);
  };

  const handleJumpToFirstIncomplete = () => {
    const firstIncompleteIdx = validations.findIndex((v) => !v.valid);
    if (firstIncompleteIdx !== -1) {
      scrollToQuestion(firstIncompleteIdx);
    }
  };

  const handleSelectCorrectOption = (qIdx, optIdx) => {
    setActiveQuestionIdx(qIdx);
    onQuestionsChange((prev) => selectCorrectOption(prev, qIdx, optIdx));
  };

  const handleUpdateQuestionField = (qIdx, field, value) => {
    onQuestionsChange((prev) =>
      prev.map((q, idx) => (idx === qIdx ? { ...q, [field]: value } : q)),
    );
  };

  const handleUpdateOptionField = (qIdx, optIdx, field, value) => {
    onQuestionsChange((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIdx) return q;
        return {
          ...q,
          options: (q.options || []).map((opt, oIdx) =>
            oIdx === optIdx
              ? {
                  ...opt,
                  [field]: field === 'label' ? String(value).toUpperCase() : value,
                }
              : opt,
          ),
        };
      }),
    );
  };

  const handleAddOption = (qIdx) => {
    onQuestionsChange((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIdx) return q;
        const currentOpts = q.options || [];
        if (currentOpts.length >= 6) return q;
        const nextLabel = getNextOptionLabel(currentOpts);
        return {
          ...q,
          options: [...currentOpts, { label: nextLabel, content: '', is_correct: false }],
        };
      }),
    );
  };

  const handleRemoveOption = (qIdx, optIdx) => {
    onQuestionsChange((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIdx) return q;
        if ((q.options || []).length <= 2) return q;
        return {
          ...q,
          options: q.options.filter((_, oIdx) => oIdx !== optIdx),
        };
      }),
    );
  };

  const handleAddQuestion = () => {
    const nextIdx = questions.length;
    onQuestionsChange((prev) => [...prev, createEmptyPracticeQuestion(prev.length)]);
    setFilterMode('all');
    setEditingQuestionIdx(nextIdx);
    scrollToQuestion(nextIdx);
  };

  const handleDeleteQuestion = (qIdx) => {
    if (questions.length <= 1) return;
    onQuestionsChange((prev) => prev.filter((_, idx) => idx !== qIdx));
    if (editingQuestionIdx === qIdx) {
      setEditingQuestionIdx(null);
    } else if (editingQuestionIdx !== null && editingQuestionIdx > qIdx) {
      setEditingQuestionIdx(editingQuestionIdx - 1);
    }
  };

  const handleApplyQuickKeys = () => {
    if (parsedQuickKeys.assignments.length === 0) {
      message.warning('Chưa có đáp án hợp lệ để áp dụng.');
      return;
    }
    onQuestionsChange((prev) => applyQuickAnswerKeys(prev, parsedQuickKeys.assignments));
    message.success(`Đã áp dụng đáp án đúng cho ${parsedQuickKeys.assignments.length} câu hỏi!`);
    setQuickKeyOpen(false);
    setQuickKeyText('');
  };

  const handleAttemptSave = () => {
    if (draftText.error) {
      message.warning(draftText.error);
      return;
    }

    if (!title.trim()) {
      onSave();
      return;
    }

    const firstInvalidIdx = validations.findIndex((v) => !v.valid);
    if (firstInvalidIdx !== -1) {
      const firstError = validations[firstInvalidIdx].errors[0];
      setFilterMode('all');
      scrollToQuestion(firstInvalidIdx);
      message.warning(
        `Còn ${incompleteCount} câu chưa hoàn tất (Câu ${firstInvalidIdx + 1}: ${firstError}). Vui lòng chọn đáp án đúng trước khi lưu!`,
      );
      return;
    }

    onSave();
  };

  return (
    <div>
      <div
        className={`soft-banner ${allReady ? 'soft-banner--green' : 'soft-banner--amber'}`}
        style={{
          marginBottom: 16,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>
            {allReady ? (
              <CheckCircleOutlined style={{ marginRight: 8 }} />
            ) : (
              <ExclamationCircleOutlined style={{ marginRight: 8 }} />
            )}
            {mode === 'edit'
              ? allReady
                ? `Sẵn sàng lưu thay đổi · ${validCount}/${questions.length} câu hỏi hợp lệ`
                : `Đang chỉnh sửa bộ đề · Đã có đáp án ${validCount}/${questions.length} câu`
              : allReady
                ? `Tài liệu đã sẵn sàng lưu · ${validCount}/${questions.length} câu hỏi có đáp án đúng`
                : `Đã bóc tách ${questions.length} câu hỏi · Đã chọn đáp án ${validCount}/${questions.length} câu`}
          </div>
          <div style={{ fontSize: 12.5, marginTop: 3 }}>
            {!allReady
              ? 'Bấm chọn trực tiếp phương án A, B, C, D bên dưới từng câu hoặc dùng "Nhập nhanh đáp án" để hoàn thiện trước khi lưu.'
              : originalFilename
                ? `Nguồn: ${originalFilename}`
                : 'Tất cả câu hỏi đã có đáp án đúng và sẵn sàng luyện tập.'}
          </div>
        </div>
        <Space wrap>
          <Button disabled={saving} onClick={onCancel}>
            Hủy bỏ
          </Button>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={saving}
            onClick={handleAttemptSave}
          >
            {mode === 'edit'
              ? 'Lưu thay đổi'
              : allReady
                ? 'Lưu thành bộ đề ôn tập'
                : `Lưu bộ đề (${validCount}/${questions.length})`}
          </Button>
        </Space>
      </div>

      <Row gutter={[16, 12]} style={{ marginBottom: 16 }}>
        <Col xs={24} md={14}>
          <label htmlFor="practice-deck-title" className="student-field-label">
            Tiêu đề bộ đề ôn tập <span style={{ color: 'var(--danger)' }}>*</span>
          </label>
          <Input
            id="practice-deck-title"
            placeholder="Nhập tiêu đề bộ đề ôn tập..."
            value={title}
            status={titleError ? 'error' : ''}
            onChange={(e) => onTitleChange(e.target.value)}
          />
          {titleError ? (
            <div style={{ color: 'var(--danger)', fontSize: 12, marginTop: 4 }}>{titleError}</div>
          ) : null}
        </Col>
        <Col xs={24} md={10}>
          <label htmlFor="practice-deck-description" className="student-field-label">
            Ghi chú thêm (tùy chọn)
          </label>
          <Input
            id="practice-deck-description"
            placeholder="Ghi chú ngắn..."
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
          />
        </Col>
      </Row>

      <div className="practice-editor-layout" inert={saving}>
        <section ref={textPanelRef} className="practice-text-editor" aria-label="Trình soạn thảo đề ôn tập">
          <h3>Trình soạn thảo đề ôn tập</h3>
          {draftText.error && <Alert type="error" showIcon title={draftText.error} />}
          <ExamTextEditor
            ref={textEditorRef}
            practice
            value={draftText.text}
            questionRanges={ranges}
            totalQuestions={ranges.length}
            activeQuestionIndex={activeQuestionIdx}
            onChange={(text, cursor) => {
              const parsed = parsePracticeExam(text, questions);
              if (parsed.ranges) setActiveQuestionIdx(findQuestionIndexAtOffset(cursor, parsed.ranges));
              onTextChange(parsed);
            }}
            onCursorChange={(cursor) => setActiveQuestionIdx(findQuestionIndexAtOffset(cursor, ranges))}
            onNormalize={() => onTextChange({ ...serializePracticeExam(questions), questions })}
          />
        </section>
        <div className="practice-review-panel" inert={Boolean(draftText.error)}>
          <div className="practice-review-toolbar">
            <div className="filter-pills">
              <button
                type="button"
                className={`filter-pill-btn${filterMode === 'all' ? ' is-active' : ''}`}
                onClick={() => setFilterMode('all')}
              >
                Tất cả ({questions.length})
              </button>
              <button
                type="button"
                className={`filter-pill-btn${filterMode === 'incomplete' ? ' is-active' : ''}`}
                onClick={() => setFilterMode('incomplete')}
              >
                Chưa có đáp án / Cần sửa ({incompleteCount})
              </button>
              {incompleteCount > 0 ? (
                <Button
                  size="small"
                  icon={<ArrowDownOutlined />}
                  onClick={handleJumpToFirstIncomplete}
                >
                  Đến câu chưa xong
                </Button>
              ) : null}
            </div>

            <Space wrap size={8}>
              <Button
                size="small"
                icon={<KeyOutlined />}
                onClick={() => setQuickKeyOpen(true)}
              >
                Nhập nhanh đáp án
              </Button>
              <Button
                size="small"
                icon={<PlusOutlined />}
                onClick={handleAddQuestion}
              >
                Thêm câu hỏi
              </Button>
            </Space>
          </div>

          {questions.length > 0 ? (
            <div
              className="practice-review-palette"
              role="navigation"
              aria-label="Chọn nhanh câu hỏi ôn tập"
            >
              {questions.map((q, idx) => {
                const v = validations[idx];
                const isActive = idx === activeQuestionIdx;
                return (
                  <Tooltip
                    key={q.temp_id || idx}
                    title={v.valid ? `Câu ${idx + 1}: Đáp án ${v.correctLabel}` : `Câu ${idx + 1}: ${v.errors[0]}`}
                  >
                    <button
                      type="button"
                      className={`practice-palette-btn ${v.valid ? 'is-valid' : 'is-incomplete'}${
                        isActive ? ' is-active' : ''
                      }`}
                      onClick={() => handlePaletteSelect(idx)}
                      aria-label={`Đến câu ${idx + 1}`}
                    >
                      {idx + 1}
                    </button>
                  </Tooltip>
                );
              })}
            </div>
          ) : null}

          <div className="practice-review-list">
            {visibleEntries.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  filterMode === 'incomplete' && incompleteCount === 0
                    ? 'Tất cả câu hỏi đã có đáp án đúng!'
                    : 'Chưa có câu hỏi nào trong bộ đề.'
                }
              />
            ) : (
              visibleEntries.map(({ q, idx, validation }) => {
                const isEditing = editingQuestionIdx === idx;
                const isActive = idx === activeQuestionIdx;
                return (
                  <article
                    key={q.temp_id || idx}
                    ref={(el) => {
                      cardRefs.current[idx] = el;
                    }}
                    className={`practice-review-card${validation.valid ? '' : ' is-incomplete'}${
                      isActive ? ' is-active' : ''
                    }`}
                  >
                    <div className="practice-review-card-header">
                      <div className="practice-review-card-title">
                        <span style={{ fontWeight: 700, color: 'var(--brand-primary)', fontSize: 14 }}>
                          Câu {idx + 1}
                        </span>
                        {validation.valid ? (
                          <span className="app-pill app-pill--green">
                            <CheckCircleOutlined /> Đáp án {validation.correctLabel}
                          </span>
                        ) : (
                          <span className="app-pill app-pill--red">
                            <ExclamationCircleOutlined /> {validation.errors[0]}
                          </span>
                        )}
                        {validation.valid && validation.warnings.length > 0 ? (
                          <span className="app-pill app-pill--amber">{validation.warnings[0]}</span>
                        ) : null}
                      </div>

                      <Space size={6} wrap>
                        <Tooltip title="Đến câu trong trình soạn thảo">
                          <Button
                            size="small"
                            icon={<FormOutlined />}
                            aria-label={`Đến câu ${idx + 1} trong trình soạn thảo`}
                            onClick={() => {
                              setActiveQuestionIdx(idx);
                              textPanelRef.current?.scrollIntoView({ block: 'nearest' });
                              textEditorRef.current?.scrollToQuestion(idx, true);
                            }}
                          />
                        </Tooltip>
                        <Button
                          size="small"
                          type={isEditing ? 'primary' : 'default'}
                          icon={isEditing ? <CheckOutlined /> : <EditOutlined />}
                          onClick={() => setEditingQuestionIdx(isEditing ? null : idx)}
                        >
                          {isEditing ? 'Xong' : 'Sửa câu hỏi'}
                        </Button>
                        {questions.length > 1 ? (
                          <Popconfirm
                            title={`Xóa Câu ${idx + 1} khỏi bộ đề?`}
                            okText="Xóa"
                            cancelText="Hủy"
                            okButtonProps={{ danger: true }}
                            onConfirm={() => handleDeleteQuestion(idx)}
                          >
                            <Button
                              size="small"
                              danger
                              icon={<DeleteOutlined />}
                              aria-label={`Xóa câu ${idx + 1}`}
                            />
                          </Popconfirm>
                        ) : null}
                      </Space>
                    </div>

                    {!validation.valid && validation.errors.length > 1 ? (
                      <Alert
                        type="error"
                        showIcon
                        title={validation.errors.join(' | ')}
                        style={{ marginBottom: 12 }}
                      />
                    ) : null}

                    {isEditing ? (
                      <div className="practice-inline-editor">
                        <div>
                          <div className="student-field-label">Nội dung câu hỏi</div>
                          <Input.TextArea
                            autoSize={{ minRows: 2, maxRows: 6 }}
                            value={q.content}
                            placeholder="Nhập nội dung câu hỏi..."
                            onChange={(e) => handleUpdateQuestionField(idx, 'content', e.target.value)}
                          />
                        </div>

                        <div>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              marginBottom: 8,
                            }}
                          >
                            <span className="student-field-label" style={{ marginBottom: 0 }}>
                              Các phương án (chọn 1 đáp án đúng)
                            </span>
                            {(q.options || []).length < 6 ? (
                              <Button
                                size="small"
                                type="dashed"
                                icon={<PlusOutlined />}
                                onClick={() => handleAddOption(idx)}
                              >
                                Thêm phương án
                              </Button>
                            ) : null}
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {(q.options || []).map((opt, optIdx) => (
                              <div key={optIdx} className="practice-inline-option-row">
                                <Radio
                                  checked={Boolean(opt.is_correct)}
                                  onChange={() => handleSelectCorrectOption(idx, optIdx)}
                                  aria-label={`Chọn ${opt.label} làm đáp án đúng`}
                                />
                                <Input
                                  value={opt.label}
                                  maxLength={4}
                                  style={{ width: 54, textAlign: 'center', fontWeight: 700 }}
                                  aria-label={`Nhãn phương án ${optIdx + 1}`}
                                  onChange={(e) =>
                                    handleUpdateOptionField(idx, optIdx, 'label', e.target.value)
                                  }
                                />
                                <Input
                                  value={opt.content}
                                  placeholder={`Nội dung phương án ${opt.label}...`}
                                  onChange={(e) =>
                                    handleUpdateOptionField(idx, optIdx, 'content', e.target.value)
                                  }
                                />
                                <Button
                                  size="small"
                                  danger
                                  icon={<DeleteOutlined />}
                                  disabled={(q.options || []).length <= 2}
                                  onClick={() => handleRemoveOption(idx, optIdx)}
                                  aria-label={`Xóa phương án ${opt.label}`}
                                />
                              </div>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="student-field-label">Lời giải chi tiết (tùy chọn)</div>
                          <Input.TextArea
                            autoSize={{ minRows: 2, maxRows: 4 }}
                            value={q.explanation || ''}
                            placeholder="Nhập lời giải hoặc ghi chú cho câu hỏi..."
                            onChange={(e) => handleUpdateQuestionField(idx, 'explanation', e.target.value)}
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="practice-review-stem">
                          {q.content && q.content.trim() ? (
                            <MathContent content={q.content} />
                          ) : (
                            <span className="practice-review-empty">
                              Chưa có nội dung câu hỏi (bấm &quot;Sửa câu hỏi&quot; để nhập).
                            </span>
                          )}
                        </div>

                        <div
                          className="practice-review-options"
                          role="radiogroup"
                          aria-label={`Chọn đáp án đúng cho câu ${idx + 1}`}
                        >
                          {(q.options || []).map((opt, optIdx) => (
                            <div
                              key={`${opt.label}-${optIdx}`}
                              role="radio"
                              tabIndex={0}
                              aria-checked={Boolean(opt.is_correct)}
                              className={`practice-review-option${opt.is_correct ? ' is-correct' : ''}`}
                              onClick={() => handleSelectCorrectOption(idx, optIdx)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  handleSelectCorrectOption(idx, optIdx);
                                }
                              }}
                            >
                              <span className="practice-review-option-badge">{opt.label}</span>
                              <div className="practice-review-option-text">
                                {opt.content && opt.content.trim() ? (
                                  <MathContent content={opt.content} />
                                ) : (
                                  <span className="practice-review-empty">(Phương án trống)</span>
                                )}
                              </div>
                              <span className="practice-review-option-check">
                                {opt.is_correct ? (
                                  <>
                                    <CheckCircleFilled />
                                    <span>Đúng</span>
                                  </>
                                ) : (
                                  <span className="practice-review-option-hint">Chọn</span>
                                )}
                              </span>
                            </div>
                          ))}
                        </div>

                        {q.explanation && q.explanation.trim() ? (
                          <div className="explanation-box" style={{ marginTop: 10 }}>
                            <strong>Lời giải: </strong>
                            <MathContent content={q.explanation} />
                          </div>
                        ) : null}
                      </>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>

      <Modal
        title="Nhập nhanh bảng đáp án"
        open={quickKeyOpen}
        onCancel={() => setQuickKeyOpen(false)}
        footer={[
          <Button key="cancel" onClick={() => setQuickKeyOpen(false)}>
            Đóng
          </Button>,
          <Button
            key="apply"
            type="primary"
            disabled={parsedQuickKeys.assignments.length === 0}
            onClick={handleApplyQuickKeys}
          >
            Áp dụng ({parsedQuickKeys.assignments.length} câu)
          </Button>,
        ]}
      >
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 10, lineHeight: 1.55 }}>
          Dán chuỗi đáp án theo số câu (ví dụ: <code>1A 2B 3C 4D</code>, <code>1. A, 2. B</code>)
          hoặc nhập liên tiếp các chữ cái theo thứ tự từ Câu 1 (ví dụ: <code>ABCDABCD</code>).
        </div>
        <Input.TextArea
          rows={4}
          value={quickKeyText}
          onChange={(e) => setQuickKeyText(e.target.value)}
          placeholder="Ví dụ: 1A 2C 3B 4D 5A..."
        />
        {parsedQuickKeys.assignments.length > 0 ? (
          <div className="soft-banner soft-banner--green" style={{ marginTop: 12, padding: '10px 12px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 13 }}>
                Đã nhận diện {parsedQuickKeys.assignments.length}/{questions.length} đáp án:
              </div>
              <div style={{ fontSize: 12.5, marginTop: 4 }}>
                {parsedQuickKeys.assignments
                  .slice(0, 18)
                  .map((a) => `${a.questionIndex + 1}:${a.label}`)
                  .join(' · ')}
                {parsedQuickKeys.assignments.length > 18
                  ? ` · ... (+${parsedQuickKeys.assignments.length - 18} câu)`
                  : ''}
              </div>
            </div>
          </div>
        ) : null}
        {parsedQuickKeys.errors.length > 0 ? (
          <Alert
            type="warning"
            showIcon
            style={{ marginTop: 12 }}
            title={parsedQuickKeys.errors.slice(0, 3).join(' ')}
          />
        ) : null}
      </Modal>
    </div>
  );
}
