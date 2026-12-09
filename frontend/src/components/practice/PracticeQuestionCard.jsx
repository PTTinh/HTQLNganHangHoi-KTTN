import { Button, Card, Radio, Space } from 'antd';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  FlagOutlined,
} from '@ant-design/icons';
import MathContent from '../MathContent';

export default function PracticeQuestionCard({
  question,
  displayNumber,
  totalQuestions,
  selectedLabel,
  isFlagged,
  evalItem,
  submitted,
  mode,
  isActive,
  onSelectOption,
  onToggleFlag,
  onFocusQuestion,
  canPrev,
  canNext,
  onPrev,
  onNext,
  cardRef,
}) {
  const isEvaluated = Boolean(submitted && evalItem);
  const cardClasses = [
    'app-card',
    'practice-question-card',
    mode === 'single' ? 'practice-question-card--single' : 'practice-question-card--list',
  ];

  if (mode === 'all' && isActive) {
    cardClasses.push('is-active');
  }
  if (isEvaluated) {
    cardClasses.push(evalItem.is_correct ? 'is-correct' : 'is-wrong');
  }

  return (
    <div ref={cardRef} className="practice-question-anchor">
      <Card
        className={cardClasses.join(' ')}
        styles={{ body: { padding: 24 } }}
        onClick={mode === 'all' && onFocusQuestion ? onFocusQuestion : undefined}
      >
        <div className="practice-question-heading">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <span
              className="app-pill app-pill--blue"
              style={{ fontSize: 13.5, fontWeight: 700, padding: '4px 12px' }}
            >
              Câu {displayNumber}
              {mode === 'single' ? ` / ${totalQuestions}` : ''}
            </span>
            {question.subject ? (
              <span className="app-pill app-pill--purple">{question.subject}</span>
            ) : null}
          </div>

          {!submitted ? (
            <Button
              icon={<FlagOutlined />}
              aria-pressed={Boolean(isFlagged)}
              type={isFlagged ? 'primary' : 'default'}
              style={
                isFlagged
                  ? { background: 'var(--warning-soft)', borderColor: 'var(--warning)', color: 'var(--warning)', fontWeight: 600 }
                  : { fontWeight: 600 }
              }
              onClick={(e) => {
                e.stopPropagation();
                onToggleFlag?.();
              }}
            >
              {isFlagged ? 'Đang cắm cờ xem lại' : 'Đánh dấu xem lại'}
            </Button>
          ) : isEvaluated ? (
            <Space size={6} wrap>
              {!evalItem.selected_label ? (
                <span className="app-pill app-pill--slate">Chưa trả lời</span>
              ) : null}
              <span className={`app-pill ${evalItem.is_correct ? 'app-pill--green' : 'app-pill--red'}`}>
                {evalItem.is_correct ? <CheckCircleOutlined /> : <CloseCircleOutlined />}
                {evalItem.is_correct ? 'Đúng' : 'Sai'}
              </span>
            </Space>
          ) : null}
        </div>

        <div className="practice-question-stem">
          <MathContent content={question.content} />
        </div>

        <div
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          role="radiogroup"
          aria-label={`Chọn đáp án cho câu ${displayNumber}`}
        >
          {(question.options || []).map((opt) => {
            const isSelected = selectedLabel === opt.label;
            const isCorrectAnswer = isEvaluated && evalItem.correct_label === opt.label;
            const isWrongSelected = isEvaluated && isSelected && !evalItem.is_correct;

            const optionClasses = ['exam-option'];
            if (isEvaluated) {
              optionClasses.push('is-readonly');
              if (isSelected && isCorrectAnswer) {
                optionClasses.push('is-correct-selected');
              } else if (isCorrectAnswer) {
                optionClasses.push('is-correct');
              } else if (isWrongSelected) {
                optionClasses.push('is-wrong');
              }
            } else if (isSelected) {
              optionClasses.push('is-selected');
            }

            return (
              <div
                key={opt.id || opt.label}
                className={optionClasses.join(' ')}
                onClick={event => {
                  if (!submitted && !event.target.closest('label, input')) {
                    onSelectOption?.(opt.label);
                    onFocusQuestion?.();
                  }
                }}
              >
                <Radio
                  name={`practice-q-${question.question_idx}`}
                  checked={isSelected}
                  disabled={submitted}
                  aria-labelledby={`practice-label-${question.question_idx}-${opt.label} practice-option-${question.question_idx}-${opt.label}`}
                  onChange={() => {
                    if (!submitted) {
                      onSelectOption?.(opt.label);
                      onFocusQuestion?.();
                    }
                  }}
                />
                <span id={`practice-label-${question.question_idx}-${opt.label}`} style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-primary)', minWidth: 22 }}>
                  {opt.label}.
                </span>
                <div id={`practice-option-${question.question_idx}-${opt.label}`} className="exam-option-content">
                  <MathContent content={opt.content} />
                </div>
                {isEvaluated ? (
                  isSelected && isCorrectAnswer ? (
                    <span className="app-pill app-pill--green practice-result-pill">
                      Bạn đã chọn · Đáp án đúng
                    </span>
                  ) : isCorrectAnswer ? (
                    <span className="app-pill app-pill--green practice-result-pill">Đáp án đúng</span>
                  ) : isWrongSelected ? (
                    <span className="app-pill app-pill--red practice-result-pill">Bạn đã chọn</span>
                  ) : null
                ) : isSelected ? (
                  <span className="app-pill app-pill--blue">Đã chọn</span>
                ) : null}
              </div>
            );
          })}
        </div>

        {isEvaluated && (question.explanation || evalItem.explanation) ? (
          <div className="explanation-box" style={{ marginTop: 16 }}>
            <div style={{ fontWeight: 700, color: 'var(--brand-primary)', fontSize: 13, marginBottom: 4 }}>
              Lời giải chi tiết:
            </div>
            <MathContent content={question.explanation || evalItem.explanation} />
          </div>
        ) : null}

        {mode === 'single' ? (
          <div className="practice-question-navigation">
            <Button icon={<ArrowLeftOutlined />} disabled={!canPrev} onClick={onPrev}>
              Câu trước
            </Button>
            <Button
              type="primary"
              icon={<ArrowRightOutlined />}
              iconPlacement="end"
              disabled={!canNext}
              onClick={onNext}
            >
              Câu tiếp theo
            </Button>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
