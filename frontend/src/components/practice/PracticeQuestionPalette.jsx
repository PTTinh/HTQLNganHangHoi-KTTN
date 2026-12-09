import { FlagOutlined } from '@ant-design/icons';

export default function PracticeQuestionPalette({
  questions,
  answers,
  flags,
  evaluationMap,
  submitted,
  currentIndex,
  onSelect,
}) {
  const answeredCount = questions.filter((q) => Boolean(answers?.[q.question_idx])).length;
  const flaggedCount = questions.filter((q) => Boolean(flags?.[q.question_idx])).length;
  const unansweredCount = Math.max(0, questions.length - answeredCount);

  const correctCount = submitted
    ? questions.filter((q) => Boolean(evaluationMap?.[q.question_idx]?.is_correct)).length
    : 0;
  const wrongCount = submitted ? Math.max(0, questions.length - correctCount) : 0;

  return (
    <div className="question-palette-wrapper">
      <div className="question-palette-legend">
        {submitted ? (
          <>
            <span>
              <i className="palette-dot palette-dot--correct" />
              Đúng ({correctCount})
            </span>
            <span>
              <i className="palette-dot palette-dot--wrong" />
              Sai ({wrongCount})
            </span>
          </>
        ) : (
          <>
            <span>
              <i className="palette-dot palette-dot--answered" />
              Đã làm ({answeredCount})
            </span>
            <span>
              <i className="palette-dot palette-dot--flagged" />
              Cần xem lại ({flaggedCount})
            </span>
            <span>
              <i className="palette-dot" />
              Chưa làm ({unansweredCount})
            </span>
          </>
        )}
      </div>

      <div className="question-palette" role="group" aria-label="Chuyển đến câu hỏi">
        {questions.map((question, index) => {
          const qIdx = question.question_idx;
          const current = index === currentIndex;

          if (submitted) {
            const isCorrect = Boolean(evaluationMap?.[qIdx]?.is_correct);
            return (
              <button
                key={qIdx}
                type="button"
                className={`question-palette-item ${isCorrect ? 'is-correct' : 'is-wrong'} ${
                  current ? 'is-current' : ''
                }`}
                aria-label={`Câu ${index + 1}, ${isCorrect ? 'đúng' : 'sai'}`}
                aria-current={current ? 'step' : undefined}
                onClick={() => onSelect(index)}
              >
                {index + 1}
              </button>
            );
          }

          const answered = Boolean(answers?.[qIdx]);
          const flagged = Boolean(flags?.[qIdx]);

          return (
            <button
              key={qIdx}
              type="button"
              className={`question-palette-item ${answered ? 'is-answered' : ''} ${
                flagged ? 'is-flagged' : ''
              } ${current ? 'is-current' : ''}`}
              aria-label={`Câu ${index + 1}, ${answered ? 'đã trả lời' : 'chưa trả lời'}${
                flagged ? ', đánh dấu xem lại' : ''
              }`}
              aria-current={current ? 'step' : undefined}
              onClick={() => onSelect(index)}
            >
              {index + 1}
              {flagged ? <FlagOutlined className="question-palette-flag" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
