import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Alert,
  Spin,
  Empty,
  Input,
  Modal,
  message,
} from 'antd';
import {
  ArrowRightOutlined,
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
const hasSubmitted = exam => exam.attempts_history?.some(({ status }) =>
  ['submitted', 'auto_submitted', 'violated'].includes(status));

export default function StudentExamsPage() {
  const navigate = useNavigate();
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [examCodeInput, setExamCodeInput] = useState('');
  const [joiningByCode, setJoiningByCode] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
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
    const code = examCodeInput.trim().toUpperCase();
    if (!code) {
      message.warning('Vui lòng nhập mã phòng thi.');
      return;
    }

    setJoiningByCode(true);
    try {
      const res = await api.post('/student/exams/find-by-code', { exam_code: code });
      const ex = res.data?.exam;
      if (!ex) {
        message.error('Không tìm thấy đề thi với mã này.');
        return;
      }

      if (ex.can_resume || ex.can_take) {
        enterExam(ex);
      } else if (ex.latest_attempt?.id && ex.latest_attempt.status !== 'in_progress') {
        navigate(`/student/exam-result/${ex.latest_attempt.id}`);
      } else {
        message.warning('Đề thi hiện không trong thời gian mở.');
      }
    } catch (err) {
      message.error(err.response?.data?.message || 'Không tìm thấy kỳ thi phù hợp.');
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
      key: 'action',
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

  return (
    <div className="student-page student-exams">
      <PageHeader
        title="Kỳ thi trực tuyến"
        subtitle="Kỳ thi của lớp và kỳ thi bạn đã tham gia bằng mã phòng."
        extra={
          <Button icon={<ReloadOutlined />} loading={loading} onClick={fetchAllExams}>
            Làm mới
          </Button>
        }
      />

      <section className="app-card kttn-filter-card kttn-entry-card" aria-label="Vào thi nhanh">
        <label htmlFor="student-exam-code">Vào thi nhanh bằng mã phòng</label>
        <form className="kttn-entry-row" onSubmit={event => { event.preventDefault(); void handleJoinByCode(); }}>
          <Input id="student-exam-code" placeholder="Nhập mã phòng" value={examCodeInput}
            onChange={event => setExamCodeInput(event.target.value.toUpperCase())} />
          <Button type="primary" htmlType="submit" loading={joiningByCode} icon={<ArrowRightOutlined />}>Vào thi</Button>
        </form>
      </section>

      <div className="app-card kttn-filter-card kttn-exam-filter">
        <div><label htmlFor="student-exam-search">Tìm kỳ thi</label>
          <Input id="student-exam-search" allowClear prefix={<SearchOutlined />} placeholder="Tên kỳ thi, mã phòng hoặc lớp"
            value={searchTerm} onChange={event => setSearchTerm(event.target.value)} />
        </div>
        <div>
          <div className="kttn-filter-label">Tiến độ</div>
          <div className="filter-pills" role="group" aria-label="Lọc theo tiến độ">
            {[
              ['all', 'Tất cả', counts.all], ['not_started', 'Chưa làm', counts.notStarted],
              ['in_progress', 'Đang làm', counts.inProgress], ['completed', 'Đã nộp', counts.completed],
              ['unavailable', 'Chưa mở / Hết hạn', exams.filter(isUnavailable).length],
            ].map(([key, label, count]) => (
              <button type="button" key={key} className={statusFilter === key ? 'filter-pill-btn is-active' : 'filter-pill-btn'}
                aria-pressed={statusFilter === key} aria-label={label + ' (' + count + ')'} onClick={() => setStatusFilter(key)}>{label}</button>
            ))}
          </div>
        </div>
      </div>

      {error ? <Alert type="error" showIcon title={error} action={<Button onClick={fetchAllExams}>Thử lại</Button>} />
        : <Spin spinning={loading}>
          {filteredExams.length ? (
            <div className="kttn-exam-grid">
              {filteredExams.map(exam => {
                const [label, color] = examStatus(exam);
                const latest = exam.latest_attempt;
                const inProgress = latest?.status === 'in_progress';
                const canView = !inProgress && latest?.id;
                const hasCancelled = exam.attempts_history?.some(({ status }) => status === 'cancelled');
                return <article className="app-card kttn-exam-card" key={exam.id}>
                  <div className="kttn-exam-kicker"><span>{exam.classroom_name || exam.subject?.name || 'Thi tự do'}</span>
                    <span className={'app-pill app-pill--' + color}><span className="app-pill-dot" />{label}</span>
                  </div>
                  <h2>{exam.title}</h2>
                  <div className="kttn-exam-facts"><span>Hạn thi {formatDate(exam.end_time)}</span><span>{exam.duration_minutes} phút</span></div>
                  <div className="kttn-exam-facts">
                    <span>Lượt {exam.my_attempts_count ?? 0}/{exam.max_attempts === 0 ? '∞' : exam.max_attempts}</span>
                    <code>{exam.exam_code}</code>{exam.has_password && <span><LockOutlined /> Có mật khẩu</span>}
                  </div>
                  {canView && exam.review_mode !== 'no_review' && latest.total_score != null && <p>Điểm lượt gần nhất <strong>{Number(latest.total_score).toLocaleString('vi-VN')}</strong></p>}
                  <div className="kttn-exam-actions">
                    {(exam.can_resume || exam.can_take) && <Button type="primary" onClick={() => enterExam(exam)}>{exam.can_resume ? 'Tiếp tục' : hasCancelled ? 'Vào thi lại' : 'Vào thi'}</Button>}
                    {canView && <Button onClick={() => navigate('/student/exam-result/' + latest.id)}>Xem biên nhận</Button>}
                    {exam.attempts_history?.length > 0 && <Button type="text" icon={<HistoryOutlined />} onClick={() => setHistoryExam(exam)}>Lịch sử</Button>}
                    {!inProgress && !exam.can_take && !latest && exam.start_time && dayjs(exam.start_time).isAfter(dayjs()) &&
                      <span>Mở lúc {formatDate(exam.start_time)}</span>}
                  </div>
                </article>;
              })}
            </div>
          ) : !loading && <Empty className="app-card kttn-filter-card" image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={exams.length ? 'Không tìm thấy kỳ thi phù hợp.' : 'Bạn chưa được giao hoặc tham gia kỳ thi nào.'} />}
        </Spin>}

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
