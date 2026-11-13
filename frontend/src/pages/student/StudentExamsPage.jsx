import { useEffect, useState } from 'react';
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
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import api from '../../api/client';
import PageHeader from '../../components/PageHeader';

export default function StudentExamsPage() {
  const navigate = useNavigate();
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);

  const [examCodeInput, setExamCodeInput] = useState('');
  const [joiningByCode, setJoiningByCode] = useState(false);

  const [historyExam, setHistoryExam] = useState(null);

  const fetchAllExams = async () => {
    setLoading(true);
    try {
      const res = await api.get('/student/exams');
      setExams(res.data?.exams || []);
    } catch {
      message.error('Không thể tải danh sách kỳ thi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchAllExams();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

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

  const columns = [
    {
      title: 'Tên kỳ thi',
      dataIndex: 'title',
      key: 'title',
      render: (text, record) => (
        <div>
          <div style={{ fontWeight: 600, color: '#0f172a', fontSize: 13.5 }}>{text}</div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
            {record.has_password ? (
              <span style={{ color: '#d97706', fontWeight: 500, marginRight: 6 }}>
                <LockOutlined style={{ marginRight: 3 }} />
                Có mật khẩu ·
              </span>
            ) : null}
            <span>{record.classroom_name || 'Tự do'}</span>
            {record.exam_code ? (
              <span> · <code style={{ fontSize: 11.5 }}>{record.exam_code}</code></span>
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
          {type === 'matrix' ? 'Đề ma trận' : 'Đề cố định'}
        </span>
      ),
    },
    {
      title: 'Thời gian thi',
      key: 'duration',
      width: 190,
      render: (_, record) => {
        const isExpired = record.end_time && dayjs(record.end_time).isBefore(dayjs());
        return (
          <div>
            <div style={{ fontWeight: 500, color: '#0f172a', fontSize: 13 }}>
              {record.duration_minutes} phút
            </div>
            <div style={{ fontSize: 12, color: isExpired ? '#dc2626' : '#64748b', marginTop: 2 }}>
              {isExpired ? 'Đã kết thúc' : `Hạn: ${formatDate(record.end_time)}`}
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
        <span style={{ fontWeight: 500, color: '#334155', fontSize: 13 }}>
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
          return <span className="app-pill app-pill--amber">Đang thi</span>;
        }
        if (record.review_mode === 'no_review' || latest.total_score == null) {
          return <span className="app-pill app-pill--blue">Đã nộp (Ẩn điểm)</span>;
        }
        return (
          <span style={{ fontWeight: 700, fontSize: 14, color: '#16a34a' }}>
            {Number(latest.total_score).toFixed(2)} đ
          </span>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 190,
      render: (_, record) => {
        const latest = record.latest_attempt;
        const isInProgress = latest?.status === 'in_progress';
        const historyCount = record.attempts_history?.length || 0;

        return (
          <Space direction="vertical" size={2}>
            <Space size={10} wrap>
              {isInProgress ? (
                <Button
                  type="link"
                  size="small"
                  style={{ padding: 0, fontWeight: 600 }}
                  onClick={() => navigate(`/student/exam-room/${record.id}`)}
                >
                  Tiếp tục thi <ArrowRightOutlined />
                </Button>
              ) : record.can_take ? (
                <Button
                  type="link"
                  size="small"
                  style={{ padding: 0, fontWeight: 600 }}
                  onClick={() => navigate(`/student/exam-room/${record.id}`)}
                >
                  {latest ? 'Thi lại' : 'Vào thi'} <ArrowRightOutlined />
                </Button>
              ) : null}

              {!isInProgress && latest?.id ? (
                <Button
                  type="link"
                  size="small"
                  style={{ padding: 0, color: '#475569' }}
                  onClick={() => navigate(`/student/exam-result/${latest.id}`)}
                >
                  Xem kết quả
                </Button>
              ) : null}

              {!isInProgress && !record.can_take && !latest ? (
                <span style={{ fontSize: 12, color: '#94a3b8' }}>Chưa mở / Hết hạn</span>
              ) : null}
            </Space>

            {historyCount > 0 ? (
              <Button
                type="link"
                size="small"
                icon={<HistoryOutlined />}
                style={{ padding: 0, height: 'auto', fontSize: 12, color: '#64748b' }}
                onClick={() => setHistoryExam(record)}
              >
                Lịch sử ({historyCount})
              </Button>
            ) : null}
          </Space>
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
      render: (n) => <span style={{ fontWeight: 600 }}>Lần {n}</span>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status) => {
        if (status === 'in_progress') {
          return <span className="app-pill app-pill--amber">Đang làm</span>;
        }
        return <span className="app-pill app-pill--green">Đã nộp</span>;
      },
    },
    {
      title: 'Số câu đúng',
      key: 'correct',
      width: 120,
      render: (_, row) => {
        if (historyExam?.review_mode === 'no_review' || row.correct_count == null) {
          return <span style={{ color: '#94a3b8' }}>—</span>;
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
          return <span style={{ color: '#94a3b8' }}>Ẩn</span>;
        }
        return <span style={{ fontWeight: 700, color: '#16a34a' }}>{Number(score).toFixed(2)} đ</span>;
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
      render: (_, row) => (
        row.status === 'in_progress' ? (
          <Button
            type="link"
            size="small"
            style={{ padding: 0 }}
            onClick={() => {
              const exId = historyExam.id;
              setHistoryExam(null);
              navigate(`/student/exam-room/${exId}`);
            }}
          >
            Tiếp tục
          </Button>
        ) : (
          <Button
            type="link"
            size="small"
            style={{ padding: 0 }}
            onClick={() => {
              setHistoryExam(null);
              navigate(`/student/exam-result/${row.id}`);
            }}
          >
            Chi tiết
          </Button>
        )
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Kỳ thi Trắc nghiệm Trực tuyến"
        subtitle="Các kỳ thi đã được giao và lịch sử làm bài của bạn."
        extra={(
          <Button
            type="primary"
            icon={<ReloadOutlined />}
            loading={loading}
            onClick={fetchAllExams}
          >
            Làm mới
          </Button>
        )}
      />

      <div
        style={{
          background: '#eff6ff',
          border: '1px solid #bfdbfe',
          borderRadius: 12,
          padding: '16px 20px',
          marginBottom: 20,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <div>
          <div style={{ fontWeight: 600, color: '#0f172a', fontSize: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeyOutlined style={{ color: '#2563eb' }} />
            Bạn có mã phòng thi?
          </div>
          <div style={{ fontSize: 13, color: '#475569', marginTop: 2 }}>
            Nhập mã do giáo viên cung cấp để tham gia nhanh vào phòng thi.
          </div>
        </div>

        <Space size={8} wrap>
          <Input
            placeholder="Nhập Mã phòng thi (VD: EXAMFIX01)"
            value={examCodeInput}
            onChange={(e) => setExamCodeInput(e.target.value)}
            onPressEnter={handleJoinByCode}
            style={{ width: 250, background: '#ffffff' }}
          />
          <Button
            type="primary"
            loading={joiningByCode}
            onClick={handleJoinByCode}
            icon={<ArrowRightOutlined />}
            iconPlacement="end"
          >
            Vào thi nhanh
          </Button>
        </Space>
      </div>

      <Card
        className="app-card"
        title="Kỳ thi được giao"
        styles={{ body: { padding: 0 } }}
      >
        <Table
          className="app-table"
          rowKey="id"
          loading={loading}
          dataSource={exams}
          columns={columns}
          pagination={{ pageSize: 10, showSizeChanger: false, hideOnSinglePage: true }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Hiện chưa có kỳ thi nào được giao cho lớp của bạn."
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
        width={700}
      >
        <Table
          className="app-table"
          rowKey="id"
          dataSource={historyExam?.attempts_history || []}
          columns={historyColumns}
          pagination={false}
          size="small"
        />
      </Modal>
    </div>
  );
}
