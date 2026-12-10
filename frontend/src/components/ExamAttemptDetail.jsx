import { Card, Modal } from 'antd';
import {
  ArrowRightOutlined, CalendarOutlined, CheckCircleOutlined, ClockCircleOutlined,
  ExclamationCircleOutlined, UnorderedListOutlined, UserOutlined,
} from '@ant-design/icons';
import MathContent from './MathContent';
import { activityLabel, decisionLabel } from '../utils/examActivity';

const scoreFormat = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function LoggedTime({ value, full = false }) {
  if (!value) return null;
  const date = new Date(value);
  return <time dateTime={value} title={date.toLocaleString('vi-VN')}>
    {full ? date.toLocaleString('vi-VN') : date.toLocaleTimeString('vi-VN')}
  </time>;
}

function AttemptTimeline({ attempt }) {
  const groups = new Map();
  for (const log of attempt.cheat_logs || []) {
    if (!groups.has(log.violation_type)) groups.set(log.violation_type, []);
    groups.get(log.violation_type).push(log);
  }
  const timeline = [
    ...(attempt.proctor_events || []).map((event) => ({ key: 'event-' + event.id, at: event.created_at, event })),
    ...Array.from(groups, ([type, logs]) => {
      logs.sort((a, b) => Date.parse(b.detected_at) - Date.parse(a.detected_at));
      return { key: 'activity-' + type, at: logs[0].detected_at, type, logs };
    }),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  return (
    <section aria-label="Nhật ký lượt thi" className="attempt-detail-section">
      <h2>Nhật ký lượt thi</h2>
      {timeline.length ? <ol className="attempt-detail-timeline">
        {timeline.map(({ key, at, event, type, logs }) => event ? (
          <li key={key} className="attempt-timeline-node">
            <div className="attempt-timeline-event">
              <strong><LoggedTime value={at} /> {decisionLabel(event.type)}</strong>
              <span>{event.actor_id ? 'Người thực hiện #' + event.actor_id : 'Hệ thống'}</span>
              {event.details && <p>{event.details}</p>}
              {event.type === 'reminder' && <span>
                {event.read_at ? <>Đã đọc lúc <LoggedTime value={event.read_at} /></> : 'Chưa xác nhận đọc'}
              </span>}
            </div>
          </li>
        ) : (
          <li key={key} className={`attempt-timeline-node ${logs.some((log) => log.counted) ? 'attempt-timeline-node--warning' : 'attempt-timeline-node--advisory'}`}>
            <div className="attempt-timeline-group">
              <h3><ExclamationCircleOutlined aria-hidden="true" /> {activityLabel(type) || 'Hoạt động trình duyệt'}</h3>
              <ul className="attempt-timeline-facts">
                <li><UnorderedListOutlined aria-hidden="true" /> {logs.length} lần ghi nhận</li>
                <li><ClockCircleOutlined aria-hidden="true" /> Gần nhất lúc <LoggedTime value={at} /></li>
              </ul>
              <details>
                <summary>Xem {logs.length} lần ghi nhận <ArrowRightOutlined aria-hidden="true" /></summary>
                <ul className="attempt-timeline-log-list">
                  {logs.map((log) => (
                    <li key={log.id}>
                      <div className="attempt-timeline-log-heading">
                        <LoggedTime value={log.detected_at} full />
                        <span className={`app-pill ${log.counted ? 'app-pill--amber' : 'app-pill--slate'}`}>{log.counted ? 'Tính cảnh báo' : 'Tham khảo'}</span>
                      </div>
                      {log.client_detected_at && <span className="exam-report-muted">Thiết bị ghi lúc <LoggedTime value={log.client_detected_at} full /></span>}
                      {log.details && <p>{log.details}</p>}
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          </li>
        ))}
      </ol> : <p className="exam-report-muted">Chưa có hoạt động được ghi nhận.</p>}
    </section>
  );
}

function AttemptAnswers({ questions }) {
  if (!questions.length) return null;
  return (
    <section className="attempt-detail-section">
      <h2>Chi tiết bài làm từng câu</h2>
      <div className="attempt-answer-list">
        {questions.map((question, index) => (
          <Card key={question.question_id} size="small" className="app-card attempt-answer-card">
            <div className="attempt-answer-heading">
              <strong>Câu {index + 1} ({question.score_earned} / {question.max_score} điểm)</strong>
              <span className={`app-pill ${question.is_correct ? 'app-pill--green' : 'app-pill--red'}`}>{question.is_correct ? 'Đúng' : 'Sai'}</span>
            </div>
            <MathContent content={question.content} />
            <div className="attempt-answer-list">
              {(question.options || []).map((option) => {
                const selected = option.id === question.selected_option_id;
                return (
                  <div key={option.id} className={`option-mini-box${option.is_correct ? ' is-correct' : selected ? ' is-wrong' : ''}`}>
                    <div><strong>{option.display_label}. </strong><MathContent content={option.content} /></div>
                    <div className="attempt-answer-labels">
                      {selected && <span className="app-pill app-pill--blue">Thí sinh chọn</span>}
                      {option.is_correct && <span className="app-pill app-pill--green">Đáp án đúng</span>}
                    </div>
                  </div>
                );
              })}
            </div>
            {question.explanation && <div className="explanation-box"><strong>Lời giải</strong><MathContent content={question.explanation} /></div>}
          </Card>
        ))}
      </div>
    </section>
  );
}

export default function ExamAttemptDetail({ attempt, loading, statusLabel, onClose }) {
  const date = attempt?.cancelled_at || attempt?.submitted_at || attempt?.started_at;
  return (
    <Modal
      title="Chi tiết bài thi"
      className="attempt-detail-modal"
      open={loading || Boolean(attempt)}
      loading={loading}
      onCancel={onClose}
      width={840}
      footer={null}
    >
      {attempt && <div className="attempt-detail">
        <header className="attempt-detail-student">
          <span className="attempt-detail-icon attempt-detail-icon--blue"><UserOutlined aria-hidden="true" /></span>
          <div>
            <h2>{attempt.student?.full_name || 'Thí sinh'}</h2>
            {date && <div className="exam-report-muted"><CalendarOutlined aria-hidden="true" /> <time dateTime={date}>{new Date(date).toLocaleDateString('vi-VN')}</time></div>}
          </div>
        </header>
        <section className="attempt-detail-score">
          <h2>Điểm số</h2>
          <p>{attempt.total_score == null ? '—' : scoreFormat.format(attempt.total_score)}
            {attempt.total_score != null && attempt.total_score_scale != null && <span> / {Number(attempt.total_score_scale).toLocaleString('vi-VN')}</span>}
          </p>
          {attempt.status === 'cancelled' && <span>Lượt hủy không tính điểm</span>}
        </section>
        <div className="attempt-detail-status app-card">
          <span className="attempt-detail-icon attempt-detail-icon--purple"><ClockCircleOutlined aria-hidden="true" /></span>
          <strong>{statusLabel}</strong>
        </div>
        <div className="attempt-detail-stats">
          <div className="app-card">
            <span className="attempt-detail-icon attempt-detail-icon--green"><CheckCircleOutlined aria-hidden="true" /></span>
            <div><span>Câu đúng</span><strong>{attempt.correct_count == null ? '—' : attempt.correct_count + '/' + attempt.total_questions}</strong></div>
          </div>
          <div className="app-card">
            <span className="attempt-detail-icon attempt-detail-icon--red"><ExclamationCircleOutlined aria-hidden="true" /></span>
            <div><span>Cảnh báo</span><strong>{attempt.violation_count ?? 0}</strong></div>
          </div>
        </div>
        <AttemptTimeline attempt={attempt} />
        <AttemptAnswers questions={attempt.questions || []} />
      </div>}
    </Modal>
  );
}
