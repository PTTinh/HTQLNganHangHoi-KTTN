import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Table,
  Button,
  Tag,
  Space,
  Input,
  Select,
  Typography,
  message,
  Popconfirm,
  Badge,
} from 'antd';
import {
  PlusOutlined,
  BarChartOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  CheckCircleOutlined,
  StopOutlined,
  CopyOutlined,
  LockOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import { Modal, Descriptions } from 'antd';
import api from '../../api/client';
import MathContent from '../../components/MathContent';

const { Title } = Typography;

export default function ExamsPage() {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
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

  const fetchExams = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/teacher/exams', {
        params: {
          search: search || undefined,
          status: statusFilter || undefined,
        },
      });
      setExams(res.data.data);
    } catch {
      message.error('Không thể tải danh sách đề thi.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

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
          <div style={{ fontWeight: 600, fontSize: 15 }}>
            {title}{' '}
            {r.has_password && (
              <Tag color="gold" icon={<LockOutlined />} style={{ marginLeft: 4 }}>
                Có mật khẩu
              </Tag>
            )}
          </div>
          <div style={{ fontSize: 12, color: '#8c8c8c', marginTop: 2 }}>
            Môn: {r.subject?.name} | Mã phòng: <b>{r.exam_code}</b>
            {r.teacher?.full_name ? ` | GV: ${r.teacher.full_name}` : ''}
          </div>
        </div>
      ),
    },
    {
      title: 'Hình thức',
      dataIndex: 'exam_type',
      key: 'exam_type',
      width: 140,
      render: (type) => (
        <Tag color={type === 'fixed' ? 'blue' : 'purple'}>
          {type === 'fixed' ? 'Cố định' : 'Ma trận'}
        </Tag>
      ),
    },
    {
      title: 'Thời gian',
      key: 'time',
      width: 180,
      render: (_, r) => (
        <div style={{ fontSize: 13 }}>
          <div>{r.duration_minutes} phút</div>
          <div style={{ fontSize: 11, color: '#8c8c8c' }}>
            {new Date(r.start_time).toLocaleDateString('vi-VN')} - {new Date(r.end_time).toLocaleDateString('vi-VN')}
          </div>
        </div>
      ),
    },
    {
      title: 'Lượt thi',
      dataIndex: 'attempts_count',
      key: 'attempts',
      width: 90,
      render: (c) => <Badge count={c || 0} overflowCount={999} style={{ backgroundColor: '#52c41a' }} />,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (st) => {
        const map = {
          published: { label: 'Đang mở', color: 'success' },
          draft: { label: 'Bản nháp', color: 'default' },
          closed: { label: 'Đã đóng', color: 'error' },
        };
        const s = map[st] || { label: st, color: 'default' };
        return <Tag color={s.color}>{s.label}</Tag>;
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 260,
      render: (_, r) => (
        <Space wrap>
          <Button
            size="small"
            title="Xem thử đề thi"
            icon={<EyeOutlined />}
            loading={previewLoading}
            onClick={() => handlePreview(r.id)}
          >
            Xem thử
          </Button>

          <Button
            size="small"
            type="primary"
            icon={<BarChartOutlined />}
            onClick={() => navigate(`/teacher/exams/${r.id}/report`)}
          >
            Thống kê
          </Button>

          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => navigate(`/teacher/exams/${r.id}/edit`)}
          >
            Sửa
          </Button>

          <Button
            size="small"
            title="Nhân bản đề thi"
            icon={<CopyOutlined />}
            onClick={() => handleDuplicate(r.id)}
          />

          {r.status === 'draft' ? (
            <Button
              size="small"
              type="primary"
              ghost
              icon={<CheckCircleOutlined />}
              onClick={() => handlePublish(r.id)}
            >
              Phát hành
            </Button>
          ) : r.status === 'published' ? (
            <Button
              size="small"
              danger
              icon={<StopOutlined />}
              onClick={() => handleClose(r.id)}
            >
              Đóng đề
            </Button>
          ) : null}

          {r.attempts_count === 0 && (
            <Popconfirm title="Xóa đề thi này?" onConfirm={() => handleDelete(r.id)}>
              <Button size="small" type="text" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>Quản lý Đề thi & Kỳ thi</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/teacher/exams/create')}>
          Tạo kỳ thi mới
        </Button>
      </div>

      <Space style={{ marginBottom: 16 }} wrap>
        <Input
          placeholder="Tìm theo tên đề thi, mã phòng..."
          prefix={<SearchOutlined />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 280 }}
          allowClear
        />
        <Select
          placeholder="Lọc trạng thái"
          value={statusFilter || undefined}
          onChange={setStatusFilter}
          style={{ width: 140 }}
          allowClear
          options={[
            { label: 'Tất cả trạng thái', value: '' },
            { label: 'Đang mở (Published)', value: 'published' },
            { label: 'Bản nháp (Draft)', value: 'draft' },
            { label: 'Đã đóng (Closed)', value: 'closed' },
          ]}
        />
      </Space>

      <Table
        dataSource={exams}
        columns={columns}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10 }}
      />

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
              <Descriptions.Item label="Thời lượng">{previewExam.exam.duration_minutes} phút</Descriptions.Item>
              <Descriptions.Item label="Tổng số câu">{previewExam.total_questions} câu</Descriptions.Item>
              <Descriptions.Item label="Thang điểm">{previewExam.exam.total_score_scale} điểm</Descriptions.Item>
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
                    padding: 12,
                    marginBottom: 12,
                    border: '1px solid #f0f0f0',
                    borderRadius: 8,
                    background: '#fafafa',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontWeight: 600 }}>Câu {q.order} ({q.score} điểm)</span>
                    <Space>
                      <Tag color="blue">{q.difficulty}</Tag>
                      {q.category && <Tag>{q.category}</Tag>}
                    </Space>
                  </div>

                  <div style={{ marginBottom: 10 }}>
                    <MathContent content={q.content} />
                  </div>

                  <div>
                    {q.options.map((opt) => (
                      <div
                        key={opt.id}
                        style={{
                          padding: '6px 10px',
                          borderRadius: 4,
                          marginBottom: 4,
                          background: opt.is_correct ? '#f6ffed' : '#fff',
                          border: opt.is_correct ? '1px solid #b7eb8f' : '1px solid #d9d9d9',
                          display: 'flex',
                          alignItems: 'center',
                        }}
                      >
                        <b style={{ width: 24 }}>{opt.display_label}.</b>
                        <div style={{ flex: 1 }}>
                          <MathContent content={opt.content} />
                        </div>
                        {opt.is_correct && <Tag color="success">Đáp án đúng</Tag>}
                      </div>
                    ))}
                  </div>

                  {q.explanation && (
                    <div style={{ marginTop: 8, fontSize: 12, color: '#1677ff' }}>
                      <b>Giải thích:</b> <MathContent content={q.explanation} />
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

