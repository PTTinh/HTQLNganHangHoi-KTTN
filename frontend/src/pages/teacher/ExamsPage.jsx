import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Table,
  Button,
  Space,
  Input,
  Select,
  message,
  Popconfirm,
  Modal,
  Descriptions,
} from 'antd';
import { PlusOutlined, SearchOutlined, LockOutlined } from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';
import PageHeader from '../../components/PageHeader';
import useDebouncedValue from '../../hooks/useDebouncedValue';

const STATUS_META = {
  published: { label: 'Đang mở', cls: 'app-pill--green' },
  draft: { label: 'Bản nháp', cls: 'app-pill--slate' },
  closed: { label: 'Đã đóng', cls: 'app-pill--red' },
};

export default function ExamsPage() {
  const [exams, setExams] = useState([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const latestRequestRef = useRef(0);
  const [statusFilter, setStatusFilter] = useState('');
  const [previewExam, setPreviewExam] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const navigate = useNavigate();

  const handlePreview = async (id) => {
    setPreviewLoading(true);
    try {
      const res = await api.get(`/teacher/exams/${id}/preview`);
      setPreviewExam(res.data);
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể xem trước đề thi.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const fetchExams = useCallback(async (page = 1) => {
    const requestId = ++latestRequestRef.current;
    setLoading(true);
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
    } catch {
      if (requestId === latestRequestRef.current) message.error('Không thể tải danh sách đề thi.');
    } finally {
      if (requestId === latestRequestRef.current) setLoading(false);
    }
  }, [debouncedSearch, statusFilter]);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchExams();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchExams]);

  const handlePublish = async (id) => {
    try {
      await api.post(`/teacher/exams/${id}/publish`);
      message.success('Đã phát hành đề thi!');
      fetchExams();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể phát hành đề thi.');
    }
  };

  const handleClose = async (id) => {
    try {
      await api.post(`/teacher/exams/${id}/close`);
      message.success('Đã đóng đề thi!');
      fetchExams();
    } catch {
      message.error('Thao tác thất bại.');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/teacher/exams/${id}`);
      message.success('Đã xóa kỳ thi.');
      fetchExams();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể xóa kỳ thi.');
    }
  };

  const handleDuplicate = async (id) => {
    try {
      const res = await api.post(`/teacher/exams/${id}/duplicate`);
      message.success(res.data.message);
      fetchExams();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể nhân bản đề thi.');
    }
  };

  const columns = [
    {
      title: 'Tên kỳ thi',
      dataIndex: 'title',
      key: 'title',
      render: (title, r) => (
        <div>
          <div style={{ fontWeight: 600, color: '#0f172a', fontSize: 14 }}>{title}</div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
            {r.has_password ? (
              <span style={{ color: '#d97706', fontWeight: 500 }}>
                <LockOutlined style={{ marginRight: 3 }} />
                Có mật khẩu ·{' '}
              </span>
            ) : (
              `${r.subject?.name || 'Môn học'} · `
            )}
            {r.exam_code}
            {r.teacher?.full_name ? ` · ${r.teacher.full_name}` : ''}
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
      width: 165,
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 500, color: '#0f172a' }}>{r.duration_minutes} phút</div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 1 }}>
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
      render: (c) => <span style={{ fontWeight: 600, color: '#0f172a' }}>{c || 0}</span>,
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
      width: 220,
      render: (_, r) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <Button
              type="link"
              size="small"
              loading={previewLoading}
              style={{ padding: 0, height: 'auto', fontSize: 12 }}
              onClick={() => handlePreview(r.id)}
            >
              Xem thử
            </Button>
            <span style={{ color: '#cbd5e1' }}>·</span>
            <Button
              type="link"
              size="small"
              style={{ padding: 0, height: 'auto', fontSize: 12 }}
              onClick={() => navigate(`/teacher/exams/${r.id}/report`)}
            >
              Thống kê
            </Button>
            <span style={{ color: '#cbd5e1' }}>·</span>
            <Button
              type="link"
              size="small"
              style={{ padding: 0, height: 'auto', fontSize: 12 }}
              onClick={() => navigate(`/teacher/exams/${r.id}/edit`)}
            >
              Sửa
            </Button>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <Button
              type="link"
              size="small"
              style={{ padding: 0, height: 'auto', fontSize: 12 }}
              onClick={() => handleDuplicate(r.id)}
            >
              Nhân bản
            </Button>
            {r.status === 'draft' && (
              <>
                <span style={{ color: '#cbd5e1' }}>·</span>
                <Button
                  type="link"
                  size="small"
                  style={{ padding: 0, height: 'auto', fontSize: 12 }}
                  onClick={() => handlePublish(r.id)}
                >
                  Phát hành
                </Button>
              </>
            )}
            {r.status === 'published' && (
              <>
                <span style={{ color: '#cbd5e1' }}>·</span>
                <Button
                  type="link"
                  size="small"
                  style={{ padding: 0, height: 'auto', fontSize: 12 }}
                  onClick={() => handleClose(r.id)}
                >
                  Đóng đề
                </Button>
              </>
            )}
            {r.status === 'closed' && (
              <>
                <span style={{ color: '#cbd5e1' }}>·</span>
                <Button
                  type="link"
                  size="small"
                  style={{ padding: 0, height: 'auto', fontSize: 12 }}
                  onClick={() => handlePublish(r.id)}
                >
                  Phát hành
                </Button>
              </>
            )}
            {r.attempts_count === 0 && (
              <>
                <span style={{ color: '#cbd5e1' }}>·</span>
                <Popconfirm
                  title="Xóa đề thi này?"
                  onConfirm={() => handleDelete(r.id)}
                  okText="Xóa"
                  cancelText="Hủy"
                >
                  <Button
                    type="link"
                    size="small"
                    danger
                    style={{ padding: 0, height: 'auto', fontSize: 12 }}
                  >
                    Xóa
                  </Button>
                </Popconfirm>
              </>
            )}
          </div>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Quản lý Đề thi & Kỳ thi"
        subtitle="Tạo, phát hành và theo dõi các kỳ thi của bạn."
        extra={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate('/teacher/exams/create')}
          >
            Tạo kỳ thi mới
          </Button>
        }
      />

      <div className="app-toolbar" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        <Input
          placeholder="Tìm tên kỳ thi hoặc mã phòng..."
          prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 280 }}
          allowClear
        />
        <Select
          placeholder="Tất cả trạng thái"
          value={statusFilter || undefined}
          onChange={(v) => setStatusFilter(v || '')}
          style={{ width: 175 }}
          allowClear
          options={[
            { label: 'Tất cả trạng thái', value: '' },
            { label: 'Đang mở (Published)', value: 'published' },
            { label: 'Bản nháp (Draft)', value: 'draft' },
            { label: 'Đã đóng (Closed)', value: 'closed' },
          ]}
        />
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
          pagination={{
            ...pagination,
            showSizeChanger: false,
            onChange: (page) => fetchExams(page),
            style: { padding: '12px 20px', margin: 0 },
          }}
        />
      </Card>

      {/* Modal Preview Exam */}
      <Modal
        title={`Xem thử đề thi: ${previewExam?.exam?.title || ''}`}
        open={Boolean(previewExam)}
        onCancel={() => setPreviewExam(null)}
        width={850}
        footer={[
          <Button key="close" type="primary" onClick={() => setPreviewExam(null)}>
            Đóng
          </Button>,
        ]}
      >
        {previewExam && (
          <div>
            <Descriptions bordered size="small" column={3} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Mã đề">{previewExam.exam.exam_code}</Descriptions.Item>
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
                {previewExam.exam.exam_type === 'fixed' ? 'Đề cố định' : 'Đề ma trận'}
              </Descriptions.Item>
              <Descriptions.Item label="Môn">{previewExam.exam.subject?.name}</Descriptions.Item>
            </Descriptions>

            <div style={{ maxHeight: 520, overflowY: 'auto', paddingRight: 8 }}>
              {previewExam.questions.map((q) => (
                <div
                  key={q.question_id || q.order}
                  style={{
                    padding: 14,
                    marginBottom: 12,
                    border: '1px solid #e2e8f0',
                    borderRadius: 10,
                    background: '#f8fafc',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginBottom: 8,
                    }}
                  >
                    <strong style={{ color: '#0f172a' }}>
                      Câu {q.order} ({q.score} điểm)
                    </strong>
                    <Space size={6}>
                      <span className="app-pill app-pill--blue">{q.difficulty}</span>
                      {q.category && <span className="app-pill app-pill--slate">{q.category}</span>}
                    </Space>
                  </div>

                  <div style={{ marginBottom: 10, color: '#0f172a' }}>
                    <MathContent content={q.content} />
                  </div>

                  <div>
                    {q.options.map((opt) => (
                      <div
                        key={opt.id}
                        style={{
                          padding: '8px 12px',
                          borderRadius: 8,
                          marginBottom: 6,
                          background: opt.is_correct ? '#f0fdf4' : '#ffffff',
                          border: opt.is_correct ? '1px solid #bbf7d0' : '1px solid #e2e8f0',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <strong style={{ width: 22 }}>{opt.display_label}.</strong>
                        <div style={{ flex: 1 }}>
                          <MathContent content={opt.content} />
                        </div>
                        {opt.is_correct && (
                          <span className="app-pill app-pill--green">Đáp án đúng</span>
                        )}
                      </div>
                    ))}
                  </div>

                  {q.explanation && (
                    <div
                      style={{
                        marginTop: 8,
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: '#eff6ff',
                        fontSize: 12,
                        color: '#1d4ed8',
                      }}
                    >
                      <strong>Giải thích:</strong> <MathContent content={q.explanation} />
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
