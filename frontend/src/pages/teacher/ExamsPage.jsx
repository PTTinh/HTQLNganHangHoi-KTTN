import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Table,
  Button,
  Space,
  Input,
  message,
  Modal,
  Dropdown,
  Drawer,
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
  MoreOutlined,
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
      width: 96,
      align: 'center',
      render: (_, r) => {
        const isBusy = mutatingId === r.id;
        const isPreviewLoading = previewLoadingId === r.id;
        const items = [
          {
            key: 'preview',
            label: 'Xem thử đề thi',
            icon: <EyeOutlined />,
            disabled: isPreviewLoading,
            onClick: () => handlePreview(r.id),
          },
          {
            key: 'report',
            label: 'Thống kê & Báo cáo',
            icon: <BarChartOutlined />,
            onClick: () => navigate(`/teacher/exams/${r.id}/report`),
          },
          {
            key: 'edit',
            label: 'Chỉnh sửa',
            icon: <EditOutlined />,
            onClick: () => navigate(`/teacher/exams/${r.id}/edit`),
          },
          {
            key: 'duplicate',
            label: 'Nhân bản đề thi',
            icon: <CopyOutlined />,
            disabled: isBusy,
            onClick: () => handleDuplicate(r.id),
          },
          { type: 'divider' },
          ...(r.status === 'draft' || r.status === 'closed'
            ? [
                {
                  key: 'publish',
                  label: 'Phát hành đề thi',
                  icon: <SendOutlined />,
                  disabled: isBusy,
                  onClick: () => handlePublish(r.id),
                },
              ]
            : []),
          ...(r.status === 'published'
            ? [
                {
                  key: 'close',
                  label: 'Đóng đề thi',
                  icon: <CloseCircleOutlined />,
                  disabled: isBusy,
                  onClick: () => handleClose(r.id),
                },
              ]
            : []),
          ...(r.attempts_count === 0
            ? [
                { type: 'divider' },
                {
                  key: 'delete',
                  label: 'Xóa kỳ thi',
                  icon: <DeleteOutlined />,
                  danger: true,
                  disabled: isBusy,
                  onClick: () =>
                    Modal.confirm({
                      title: 'Xóa đề thi này?',
                      content: `Kỳ thi "${r.title}" sẽ bị xóa vĩnh viễn.`,
                      okText: 'Xóa',
                      okButtonProps: { danger: true },
                      cancelText: 'Hủy',
                      onOk: () => handleDelete(r.id),
                    }),
                },
              ]
            : []),
        ];

        return (
          <Dropdown
            trigger={['click']}
            placement="bottomRight"
            menu={{ items, className: 'table-action-menu' }}
          >
            <Button
              className="table-action-trigger"
              icon={<MoreOutlined />}
              loading={isBusy || isPreviewLoading}
              aria-label={`Thao tác với ${r.title}`}
            />
          </Dropdown>
        );
      },
    },
  ];

  return (
    <div className={`teacher-page teacher-exams${previewExam ? ' has-sidepanel' : ''}`}>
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
          aria-label="Tìm kiếm theo tên kỳ thi, mã phòng"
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

      <Drawer
        rootClassName="teacher-docked-panel exam-preview-panel"
        getContainer={false}
        mask={false}
        title={`Xem thử đề thi: ${previewExam?.exam?.title || ''}`}
        open={Boolean(previewExam)}
        onClose={() => setPreviewExam(null)}
        size="min(520px, 100vw)"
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
              column={{ xs: 1, sm: 2 }}
              styles={{ label: { whiteSpace: 'nowrap', width: 112 } }}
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

            <h3 className="teacher-panel-section-heading">Danh sách câu hỏi</h3>
            <div className="teacher-preview-questions">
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
                    <Space size={6} wrap style={{ maxWidth: '100%' }}>
                      <span className="app-pill app-pill--blue">
                        {DIFFICULTY_LABELS[q.difficulty] || q.difficulty}
                      </span>
                      {q.category && <span className="app-pill app-pill--slate app-pill--wrap">{q.category}</span>}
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
      </Drawer>
    </div>
  );
}
