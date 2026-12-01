import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Empty,
  Input,
  Modal,
  Space,
  Table,
  message,
} from 'antd';
import {
  ArrowRightOutlined,
  HistoryOutlined,
  KeyOutlined,
  LockOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import api from '../../api/client';
import PageHeader from '../../components/PageHeader';
import { requestAppFullscreen } from '../../utils/fullscreen';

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

      const latestStatus = ex.latest_attempt?.status;
      if (latestStatus === 'in_progress' || ex.can_take) {
        navigate(`/student/exam-room/${ex.id}`);
      } else if (ex.latest_attempt?.id) {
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
    const completed = exams.filter(
      (e) => e.latest_attempt && e.latest_attempt.status !== 'in_progress',
    ).length;
    const notStarted = exams.filter((e) => !e.latest_attempt).length;
    return { all: exams.length, notStarted, inProgress, completed };
  }, [exams]);

  const filteredExams = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return exams.filter((e) => {
      if (statusFilter === 'not_started' && e.latest_attempt) return false;
      if (statusFilter === 'in_progress' && e.latest_attempt?.status !== 'in_progress') return false;
      if (
        statusFilter === 'completed'
        && (!e.latest_attempt || e.latest_attempt.status === 'in_progress')
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (e.title || '').toLowerCase().includes(q)
        || (e.classroom_name || '').toLowerCase().includes(q)
        || (e.exam_code || '').toLowerCase().includes(q)
      );
    });
  }, [exams, searchTerm, statusFilter]);

  const columns = [
    {
      title: 'Tên kỳ thi',
      dataIndex: 'title',
      key: 'title',
      render: (text, record) => (
        <div>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 13.5 }}>{text}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            {record.has_password ? (
              <span style={{ color: '#d97706', fontWeight: 600, marginRight: 6 }}>
                <LockOutlined style={{ marginRight: 3 }} />
                Có mật khẩu ·
              </span>
            ) : null}
            <span>{record.classroom_name || 'Tự do'}</span>
            {record.exam_code ? (
              <span>
                {' '}
                · <code style={{ fontSize: 11.5 }}>{record.exam_code}</code>
              </span>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      title: 'Hình thức',
      dataIndex: 'exam_type',
      key: 'exam_type',
      width: 130,
      render: (type) => (
        <span className={`app-pill ${type === 'matrix' ? 'app-pill--purple' : 'app-pill--blue'}`}>
          <span className="app-pill-dot" />
          {type === 'matrix' ? 'Đề ma trận' : 'Đề cố định'}
        </span>
      ),
    },
    {
      title: 'Thời gian thi',
      key: 'duration',
      width: 185,
      render: (_, record) => {
        const isClosed = record.status === 'closed';
        const isExpired = isClosed || (record.end_time && dayjs(record.end_time).isBefore(dayjs()));
        return (
          <div>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 13 }}>
              {record.duration_minutes} phút
            </div>
            <div style={{ fontSize: 12, color: isExpired ? '#dc2626' : 'var(--text-muted)', marginTop: 2 }}>
              {isClosed ? 'Đã đóng' : isExpired ? 'Đã kết thúc' : `Hạn: ${formatDate(record.end_time)}`}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Lượt đã thi',
      key: 'attempts',
      width: 110,
      render: (_, record) => (
        <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: 13 }}>
          {record.my_attempts_count ?? 0} / {record.max_attempts === 0 ? '∞' : record.max_attempts}
        </span>
      ),
    },
    {
      title: 'Điểm số',
      key: 'score',
      width: 150,
      render: (_, record) => {
        const latest = record.latest_attempt;
        if (!latest) {
          return <span className="app-pill app-pill--slate">Chưa thi</span>;
        }
        if (latest.status === 'in_progress') {
          return (
            <span className="app-pill app-pill--amber">
              <span className="app-pill-dot" />
              Đang thi
            </span>
          );
        }
        if (record.review_mode === 'no_review' || latest.total_score == null) {
          return <span className="app-pill app-pill--blue">Đã nộp (Ẩn điểm)</span>;
        }
        return (
          <span className="app-pill app-pill--green" style={{ fontWeight: 700 }}>
            {Number(latest.total_score).toFixed(2)} đ
          </span>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 220,
      align: 'right',
      render: (_, record) => {
        const latest = record.latest_attempt;
        const isInProgress = latest?.status === 'in_progress';
        const historyCount = record.attempts_history?.length || 0;

        return (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
            <Space size={6} wrap style={{ justifyContent: 'flex-end' }}>
              {isInProgress ? (
                <button
                  type="button"
                  className="pill-btn pill-btn--amber"
                  onClick={() => {
                    void requestAppFullscreen();
                    navigate(`/student/exam-room/${record.id}`);
                  }}
                >
                  Tiếp tục thi <ArrowRightOutlined />
                </button>
              ) : record.can_take ? (
                <button
                  type="button"
                  className="pill-btn pill-btn--blue"
                  onClick={() => {
                    void requestAppFullscreen();
                    navigate(`/student/exam-room/${record.id}`);
                  }}
                >
                  {latest ? 'Thi lại' : 'Vào thi'} <ArrowRightOutlined />
                </button>
              ) : null}

              {!isInProgress && latest?.id ? (
                <button
                  type="button"
                  className="pill-btn pill-btn--green"
                  onClick={() => navigate(`/student/exam-result/${latest.id}`)}
                >
                  Xem kết quả
                </button>
              ) : null}

              {!isInProgress && !record.can_take && !latest ? (
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Chưa mở / Hết hạn</span>
              ) : null}
            </Space>

            {historyCount > 0 ? (
              <Button
                type="link"
                size="small"
                icon={<HistoryOutlined />}
                style={{ padding: 0, height: 'auto', fontSize: 12, color: 'var(--text-secondary)' }}
                onClick={() => setHistoryExam(record)}
              >
                Lịch sử ({historyCount} lượt)
              </Button>
            ) : null}
          </div>
        );
      },
    },
  ];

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
        status === 'in_progress' ? (
          <span className="app-pill app-pill--amber">
            <span className="app-pill-dot" />
            Đang làm
          </span>
        ) : (
          <span className="app-pill app-pill--green">
            <span className="app-pill-dot" />
            Đã nộp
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
        return <span style={{ fontWeight: 700, color: '#059669' }}>{Number(score).toFixed(2)} đ</span>;
      },
    },
    {
      title: 'Nộp lúc',
      dataIndex: 'submitted_at',
      key: 'submitted_at',
      render: (val) => (val ? dayjs(val).format('DD/MM/YYYY HH:mm') : '—'),
    },
    {
      title: '',
      key: 'action',
      width: 110,
      align: 'right',
      render: (_, row) =>
        row.status === 'in_progress' ? (
          <button
            type="button"
            className="pill-btn pill-btn--amber"
            onClick={() => {
              const exId = historyExam.id;
              setHistoryExam(null);
              void requestAppFullscreen();
              navigate(`/student/exam-room/${exId}`);
            }}
          >
            Tiếp tục
          </button>
        ) : (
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
        title="Kỳ thi Trắc nghiệm Trực tuyến"
        subtitle="Tham gia phòng thi nhanh bằng mã hoặc theo dõi các kỳ thi được giao."
        extra={
          <Button icon={<ReloadOutlined />} loading={loading} onClick={fetchAllExams}>
            Làm mới
          </Button>
        }
      />

      <section className="student-exams-hero" aria-label="Tham gia kỳ thi">
        <div className="student-exams-intro">
          <span className="student-eyebrow">SẴN SÀNG CHINH PHỤC TRI THỨC</span>
          <h2>Mỗi kỳ thi, một bước tiến.</h2>
          <p>Theo dõi lịch thi và tham gia các kỳ thi được giao từ lớp học của bạn.</p>
          <div className="student-exams-books" aria-hidden="true">
            <span>KNOWLEDGE</span><span>PRACTICE</span><span>BETTER FUTURE</span>
          </div>
        </div>
        <div className="student-quick-entry">
          <div className="student-quick-entry-heading"><span className="kpi-icon kpi-icon--blue"><KeyOutlined /></span><div><h2>Vào thi nhanh</h2><p>Nhập mã phòng do giáo viên cung cấp để tham gia kỳ thi ngay lập tức.</p></div></div>
          <label htmlFor="student-exam-code">Mã phòng thi</label>
          <Input
            id="student-exam-code"
            prefix={<KeyOutlined />}
            placeholder="Ví dụ: EXAMFIX01"
            value={examCodeInput}
            onChange={(e) => setExamCodeInput(e.target.value.toUpperCase())}
            onPressEnter={handleJoinByCode}
          />
          <Button type="primary" block loading={joiningByCode} onClick={handleJoinByCode} icon={<ArrowRightOutlined />} iconPlacement="end">Vào thi nhanh</Button>
        </div>
      </section>

      {error ? (
        <div
          className="soft-banner soft-banner--red"
          style={{
            marginBottom: 16,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <span>{error}</span>
          <Button size="small" icon={<ReloadOutlined />} onClick={fetchAllExams}>
            Thử lại
          </Button>
        </div>
      ) : null}

      <Card className="app-card student-exams-list" title="Danh sách kỳ thi" styles={{ body: { padding: 0 } }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #eef2f7' }}>
          <div className="app-toolbar" style={{ marginBottom: 0 }}>
            <div className="app-toolbar-filters">
              <Input
                allowClear
                prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                aria-label="Tìm kỳ thi"
                placeholder="Tìm tên kỳ thi, lớp học, mã phòng..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ width: 270 }}
              />
            </div>

            <div className="filter-pills">
              {[
                { key: 'all', label: `Tất cả (${counts.all})` },
                { key: 'not_started', label: `Chưa thi (${counts.notStarted})` },
                { key: 'in_progress', label: `Đang thi (${counts.inProgress})` },
                { key: 'completed', label: `Đã hoàn thành (${counts.completed})` },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`filter-pill-btn${statusFilter === item.key ? ' is-active' : ''}`}
                  aria-pressed={statusFilter === item.key}
                  onClick={() => setStatusFilter(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <Table
          className="app-table"
          rowKey="id"
          loading={loading}
          dataSource={filteredExams}
          columns={columns}
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  exams.length === 0
                    ? 'Hiện chưa có kỳ thi nào được giao cho lớp của bạn.'
                    : 'Không tìm thấy kỳ thi phù hợp với bộ lọc hiện tại.'
                }
              />
            ),
          }}
        />
      </Card>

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
        <Table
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
