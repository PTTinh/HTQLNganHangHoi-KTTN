import { useState } from 'react';
import { Alert, Button, Card, Empty, Progress, Select } from 'antd';
import {
  ClockCircleOutlined, DownOutlined, ExclamationCircleOutlined, EyeOutlined,
  FilterOutlined, MoreOutlined, ReloadOutlined, WifiOutlined,
} from '@ant-design/icons';
import RecordActions from './ui/RecordActions';
import RecordTable from './ui/RecordTable';
import { activityLabel, decisionLabel } from '../utils/examActivity';
import { getAvatarColor, getInitials } from '../utils/ui';
import '../styles/exam-report-views.css';

const EVENT_PAGE_SIZE = 6;
const EVENT_LABELS = { needs_review: 'Cần xem xét', cancelled: 'Hủy lượt thi', suspended: 'Đình chỉ', collect: 'Đình chỉ' };
const EVENT_TONES = {
  needs_review: 'amber', violated: 'red', suspended: 'red', collect: 'red',
  submitted: 'green', auto_submitted: 'green', collected: 'blue', cancelled: 'blue',
};

function eventLabel(type) {
  return EVENT_LABELS[type] || decisionLabel(type);
}

function MonitorTime({ value, fallback = '—' }) {
  if (!value) return fallback;
  const date = new Date(value);
  return <time dateTime={value} title={date.toLocaleString('vi-VN')}>{date.toLocaleTimeString('vi-VN')}</time>;
}

function MonitorWarning({ attempt }) {
  return (
    <div className="exam-monitor-warning">
      <ExclamationCircleOutlined aria-hidden="true" />
      <div>
        {attempt.needs_review_at && <strong>Cần xem xét từ <MonitorTime value={attempt.needs_review_at} /></strong>}
        {attempt.transfer_requested && <strong>Chờ chuyển máy</strong>}
        {attempt.latest_warning_at && (
          <span>{activityLabel(attempt.latest_activity_type) || 'Hoạt động gần nhất'} · <MonitorTime value={attempt.latest_warning_at} /></span>
        )}
      </div>
    </div>
  );
}

