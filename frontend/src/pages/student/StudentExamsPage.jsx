import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Alert,
  Empty,
  Input,
  Modal,
  message,
} from 'antd';
import {
  ArrowRightOutlined,
  DownOutlined,
  HistoryOutlined,
  LockOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import api from '../../api/client';
import RecordTable from '../../components/ui/RecordTable';
import PageHeader from '../../components/PageHeader';
import { enterExamWithRules } from '../../utils/enterExam';

const isUnavailable = exam => !exam.can_take && !exam.can_resume &&
    (exam.status === 'closed' || (exam.start_time && dayjs(exam.start_time).isAfter(dayjs())) ||
      (exam.end_time && dayjs(exam.end_time).isBefore(dayjs())));
const isCompletedAttempt = ({ status }) => ['submitted', 'auto_submitted', 'violated'].includes(status);
const hasSubmitted = (exam) => exam.attempts_history?.some(isCompletedAttempt);
const PAGE_SIZE = 6;

export default function StudentExamsPage() {
  const navigate = useNavigate();
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [examCodeInput, setExamCodeInput] = useState('');
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [joiningByCode, setJoiningByCode] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [historyExam, setHistoryExam] = useState(null);

  const fetchAllExams = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/student/exams');
      setExams(Array.isArray(res.data) ? res.data : res.data?.exams || []);
    } catch (err) {
      const msg = err.response?.data?.message || 'Không thể tải danh sách kỳ thi.';
      setError(msg);
      message.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchAllExams();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchAllExams]);

  const handleJoinByCode = async () => {
    if (joiningByCode) return;
    const code = examCodeInput.trim().toUpperCase();
    if (!code) {
      setJoinError('Vui lòng nhập mã phòng thi.');
      return;
    }

    setJoiningByCode(true);
    setJoinError('');
    try {
      const res = await api.post('/student/exams/find-by-code', { exam_code: code });
      const ex = res.data?.exam;
      if (!ex) {
        setJoinError('Không tìm thấy đề thi với mã này.');
        return;
      }

      if (ex.can_resume || ex.can_take) {
        setJoinOpen(false);
        enterExam(ex);
      } else if (ex.latest_attempt?.id && ex.latest_attempt.status !== 'in_progress') {
        setJoinOpen(false);
        navigate(`/student/exam-result/${ex.latest_attempt.id}`);
      } else {
        setJoinError('Đề thi hiện không trong thời gian mở.');
      }
    } catch (err) {
      setJoinError(err.response?.data?.message || 'Không tìm thấy kỳ thi phù hợp.');
    } finally {
      setJoiningByCode(false);
    }
  };

  const formatDate = (val) => (val ? dayjs(val).format('DD/MM/YYYY HH:mm') : 'Không giới hạn');

  const counts = useMemo(() => {
    const inProgress = exams.filter((e) => e.latest_attempt?.status === 'in_progress').length;
    const completed = exams.filter(hasSubmitted).length;
    const notStarted = exams.filter((e) => !e.latest_attempt && e.can_take).length;
    return { all: exams.length, notStarted, inProgress, completed };
  }, [exams]);

  const filteredExams = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return exams.filter((e) => {
      if (statusFilter === 'not_started' && (e.latest_attempt || !e.can_take)) return false;
      if (statusFilter === 'unavailable' && !isUnavailable(e)) return false;
      if (statusFilter === 'in_progress' && e.latest_attempt?.status !== 'in_progress') return false;
      if (statusFilter === 'completed' && !hasSubmitted(e)) return false;
      if (!q) return true;
      return (
        (e.title || '').toLowerCase().includes(q)
        || (e.classroom_name || '').toLowerCase().includes(q)
        || (e.exam_code || '').toLowerCase().includes(q)
      );
    });
  }, [exams, searchTerm, statusFilter]);


  const enterExam = (exam) => enterExamWithRules(exam, navigate);

  const examStatus = (exam) => {
    if (exam.latest_attempt?.status === 'in_progress') return ['Đang làm dở', 'amber'];
    if (exam.can_take) return [exam.attempts_history?.some(({ status }) => status === 'cancelled') ? 'Có thể thi lại' : 'Được bắt đầu', 'blue'];
    if (exam.latest_attempt) return ['Đã nộp', 'green'];
    if (exam.status === 'closed' || (exam.end_time && dayjs(exam.end_time).isBefore(dayjs()))) return ['Đã kết thúc', 'slate'];
    if (exam.attempts_history?.length) return ['Đã hủy lượt thi', 'slate'];
    return ['Chưa mở', 'slate'];
  };

  const historyColumns = [
    {
      title: 'Lần thi',
      dataIndex: 'attempt_number',
      key: 'attempt_number',
      width: 90,
      render: (n) => <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>Lần {n}</span>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status) =>
        status === 'cancelled' ? <span className="app-pill app-pill--slate">Đã hủy</span> : status === 'in_progress' ? (
          <span className="app-pill app-pill--amber">
            <span className="app-pill-dot" />
            Đang làm
          </span>
        ) : (
          <span className="app-pill app-pill--green">
            <span className="app-pill-dot" />
            {status === 'violated' ? 'Đã thu bài' : status === 'auto_submitted' ? 'Tự động nộp' : 'Đã nộp'}
          </span>
        ),
    },
    {
      title: 'Số câu đúng',
      key: 'correct',
      width: 120,
      render: (_, row) => {
        if (historyExam?.review_mode === 'no_review' || row.correct_count == null) {
          return <span style={{ color: 'var(--text-muted)' }}>—</span>;
        }
        return `${row.correct_count} / ${row.total_questions ?? '?'}`;
      },
    },
    {
      title: 'Điểm số',
      dataIndex: 'total_score',
      key: 'total_score',
      width: 110,
      render: (score) => {
        if (historyExam?.review_mode === 'no_review' || score == null) {
          return <span style={{ color: 'var(--text-muted)' }}>Ẩn</span>;
        }
        return <span style={{ fontWeight: 700, color: 'var(--success)' }}>{Number(score).toFixed(2)} đ</span>;
      },
    },
    {
      title: 'Thời điểm nộp / hủy',
      dataIndex: 'submitted_at',
      key: 'submitted_at',
      render: (val, row) => row.cancelled_at || val ? formatDate(row.cancelled_at || val) : '—',
    },
    {
      title: '',
      key: 'actions',
      width: 110,
      align: 'right',
      render: (_, row) =>
        row.status === 'in_progress' ? (historyExam?.can_resume ? (
          <button
            type="button"
            className="pill-btn pill-btn--amber"
            onClick={() => {
              const exam = historyExam;
              setHistoryExam(null);
              enterExam(exam);
            }}
          >
            Tiếp tục
          </button>
        ) : null) : (
          <button
            type="button"
            className="pill-btn pill-btn--blue"
            onClick={() => {
              setHistoryExam(null);
              navigate(`/student/exam-result/${row.id}`);
            }}
          >
            Chi tiết
          </button>
        ),
    },
  ];

  const examColumns = [
    {
      title: 'Kỳ thi', key: 'exam', width: '26%',
      render: (_, exam) => (
        <div>
          <strong className="student-exam-row-title">{exam.title}</strong>
          <div className="student-exam-secondary">
            <span>{exam.classroom_name || exam.subject?.name || 'Thi tự do'}</span>
            {exam.exam_code && <span> · {exam.exam_code}</span>}
            {exam.has_password && <LockOutlined className="student-exam-lock" aria-label="Có mật khẩu" title="Có mật khẩu" />}
          </div>
        </div>
      ),
    },
    {
      title: 'Hạn thi', key: 'deadline', width: '16%',
      render: (_, exam) => (
        <div>
          {exam.end_time ? <time dateTime={exam.end_time}>{formatDate(exam.end_time)}</time> : 'Không giới hạn'}
          <div className="student-exam-secondary">{exam.duration_minutes} phút</div>
        </div>
      ),
    },
    {
      title: 'Lượt thi', key: 'attempts', align: 'center', width: '9%',
      render: (_, exam) => `${exam.my_attempts_count ?? 0}/${exam.max_attempts === 0 ? '∞' : exam.max_attempts}`,
    },
    {
      title: 'Điểm gần nhất', key: 'score', align: 'center', width: '12%',
      render: (_, exam) => {
        const latest = exam.latest_attempt?.status === 'in_progress'
          ? exam.attempts_history?.find(isCompletedAttempt)
          : exam.latest_attempt;
        if (latest && exam.review_mode === 'no_review') return <span className="student-exam-secondary">Ẩn</span>;
        return latest?.total_score != null
          ? <strong>{Number(latest.total_score).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}</strong>
          : <span className="student-exam-secondary">—</span>;
      },
    },
    {
      title: 'Trạng thái', key: 'status', width: '13%',
      render: (_, exam) => {
        const [label, color] = examStatus(exam);
        const opensLater = !exam.can_take && !exam.latest_attempt && exam.start_time && dayjs(exam.start_time).isAfter(dayjs());
        return (
          <div>
            <span className={`app-pill app-pill--wrap app-pill--${color}`}><span className="app-pill-dot" />{label}</span>
            {opensLater && <div className="student-exam-secondary">Mở lúc {formatDate(exam.start_time)}</div>}
          </div>
        );
      },
    },
    {
      title: 'Thao tác', key: 'actions',
      render: (_, exam) => {
        const latest = exam.latest_attempt;
        const hasCancelled = exam.attempts_history?.some(({ status }) => status === 'cancelled');
        return (
          <div className="student-exam-row-actions">
            {(exam.can_resume || exam.can_take) && <Button type="primary" onClick={() => enterExam(exam)}>
              {exam.can_resume ? 'Tiếp tục' : hasCancelled ? 'Vào thi lại' : 'Vào thi'}
            </Button>}
            {latest?.id && latest.status !== 'in_progress' && (
              <button type="button" className="student-exam-link" onClick={() => navigate('/student/exam-result/' + latest.id)}>
                Xem biên nhận
              </button>
            )}
            {exam.attempts_history?.length > 0 && (
              <button type="button" className="student-exam-link" onClick={() => setHistoryExam(exam)}>
                <HistoryOutlined aria-hidden="true" /> Lịch sử
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="student-page student-exams">
      <PageHeader
        title="Kỳ thi trực tuyến"
        extra={
          <div className="student-exam-header-actions">
            <Button icon={<ArrowRightOutlined aria-hidden="true" />} onClick={() => { setJoinError(''); setJoinOpen(true); }}>
              Vào bằng mã phòng
            </Button>
            <Button icon={<ReloadOutlined />} aria-label="Làm mới danh sách kỳ thi" loading={loading} onClick={fetchAllExams} />
          </div>
        }
      />

      <div className="student-exam-toolbar">
        <Input
          aria-label="Tìm kỳ thi"
          allowClear
          prefix={<SearchOutlined aria-hidden="true" />}
          placeholder="Tìm theo tên kỳ thi, mã phòng hoặc lớp"
          value={searchTerm}
          onChange={(event) => { setSearchTerm(event.target.value); setVisibleCount(PAGE_SIZE); }}
        />
        <div className="filter-pills" role="group" aria-label="Lọc theo tiến độ">
          {[
            ['all', 'Tất cả', counts.all], ['not_started', 'Chưa làm', counts.notStarted],
            ['in_progress', 'Đang làm', counts.inProgress], ['completed', 'Đã nộp', counts.completed],
            ['unavailable', 'Chưa mở / Hết hạn', exams.filter(isUnavailable).length],
          ].map(([key, label, count]) => (
            <button type="button" key={key} className={statusFilter === key ? 'filter-pill-btn is-active' : 'filter-pill-btn'}
              aria-pressed={statusFilter === key} aria-label={label + ' (' + count + ')'}
              onClick={() => { setStatusFilter(key); setVisibleCount(PAGE_SIZE); }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <Alert type="error" showIcon title={error} action={<Button onClick={fetchAllExams}>Thử lại</Button>} />
      ) : (
        <>
          <section className="app-card student-exam-list" aria-label="Danh sách kỳ thi">
            <RecordTable
              className="app-table student-exam-table"
              columns={examColumns}
              dataSource={filteredExams.slice(0, visibleCount)}
              rowKey="id"
              loading={loading}
              pagination={false}
              tableLayout="fixed"
              mobileRender={(_, cell) => (
                <>
                  <div className="student-exam-mobile-heading">{cell('exam')}{cell('status')}</div>
                  <dl>
                    <div><dt>Hạn thi</dt><dd>{cell('deadline')}</dd></div>
                    <div><dt>Lượt thi</dt><dd>{cell('attempts')}</dd></div>
                    <div><dt>Điểm gần nhất</dt><dd>{cell('score')}</dd></div>
                  </dl>
                  {cell('actions')}
                </>
              )}
              locale={{
                emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={exams.length ? 'Không tìm thấy kỳ thi phù hợp.' : 'Bạn chưa được giao hoặc tham gia kỳ thi nào.'} />,
              }}
            />
          </section>
          {filteredExams.length > visibleCount && (
            <div className="student-exam-more">
              <Button color="primary" variant="outlined" icon={<DownOutlined aria-hidden="true" />} iconPlacement="end"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>
                Xem thêm kỳ thi
              </Button>
            </div>
          )}
        </>
      )}

      <Modal
        title="Vào thi bằng mã phòng"
        open={joinOpen}
        onCancel={() => { if (!joiningByCode) setJoinOpen(false); }}
        onOk={handleJoinByCode}
        confirmLoading={joiningByCode}
        okText="Vào thi"
        cancelText="Hủy"
      >
        <label className="student-exam-code-label" htmlFor="student-exam-code">Mã phòng thi</label>
        <Input
          id="student-exam-code"
          placeholder="Nhập mã phòng"
          autoFocus
          autoComplete="off"
          disabled={joiningByCode}
          status={joinError ? 'error' : ''}
          aria-invalid={Boolean(joinError)}
          aria-describedby={joinError ? 'student-exam-code-error' : undefined}
          value={examCodeInput}
          onPressEnter={handleJoinByCode}
          onChange={(event) => { setExamCodeInput(event.target.value.toUpperCase()); setJoinError(''); }}
        />
        {joinError && <p id="student-exam-code-error" className="kttn-text-danger" role="alert">{joinError}</p>}
      </Modal>

      <Modal
        title={`Lịch sử làm bài: ${historyExam?.title || ''}`}
        open={Boolean(historyExam)}
        onCancel={() => setHistoryExam(null)}
        footer={[
          <Button key="close" onClick={() => setHistoryExam(null)}>
            Đóng
          </Button>,
        ]}
        width={740}
      >
        <RecordTable
          className="app-table"
          rowKey="id"
          dataSource={historyExam?.attempts_history || []}
          columns={historyColumns}
          pagination={false}
          scroll={{ x: 'max-content' }}
          size="small"
        />
      </Modal>
    </div>
  );
}
