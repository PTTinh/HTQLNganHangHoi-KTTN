import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Table,
  Button,
  Space,
  Input,
  message,
  Popconfirm,
  Modal,
  Descriptions,
  Empty,
} from 'antd';
import {
  BarChartOutlined,
  CheckOutlined,
  CloseCircleOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  LockOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  SendOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';
import PageHeader from '../../components/PageHeader';
import useDebouncedValue from '../../hooks/useDebouncedValue';

const STATUS_META = {
  published: { label: 'Đang mở', cls: 'app-pill--green' },
  draft: { label: 'Bản nháp', cls: 'app-pill--slate' },
  closed: { label: 'Đã đóng', cls: 'app-pill--red' },
};

const DIFFICULTY_LABELS = {
  remember: 'Nhận biết',
  understand: 'Thông hiểu',
  apply: 'Vận dụng',
  high_apply: 'Vận dụng cao',
};

const FILTER_OPTIONS = [
  { key: '', label: 'Tất cả' },
  { key: 'published', label: 'Đang mở' },
  { key: 'draft', label: 'Bản nháp' },
  { key: 'closed', label: 'Đã đóng' },
];

export default function ExamsPage() {
  const [exams, setExams] = useState([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const latestRequestRef = useRef(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [previewExam, setPreviewExam] = useState(null);
  const [previewLoadingId, setPreviewLoadingId] = useState(null);
  const [mutatingId, setMutatingId] = useState(null);
  const navigate = useNavigate();

  const handlePreview = async (id) => {
    setPreviewLoadingId(id);
    try {
      const res = await api.get(`/teacher/exams/${id}/preview`);
      setPreviewExam(res.data);
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể xem trước đề thi.');
    } finally {
      setPreviewLoadingId(null);
    }
  };

  const fetchExams = useCallback(
    async (page = 1) => {
      const requestId = ++latestRequestRef.current;
      setLoading(true);
      setErrorMsg('');
      try {
        const res = await api.get('/teacher/exams', {
          params: {
            page,
            per_page: 10,
            search: debouncedSearch || undefined,
            status: statusFilter || undefined,
          },
        });
        if (requestId !== latestRequestRef.current) return;
        setExams(res.data.data || []);
        setPagination({ current: res.data.current_page, pageSize: 10, total: res.data.total });
      } catch (err) {
        if (requestId === latestRequestRef.current) {
          const msg = err.response?.data?.message || 'Không thể tải danh sách đề thi.';
          setErrorMsg(msg);
          message.error(msg);
        }
      } finally {
        if (requestId === latestRequestRef.current) setLoading(false);
      }
    },
    [debouncedSearch, statusFilter]
  );

  useEffect(() => {
    const load = setTimeout(() => {
      fetchExams();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchExams]);

  const handlePublish = async (id) => {
    setMutatingId(id);
    try {
      await api.post(`/teacher/exams/${id}/publish`);
      message.success('Đã phát hành đề thi!');
      fetchExams(pagination.current);
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể phát hành đề thi.');
    } finally {
      setMutatingId(null);
    }
  };

  const handleClose = async (id) => {
    setMutatingId(id);
    try {
      await api.post(`/teacher/exams/${id}/close`);
      message.success('Đã đóng đề thi!');
      fetchExams(pagination.current);
    } catch {
      message.error('Thao tác thất bại.');
    } finally {
      setMutatingId(null);
    }
  };

  const handleDelete = async (id) => {
    setMutatingId(id);
    try {
      await api.delete(`/teacher/exams/${id}`);
      message.success('Đã xóa kỳ thi.');
      fetchExams(pagination.current);
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể xóa kỳ thi.');
    } finally {
      setMutatingId(null);
    }
  };

  const handleDuplicate = async (id) => {
    setMutatingId(id);
    try {
      const res = await api.post(`/teacher/exams/${id}/duplicate`);
      message.success(res.data.message);
      fetchExams(pagination.current);
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể nhân bản đề thi.');
    } finally {
      setMutatingId(null);
    }
  };

  const columns = [
    {
      title: 'Tên kỳ thi',
      dataIndex: 'title',
      key: 'title',
      render: (title, r) => (
        <div>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 14 }}>
            {title}
          </div>
          <div
            style={{
              fontSize: 12,
              color: 'var(--text-muted)',
              marginTop: 4,
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 6,
            }}
          >
            {r.subject?.name && <span>Môn: {r.subject.name}</span>}
            <span>·</span>
            <span className="classroom-code-pill" style={{ padding: '2px 7px', fontSize: 11.5 }}>
              {r.exam_code}
            </span>
            {r.has_password && (
              <span className="app-pill app-pill--amber">
                <LockOutlined /> Có mật khẩu
              </span>
            )}
            {r.teacher?.full_name && <span>· {r.teacher.full_name}</span>}
          </div>
        </div>
      ),
    },
    {
      title: 'Hình thức',
      dataIndex: 'exam_type',
      key: 'exam_type',
      width: 120,
      render: (type) => (
        <span className={`app-pill ${type === 'fixed' ? 'app-pill--blue' : 'app-pill--purple'}`}>
          {type === 'fixed' ? 'Cố định' : 'Ma trận'}
        </span>
      ),
    },
    {
      title: 'Thời gian',
      key: 'time',
      width: 175,
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
            {r.duration_minutes} phút
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            {new Date(r.start_time).toLocaleDateString('vi-VN')} –{' '}
            {new Date(r.end_time).toLocaleDateString('vi-VN')}
          </div>
        </div>
      ),
    },
    {
      title: 'Lượt thi',
      dataIndex: 'attempts_count',
      key: 'attempts',
      width: 95,
      render: (c) => (
        <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{c || 0}</span>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (st) => {
        const s = STATUS_META[st] || { label: st, cls: 'app-pill--slate' };
        return <span className={`app-pill ${s.cls}`}>{s.label}</span>;
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 280,
      align: 'right',
      render: (_, r) => {
        const isBusy = mutatingId === r.id;
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
            <Space size={6} wrap>
              <Button
                size="small"
                className="pill-btn pill-btn--blue"
                icon={<EyeOutlined />}
                loading={previewLoadingId === r.id}
                onClick={() => handlePreview(r.id)}
              >
                Xem thử
              </Button>
              <Button
                size="small"
                className="pill-btn pill-btn--blue"
                icon={<BarChartOutlined />}
                onClick={() => navigate(`/teacher/exams/${r.id}/report`)}
              >
                Thống kê
              </Button>
              <Button
                size="small"
                className="pill-btn pill-btn--blue"
                icon={<EditOutlined />}
                onClick={() => navigate(`/teacher/exams/${r.id}/edit`)}
              >
                Sửa
              </Button>
            </Space>

            <Space size={6} wrap>
              <Button
                size="small"
                className="pill-btn pill-btn--blue"
                icon={<CopyOutlined />}
                loading={isBusy}
                onClick={() => handleDuplicate(r.id)}
              >
                Nhân bản
              </Button>
              {(r.status === 'draft' || r.status === 'closed') && (
                <Button
                  size="small"
                  className="pill-btn pill-btn--green"
                  icon={<SendOutlined />}
                  loading={isBusy}
                  onClick={() => handlePublish(r.id)}
                >
                  Phát hành
                </Button>
              )}
              {r.status === 'published' && (
                <Button
                  size="small"
                  className="pill-btn pill-btn--amber"
                  icon={<CloseCircleOutlined />}
                  loading={isBusy}
                  onClick={() => handleClose(r.id)}
                >
                  Đóng đề
                </Button>
              )}
              {r.attempts_count === 0 && (
                <Popconfirm
                  title="Xóa đề thi này?"
                  onConfirm={() => handleDelete(r.id)}
                  okText="Xóa"
                  cancelText="Hủy"
                >
                  <Button
                    size="small"
                    className="pill-btn pill-btn--red"
                    icon={<DeleteOutlined />}
                    disabled={isBusy}
                    aria-label="Xóa kỳ thi"
                  />
                </Popconfirm>
              )}
            </Space>
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Quản lý Đề thi & Kỳ thi"
        subtitle="Tạo, chỉnh sửa và quản lý các kỳ thi trắc nghiệm trực tuyến."
        extra={
          <Space wrap>
            <Button
              icon={<ReloadOutlined />}
              loading={loading}
              onClick={() => fetchExams(pagination.current)}
            >
              Làm mới
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate('/teacher/exams/create')}
            >
              Tạo kỳ thi mới
            </Button>
          </Space>
        }
      />

      {errorMsg && (
        <div role="alert" className="soft-banner soft-banner--red" style={{ marginBottom: 16 }}>
          <div className="soft-banner-content">
            <ExclamationCircleOutlined />
            <span>{errorMsg}</span>
          </div>
          <Button size="small" onClick={() => fetchExams(1)}>
            Thử lại
          </Button>
        </div>
      )}

      <div
        className="app-toolbar"
        style={{ justifyContent: 'space-between', marginBottom: 16 }}
      >
        <Input
          placeholder="Tìm kiếm theo tên kỳ thi, mã phòng..."
          prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 300 }}
          allowClear
        />

        <div className="filter-pills" role="group" aria-label="Lọc theo trạng thái kỳ thi">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.key || 'all'}
              type="button"
              className={`filter-pill-btn ${statusFilter === opt.key ? 'is-active' : ''}`}
              aria-pressed={statusFilter === opt.key}
              onClick={() => setStatusFilter(opt.key)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <Card
        className="app-card"
        variant="borderless"
        title={`Danh sách đề thi · ${pagination.total} kỳ thi`}
        styles={{ body: { padding: 0 } }}
      >
        <Table
          className="app-table"
          dataSource={exams}
          columns={columns}
          rowKey="id"
          loading={loading}
          scroll={{ x: 'max-content' }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Không có đề thi nào phù hợp"
              />
            ),
          }}
          pagination={{
            ...pagination,
            showSizeChanger: false,
            onChange: (page) => fetchExams(page),
            showTotal: (total) => `Tổng cộng ${total} kỳ thi`,
          }}
        />
      </Card>

      <Modal
        title={`Xem thử đề thi: ${previewExam?.exam?.title || ''}`}
        open={Boolean(previewExam)}
        onCancel={() => setPreviewExam(null)}
        width={880}
        footer={[
          <Button key="close" type="primary" onClick={() => setPreviewExam(null)}>
            Đóng
          </Button>,
        ]}
      >
        {previewExam && (
          <div>
            <Descriptions
              bordered
              size="small"
              column={{ xs: 1, sm: 2, md: 3 }}
              style={{ marginBottom: 18 }}
            >
              <Descriptions.Item label="Mã đề">
                <span className="classroom-code-pill">{previewExam.exam.exam_code}</span>
              </Descriptions.Item>
              <Descriptions.Item label="Thời lượng">
                {previewExam.exam.duration_minutes} phút
              </Descriptions.Item>
              <Descriptions.Item label="Tổng số câu">
                {previewExam.total_questions} câu
              </Descriptions.Item>
              <Descriptions.Item label="Thang điểm">
                {previewExam.exam.total_score_scale} điểm
              </Descriptions.Item>
              <Descriptions.Item label="Hình thức">
                <span
                  className={`app-pill ${
                    previewExam.exam.exam_type === 'fixed' ? 'app-pill--blue' : 'app-pill--purple'
                  }`}
                >
                  {previewExam.exam.exam_type === 'fixed' ? 'Đề cố định' : 'Đề ma trận'}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="Môn">{previewExam.exam.subject?.name}</Descriptions.Item>
            </Descriptions>

            <div style={{ maxHeight: 520, overflowY: 'auto', paddingRight: 6 }}>
              {previewExam.questions.map((q) => (
                <div
                  key={q.question_id || q.order}
                  style={{
                    padding: 16,
                    marginBottom: 14,
                    border: '1px solid var(--border-color)',
                    borderRadius: 12,
                    background: '#f8fafc',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                      marginBottom: 10,
                    }}
                  >
                    <strong style={{ color: 'var(--text-primary)' }}>
                      Câu {q.order} ({q.score} điểm)
                    </strong>
                    <Space size={6}>
                      <span className="app-pill app-pill--blue">
                        {DIFFICULTY_LABELS[q.difficulty] || q.difficulty}
                      </span>
                      {q.category && <span className="app-pill app-pill--slate">{q.category}</span>}
                    </Space>
                  </div>

                  <div style={{ marginBottom: 10, color: 'var(--text-primary)', fontWeight: 500 }}>
                    <MathContent content={q.content} />
                  </div>

                  <div className="option-grid-2">
                    {q.options.map((opt) => (
                      <div
                        key={opt.id}
                        className={`option-mini-box ${opt.is_correct ? 'is-correct' : ''}`}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <strong>{opt.display_label}. </strong>
                          <MathContent content={opt.content} />
                        </div>
                        {opt.is_correct && <CheckOutlined style={{ flexShrink: 0, marginTop: 3 }} />}
                      </div>
                    ))}
                  </div>

                  {q.explanation && (
                    <div className="explanation-box">
                      <strong>Giải thích: </strong>
                      <MathContent content={q.explanation} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