export default function ExamMonitor({
  attempts, events, counts, updatedAt, error, onRefresh, onViewAttempt, onDecision,
}) {
  const [eventFilter, setEventFilter] = useState('');
  const [visibleCount, setVisibleCount] = useState(EVENT_PAGE_SIZE);
  const filterLabels = [...new Set(events.map((event) => eventLabel(event.type)))];
  if (eventFilter && !filterLabels.includes(eventFilter)) filterLabels.push(eventFilter);
  const activity = eventFilter ? events.filter((event) => eventLabel(event.type) === eventFilter) : events;
  const hasWarning = (attempt) => Boolean(attempt.needs_review_at || attempt.transfer_requested);

  const attemptColumns = [
    {
      title: 'Học sinh', key: 'student', width: '22%',
      render: (_, attempt) => (
        <div className="exam-report-student">
          <span className="user-avatar-chip" aria-hidden="true" style={{ background: getAvatarColor(attempt.student_code || attempt.full_name) }}>
            {getInitials(attempt.full_name)}
          </span>
          <div>
            <button type="button" className="exam-report-link" onClick={() => onViewAttempt(attempt.attempt_id)}>
              {attempt.full_name}
            </button>
            {attempt.student_code && <span className="exam-report-muted">{attempt.student_code}</span>}
          </div>
        </div>
      ),
    },
    {
      title: 'Đáp án đã lưu', key: 'progress', width: '17%',
      render: (_, attempt) => (
        <div className="exam-monitor-progress">
          <span>{attempt.answered_count} / {attempt.total_questions} câu</span>
          <Progress
            aria-label="Tỷ lệ câu đã lưu"
            percent={attempt.total_questions ? Math.round(attempt.answered_count / attempt.total_questions * 100) : 0}
            size="small"
            strokeColor="var(--brand-primary)"
          />
        </div>
      ),
    },
    {
      title: 'Thời gian còn lại', key: 'remaining_seconds', dataIndex: 'remaining_seconds', width: '15%',
      render: (seconds) => (
        <span className={`app-pill ${seconds < 300 ? 'app-pill--red' : 'app-pill--blue'}`}>
          <ClockCircleOutlined aria-hidden="true" /> {Math.floor(seconds / 60)}p {seconds % 60}s
        </span>
      ),
    },
    {
      title: 'Kết nối / Lần cuối', key: 'connection', width: '17%',
      render: (_, attempt) => (
        <div className="exam-monitor-connection">
          <span className={`app-pill app-pill--wrap ${attempt.connection_stale ? 'app-pill--amber' : 'app-pill--green'}`}>
            <WifiOutlined aria-hidden="true" /> {attempt.connection_stale ? 'Chưa nhận tín hiệu' : 'Đang kết nối'}
          </span>
          <MonitorTime value={attempt.last_seen_at} fallback="Chưa liên lạc" />
        </div>
      ),
    },
    {
      title: 'Cảnh báo', key: 'warnings', width: '12%',
      render: (_, attempt) => (
        <>
          <span className={`app-pill ${attempt.violation_count ? 'app-pill--amber' : 'app-pill--slate'}`}>
            {attempt.violation_count > 0 && <ExclamationCircleOutlined aria-hidden="true" />}
            {attempt.violation_count || 0} cảnh báo
          </span>
          {!hasWarning(attempt) && attempt.latest_warning_at && (
            <span className="exam-report-muted">
              {activityLabel(attempt.latest_activity_type) || 'Hoạt động gần nhất'} · <MonitorTime value={attempt.latest_warning_at} />
            </span>
          )}
        </>
      ),
    },
    {
      title: 'Thao tác', key: 'actions', width: '17%', align: 'right',
      render: (_, attempt) => (
        <div className="exam-monitor-actions">
          {attempt.needs_review_at && <Button type="primary" icon={<EyeOutlined aria-hidden="true" />} onClick={() => onViewAttempt(attempt.attempt_id)}>Xem xét</Button>}
          <RecordActions menu={{ items: [
            { key: 'log', label: 'Nhật ký', onClick: () => onViewAttempt(attempt.attempt_id) },
            { key: 'reminder', label: 'Nhắc nhở', onClick: () => onDecision(attempt, 'reminder') },
            { key: 'time_added', label: 'Cộng giờ', onClick: () => onDecision(attempt, 'time_added') },
            ...(attempt.needs_review_at ? [
              { key: 'continue', label: 'Cho tiếp tục', onClick: () => onDecision(attempt, 'continue') },
            ] : []),
            ...(attempt.transfer_requested ? [
              { key: 'approve_transfer', label: 'Duyệt chuyển máy', onClick: () => onDecision(attempt, 'approve_transfer') },
              { key: 'reject_transfer', label: 'Từ chối chuyển', onClick: () => onDecision(attempt, 'reject_transfer') },
            ] : []),
            { type: 'divider' },
            { key: 'collected', label: 'Thu bài', onClick: () => onDecision(attempt, 'collected') },
            { key: 'suspended', label: 'Đình chỉ', danger: true, onClick: () => onDecision(attempt, 'suspended') },
          ] }}>
            <Button icon={<MoreOutlined />} aria-label={`Can thiệp phòng thi · ${attempt.full_name} · Lượt ${attempt.attempt_id}`} />
          </RecordActions>
        </div>
      ),
    },
  ];

  const eventColumns = [
    { title: 'Thời gian', key: 'time', width: '15%', render: (_, event) => <MonitorTime value={event.created_at} /> },
    {
      title: 'Sinh viên', key: 'student', width: '24%',
      render: (_, event) => (
        <button type="button" className="exam-report-link" onClick={() => onViewAttempt(event.attempt_id)}>
          {event.full_name}
        </button>
      ),
    },
    {
      title: 'Sự kiện', key: 'event', width: '24%',
      render: (_, event) => (
        <span className={`app-pill app-pill--wrap app-pill--${EVENT_TONES[event.type] || 'slate'}`}>{eventLabel(event.type)}</span>
      ),
    },
    {
      title: 'Chi tiết', key: 'details',
      render: (_, event) => (
        <div>
          <div>{event.details || event.actor_name || '—'}</div>
          {event.details && event.actor_name && <span className="exam-report-muted">{event.actor_name}</span>}
          {event.type === 'reminder' && (
            <span className="exam-report-muted">
              {event.read_at ? <>Đã đọc lúc <MonitorTime value={event.read_at} /></> : 'Chưa xác nhận đọc'}
            </span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="exam-monitor exam-report-stack">
      {error && <Alert role="status" showIcon type="warning" title={error} />}
      <Card className="app-card exam-report-panel" role="region" aria-labelledby="exam-monitor-room-title">
        <header className="exam-report-toolbar">
          <div>
            <h2 id="exam-monitor-room-title">Giám sát phòng thi</h2>
            <p>Đã nộp <strong>{counts.students} sinh viên</strong> · {counts.attempts} lượt thi</p>
          </div>
          <div className="exam-report-toolbar-controls">
            {updatedAt && <span className="exam-report-muted">Cập nhật lúc <MonitorTime value={updatedAt.toISOString()} /></span>}
            <Button icon={<ReloadOutlined aria-hidden="true" />} onClick={onRefresh}>Làm mới</Button>
          </div>
        </header>
        <RecordTable
          className="app-table exam-report-table exam-monitor-room-table"
          columns={attemptColumns}
          dataSource={attempts}
          rowKey="attempt_id"
          loading={!updatedAt && !error}
          pagination={false}
          tableLayout="fixed"
          expandable={{
            showExpandColumn: false,
            expandedRowKeys: attempts.filter(hasWarning).map((attempt) => attempt.attempt_id),
            expandedRowRender: (attempt) => <MonitorWarning attempt={attempt} />,
          }}
          mobileRender={(attempt, cell) => (
            <>
              <header className="exam-report-mobile-header">{cell('student')}{cell('actions')}</header>
              <dl>
                <div><dt>Đáp án đã lưu</dt><dd>{cell('progress')}</dd></div>
                <div><dt>Còn lại</dt><dd>{cell('remaining_seconds')}</dd></div>
                <div><dt>Kết nối</dt><dd>{cell('connection')}</dd></div>
                <div><dt>Cảnh báo</dt><dd>{cell('warnings')}</dd></div>
              </dl>
              {hasWarning(attempt) && <MonitorWarning attempt={attempt} />}
            </>
          )}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={error && !updatedAt ? 'Chưa tải được dữ liệu giám sát' : 'Không có thí sinh đang làm bài'} /> }}
        />
      </Card>
      <Card className="app-card exam-report-panel" role="region" aria-labelledby="exam-monitor-activity-title">
        <header className="exam-report-toolbar">
          <h2 id="exam-monitor-activity-title">Diễn biến gần đây</h2>
          <div className="exam-report-toolbar-controls">
            <FilterOutlined aria-hidden="true" />
            <Select
              aria-label="Lọc loại sự kiện"
              virtual={false}
              value={eventFilter}
              onChange={(value) => { setEventFilter(value); setVisibleCount(EVENT_PAGE_SIZE); }}
              options={[
                { label: 'Tất cả sự kiện', value: '' },
                ...filterLabels.map((label) => ({ label, value: label })),
              ]}
            />
          </div>
        </header>
        <RecordTable
          className="app-table exam-report-table"
          columns={eventColumns}
          headingKey="student"
          dataSource={activity.slice(0, visibleCount)}
          rowKey="id"
          loading={!updatedAt && !error}
          pagination={false}
          tableLayout="fixed"
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={eventFilter ? 'Không có sự kiện phù hợp' : 'Chưa có sự kiện'} /> }}
        />
        {activity.length > visibleCount && (
          <div className="exam-report-more">
            <Button icon={<DownOutlined aria-hidden="true" />} iconPlacement="end" onClick={() => setVisibleCount((count) => count + EVENT_PAGE_SIZE)}>
              Xem thêm hoạt động
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
