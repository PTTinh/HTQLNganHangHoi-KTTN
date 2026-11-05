import React, { useEffect, useState } from 'react';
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
  FormOutlined,
  PlusOutlined,
  BarChartOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  CheckCircleOutlined,
  StopOutlined,
} from '@ant-design/icons';
import api from '../../api/client';

const { Title, Text } = Typography;

export default function ExamsPage() {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchExams();
  }, [search, statusFilter]);

  const fetchExams = async () => {
    setLoading(true);
    try {
      const res = await api.get('/teacher/exams', {
        params: {
          search: search || undefined,
          status: statusFilter || undefined,
        },
      });
      setExams(res.data.data);
    } catch (err) {
      message.error('Không thể tải danh sách đề thi.');
    } finally {
      setLoading(false);
    }
  };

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
    } catch (err) {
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

  const columns = [
    {
      title: 'Tên kỳ thi',
      dataIndex: 'title',
      key: 'title',
      render: (title, r) => (
        <div>
          <div style={{ fontWeight: 600, fontSize: 15 }}>{title}</div>
          <div style={{ fontSize: 12, color: '#8c8c8c', marginTop: 2 }}>
            Môn: {r.subject?.name} | Mã phòng: <b>{r.exam_code}</b>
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
          {type === 'fixed' ? 'Cố định (Azota)' : 'Ma trận (Moodle)'}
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
    </div>
  );
}

