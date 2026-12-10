import { Button, Card, Empty } from 'antd';
import { CheckCircleFilled } from '@ant-design/icons';
import PageHeader from './PageHeader';
import RecordTable from './ui/RecordTable';
import { activityLabel, decisionLabel } from '../utils/examActivity';
import '../styles/exam-report-views.css';

const RESULT_STATUS = {
  submitted: { label: 'Đã nộp bài', tone: 'green' },
  auto_submitted: { label: 'Hết giờ, hệ thống đã nộp bài', tone: 'amber' },
  violated: { label: 'Đình chỉ do vi phạm', tone: 'red' },
  cancelled: { label: 'Lượt thi đã bị hủy', tone: 'slate' },
};

const activityColumns = [
  { title: 'Thời gian', key: 'time', width: '20%', render: (_, row) => (
    <time dateTime={row.detected_at}>{new Date(row.detected_at).toLocaleTimeString('vi-VN')}</time>
  ) },
  { title: 'Hoạt động', key: 'activity', width: '50%', render: (_, row) => activityLabel(row.violation_type) || 'Hoạt động phòng thi' },
  { title: 'Ghi nhận', key: 'counted', render: (_, row) => (
    <span className={`app-pill ${row.counted ? 'app-pill--amber' : 'app-pill--slate'}`}>{row.counted ? 'Tính cảnh báo' : 'Tham khảo'}</span>
  ) },
];

function ActivityLog({ events, warningCount }) {
  const byDate = new Map();
  [...events].sort((a, b) => Date.parse(b.detected_at) - Date.parse(a.detected_at)).forEach((event, index) => {
    const date = new Date(event.detected_at).toLocaleDateString('vi-VN');
    if (!byDate.has(date)) byDate.set(date, []);
    byDate.get(date).push({ ...event, key: index });
  });

  return (
    <Card className="app-card exam-report-panel">
      <header className="exam-report-toolbar">
        <div className="exam-result-log-heading">
          <h2>Nhật ký hoạt động</h2>
          <span className={`app-pill ${warningCount ? 'app-pill--amber' : 'app-pill--slate'}`}>{warningCount} cảnh báo</span>
        </div>
        {events.length === 20 && <span className="exam-report-muted">20 hoạt động gần nhất</span>}
      </header>
      {byDate.size ? Array.from(byDate, ([date, entries]) => (
        <section className="exam-result-log-day" aria-label={`Hoạt động ngày ${date}`} key={date}>
          <h3>{date}</h3>
          <RecordTable
            className="app-table exam-report-table"
            columns={activityColumns}
            dataSource={entries}
            pagination={false}
            tableLayout="fixed"
            mobileRender={(_, cell) => (
              <div className="exam-result-mobile-entry">
                <div><strong>{cell('activity')}</strong><div className="exam-report-muted">{cell('time')}</div></div>
                {cell('counted')}
              </div>
            )}
          />
        </section>
      )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có hoạt động được ghi nhận" />}
    </Card>
  );
}

export default function ExamResultReceipt({ result, draft, onBack, onRetake }) {
  const cancelled = result.status === 'cancelled';
  const intervention = result.intervention;
  const status = !cancelled && intervention ? {
    label: intervention.action === 'collected' ? 'Giáo viên đã thu bài' : decisionLabel(intervention.action),
    tone: intervention.action === 'suspended' ? 'red' : 'blue',
  } : RESULT_STATUS[result.status] || { label: 'Đang xử lý', tone: 'slate' };
  const recordedAt = cancelled ? result.cancelled_at : result.submitted_at;
  const pendingQuestions = Object.keys({ ...draft?.pending, ...draft?.review });
  const canSeeScore = !cancelled && result.can_view_score;

  return (
    <div className="exam-result-receipt exam-report-stack">
      <header>
        <PageHeader title="Kết quả bài thi" backText="Về danh sách kỳ thi" onBack={onBack} />
        {result.exam_title && <h2 className="exam-result-exam-title">{result.exam_title}</h2>}
        <p className="exam-report-muted">
          {[result.attempt_number != null && `Lượt ${result.attempt_number}`, result.exam_code,
            result.attempt_id != null && `Mã lượt thi #${result.attempt_id}`].filter(Boolean).join(' · ')}
        </p>
      </header>

      <div className="exam-result-card-grid">
        <Card className={`app-card exam-result-score${canSeeScore ? ' exam-result-score--visible' : ''}`}>
          <h2>Điểm bài thi</h2>
          {canSeeScore ? (
            <p className="exam-result-score-value">
              {result.total_score != null ? Number(result.total_score).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}
              {result.total_score_scale != null && <span> / {Number(result.total_score_scale).toLocaleString('vi-VN')}</span>}
            </p>
          ) : <p className="exam-result-score-caption">{cancelled ? 'Lượt thi không tính điểm' : 'Điểm đang được ẩn'}</p>}
        </Card>
        <Card className="app-card exam-result-status">
          <h2>Trạng thái bài thi</h2>
          <p className={`exam-result-status-label exam-result-status--${status.tone}`}>{status.label}</p>
          {recordedAt && (
            <div className="exam-result-confirmation">
              <span><CheckCircleFilled aria-hidden="true" /> {cancelled ? 'Máy chủ ghi nhận hủy lượt' : 'Máy chủ đã xác nhận'}</span>
              <time dateTime={recordedAt}>{new Date(recordedAt).toLocaleString('vi-VN')}</time>
            </div>
          )}
          {intervention && (
            <div className="exam-result-intervention">
              {cancelled && <p><strong>Trước khi hủy</strong> · {decisionLabel(intervention.action)}</p>}
              {intervention.handled_at && <p className="exam-report-muted">Giám thị xử lý lúc <time dateTime={intervention.handled_at}>
                {new Date(intervention.handled_at).toLocaleString('vi-VN')}
              </time></p>}
              <p>{intervention.reason || 'Lượt này chưa có lý do công khai được lưu.'}</p>
            </div>
          )}
          {cancelled && (result.can_take || result.can_resume) && (
            <Button type="primary" onClick={onRetake}>{result.can_resume ? 'Tiếp tục lượt đang làm' : 'Vào thi lại'}</Button>
          )}
          {cancelled && !result.can_take && !result.can_resume && (
            <p className="exam-report-muted">Chỉ có thể vào lượt mới khi kỳ thi còn mở, tài khoản còn quyền dự thi và còn lượt hợp lệ.</p>
          )}
        </Card>
      </div>

      {pendingQuestions.length > 0 && <div role="alert" className="soft-banner soft-banner--amber">
        <div>Còn {pendingQuestions.length} câu trên thiết bị chưa được xác nhận. Bản nháp được giữ để đối chiếu với giám thị.
          <details><summary>Xem các câu cần đối chiếu</summary>
            {pendingQuestions.map((id) => draft.order?.[id] ? 'Câu ' + draft.order[id] : 'Mã câu #' + id).join(', ')}
          </details>
        </div>
      </div>}
      <ActivityLog events={result.violation_events || []} warningCount={result.violation_count || 0} />
    </div>
  );
}
