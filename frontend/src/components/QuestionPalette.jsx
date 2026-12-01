import { FlagOutlined } from '@ant-design/icons';

export default function QuestionPalette({ questions, answers, flags, currentIndex, onSelect }) {
  const answeredCount = questions.filter((q) => Boolean(answers[q.question_id])).length;
  const flaggedCount = questions.filter((q) => flags[q.question_id]).length;
  const unansweredCount = Math.max(0, questions.length - answeredCount);

  return (
    <div className="question-palette-wrapper">
      <div className="question-palette-legend">
        <span><i className="palette-dot palette-dot--answered" />Đã làm ({answeredCount})</span>
        <span><i className="palette-dot palette-dot--flagged" />Cần xem lại ({flaggedCount})</span>
        <span><i className="palette-dot" />Chưa làm ({unansweredCount})</span>
      </div>
      <div className="question-palette" role="group" aria-label="Chuyển đến câu hỏi">
        {questions.map((question, index) => {
          const answered = Boolean(answers[question.question_id]);
          const flagged = Boolean(flags[question.question_id]);
          const current = index === currentIndex;
          return (
            <button
              key={question.question_id}
              type="button"
              className={`question-palette-item ${answered ? 'is-answered' : ''} ${flagged ? 'is-flagged' : ''} ${current ? 'is-current' : ''}`}
              aria-label={`Câu ${index + 1}, ${answered ? 'đã trả lời' : 'chưa trả lời'}${flagged ? ', đánh dấu xem lại' : ''}`}
              aria-current={current ? 'step' : undefined}
              onClick={() => onSelect(index)}
            >
              {index + 1}
              {flagged && <FlagOutlined className="question-palette-flag" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
