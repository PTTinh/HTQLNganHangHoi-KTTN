import React from 'react';
import { Alert, Button, Select, Tooltip } from 'antd';
import {
  CheckCircleFilled,
  CheckCircleOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import MathContent from '../MathContent';
import AiQuestionReview from '../AiQuestionReview';

const DIFFICULTY_OPTIONS = [
  { label: 'Nhận biết', value: 'remember' },
  { label: 'Thông hiểu', value: 'understand' },
  { label: 'Vận dụng', value: 'apply' },
  { label: 'Vận dụng cao', value: 'high_apply' },
];

function ExamReviewCard({
  question,
  qIndex,
  isActive,
  categoryOptions,
  onSelectCorrectOption,
  onChangeField,
  onJumpToEditor,
  cardRef,
}) {
  const questionNumber = question.question_number ?? qIndex + 1;
  const correctLabels = (question.options || [])
    .filter((opt) => opt.is_correct)
    .map((opt) => opt.label);

  return (
    <article
      ref={cardRef}
      className={`exam-review-question-card${isActive ? ' is-active' : ''}${question.has_error ? ' has-error' : ''}`}
      onClick={() => onJumpToEditor(qIndex, false)}
    >
      <div className="exam-review-q-header">
        <div className="exam-review-q-title-group">
          <button
            type="button"
            className="exam-review-q-number"
            aria-label={`Hiển thị câu ${questionNumber} trong trình soạn thảo`}
            aria-current={isActive ? 'true' : undefined}
          >
            Câu {questionNumber}
          </button>
          {question.source_page != null && (
            <span className="app-pill app-pill--blue">Trang {question.source_page}</span>
          )}
          {question.has_error ? (
            <span className="app-pill app-pill--red">
              <ExclamationCircleOutlined /> Cần sửa
            </span>
          ) : (
            <span className="app-pill app-pill--green">
              <CheckCircleOutlined /> Hợp lệ
              {correctLabels.length === 1 ? ` · Đáp án ${correctLabels[0]}` : ''}
            </span>
          )}
          {question.is_duplicate_number && (
            <Tooltip title="Số thứ tự câu hỏi bị trùng trong văn bản. Bấm 'Chuẩn hóa' bên trình soạn thảo để đánh số lại.">
              <span className="app-pill app-pill--amber">Trùng số câu</span>
            </Tooltip>
          )}
        </div>

        <div
          className="exam-review-q-controls"
          onClick={(e) => e.stopPropagation()}
        >
          <AiQuestionReview getQuestion={() => question} onApply={(field, value) => {
            if (field.startsWith('option_')) {
              const index = Number(field.slice(7));
              return onChangeField(qIndex, 'options', question.options.map((option, i) => i === index ? { ...option, content: value } : option));
            } else return onChangeField(qIndex, field, value);
          }} />
          <Select
            size="small"
            className="exam-review-q-select-difficulty"
            value={question.difficulty || 'remember'}
            onChange={(val) => onChangeField(qIndex, 'difficulty', val)}
            options={DIFFICULTY_OPTIONS}
            aria-label={`Mức độ câu ${questionNumber}`}
          />
          <Select
            size="small"
            className="exam-review-q-select-category"
            value={question.category_id}
            onChange={(val) => onChangeField(qIndex, 'category_id', val)}
            options={categoryOptions}
            placeholder="Chọn danh mục"
            aria-label={`Danh mục câu ${questionNumber}`}
          />
          <Tooltip title="Nhảy con trỏ tới câu này trong trình soạn thảo">
            <Button
              size="small"
              type="text"
              className="exam-review-q-jump-btn"
              icon={<EditOutlined />}
              onClick={() => onJumpToEditor(qIndex, true)}
              aria-label={`Sửa câu ${questionNumber} trong trình soạn thảo`}
            />
          </Tooltip>
        </div>
      </div>

      {question.has_error && (
        <Alert
          type="error"
          showIcon
          title={(question.errors || []).join(' | ')}
          style={{ marginBottom: 12 }}
        />
      )}

      <div className="exam-review-q-stem">
        {question.content && question.content.trim() ? (
          <MathContent content={question.content} />
        ) : (
          <span className="exam-review-q-empty">Chưa có nội dung câu hỏi...</span>
        )}
      </div>

      <div
        className="exam-review-option-list"
        role="radiogroup"
        aria-label={`Chọn đáp án đúng cho câu ${questionNumber}`}
      >
        {(question.options || []).map((opt, optIndex) => (
          <div
            key={`${opt.label}-${optIndex}`}
            role="radio"
            tabIndex={0}
            aria-checked={Boolean(opt.is_correct)}
            className={`exam-review-option-item${opt.is_correct ? ' is-correct' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onSelectCorrectOption(qIndex, optIndex);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onSelectCorrectOption(qIndex, optIndex);
              }
            }}
          >
            <span className="exam-review-option-badge">{opt.label}</span>
            <div className="exam-review-option-text">
              {opt.content && opt.content.trim() ? (
                <MathContent content={opt.content} />
              ) : (
                <span className="exam-review-q-empty">(Phương án trống)</span>
              )}
            </div>
            {opt.is_correct && (
              <span className="exam-review-option-check" title="Đáp án đúng">
                <CheckCircleFilled />
                <span>Đúng</span>
              </span>
            )}
          </div>
        ))}
      </div>

      {question.explanation && (
        <div className="explanation-box">
          <strong>Lời giải: </strong>
          <MathContent content={question.explanation} />
        </div>
      )}
    </article>
  );
}

function areOptionsEqual(prevOpts = [], nextOpts = []) {
  if (prevOpts.length !== nextOpts.length) return false;
  for (let i = 0; i < prevOpts.length; i += 1) {
    if (
      prevOpts[i].label !== nextOpts[i].label ||
      prevOpts[i].content !== nextOpts[i].content ||
      Boolean(prevOpts[i].is_correct) !== Boolean(nextOpts[i].is_correct)
    ) {
      return false;
    }
  }
  return true;
}

function areCardPropsEqual(prev, next) {
  if (
    prev.qIndex !== next.qIndex ||
    prev.isActive !== next.isActive ||
    prev.categoryOptions !== next.categoryOptions ||
    prev.onSelectCorrectOption !== next.onSelectCorrectOption ||
    prev.onChangeField !== next.onChangeField ||
    prev.onJumpToEditor !== next.onJumpToEditor
  ) {
    return false;
  }

  const pq = prev.question;
  const nq = next.question;
  return (
    pq.question_number === nq.question_number &&
    pq.content === nq.content &&
    pq.difficulty === nq.difficulty &&
    pq.category_id === nq.category_id &&
    pq.explanation === nq.explanation &&
    Boolean(pq.has_error) === Boolean(nq.has_error) &&
    Boolean(pq.is_duplicate_number) === Boolean(nq.is_duplicate_number) &&
    pq.source_page === nq.source_page &&
    (pq.errors || []).join('|') === (nq.errors || []).join('|') &&
    areOptionsEqual(pq.options, nq.options)
  );
}

export default React.memo(ExamReviewCard, areCardPropsEqual);
