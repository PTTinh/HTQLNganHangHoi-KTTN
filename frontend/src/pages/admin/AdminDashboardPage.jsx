import React, { useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, Table, Tag, Typography, Spin, Space } from 'antd';
import {
  UserOutlined,
  TeamOutlined,
  BookOutlined,
  FormOutlined,
} from '@ant-design/icons';
import api from '../../api/client';

const { Title } = Typography;

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const res = await api.get('/admin/dashboard/stats');
      setData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div style={{ textAlign: 'center', padding: 50 }}><Spin size="large" /></div>;

  const { users, stats, recent_attempts } = data || {};

  const columns = [
    {
      title: 'Học sinh / Sinh viên',
      dataIndex: ['student', 'full_name'],
      key: 'student',
      render: (name, record) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 500 }}>{name}</span>
          <span style={{ fontSize: 12, color: '#8c8c8c' }}>{record.student?.student_code}</span>
        </Space>
      ),
    },
    {
      title: 'Đề thi',
      dataIndex: ['exam', 'title'],
      key: 'exam',
    },
    {
      title: 'Hình thức',
      dataIndex: ['exam', 'exam_type'],
      key: 'exam_type',
      render: (type) => (
        <Tag color={type === 'fixed' ? 'blue' : 'purple'}>
          {type === 'fixed' ? 'Cố định (Azota)' : 'Ma trận (Moodle)'}
        </Tag>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const map = {
          in_progress: { label: 'Đang làm bài', color: 'processing' },
          submitted: { label: 'Đã nộp bài', color: 'success' },
          auto_submitted: { label: 'Hết giờ tự thu', color: 'warning' },
          violated: { label: 'Đình chỉ vi phạm', color: 'error' },
        };
        const s = map[status] || { label: status, color: 'default' };
        return <Tag color={s.color}>{s.label}</Tag>;
      },
    },
    {
      title: 'Điểm số',
      dataIndex: 'total_score',
      key: 'total_score',
      render: (score) => (score !== null ? <b>{Number(score).toFixed(2)}</b> : '---'),
    },
    {
      title: 'Vi phạm',
      dataIndex: 'violation_count',
      key: 'violation_count',
      render: (count) => (
        <Tag color={count > 0 ? 'red' : 'green'}>{count} lần</Tag>
      ),
    },
  ];

  return (
    <div>
      <Title level={3}>Tổng quan Hệ thống</Title>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} style={{ background: '#e6f4ff' }}>
            <Statistic
              title="Tổng người dùng"
              value={users?.total || 0}
              prefix={<UserOutlined />}
              valueStyle={{ color: '#1677ff' }}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#595959' }}>
              Giáo viên: {users?.teacher} | Học sinh: {users?.student}
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} style={{ background: '#f6ffed' }}>
            <Statistic
              title="Môn học & Lớp học"
              value={stats?.classrooms || 0}
              prefix={<TeamOutlined />}
              valueStyle={{ color: '#52c41a' }}
              suffix={`/ ${stats?.subjects || 0} môn`}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#595959' }}>
              Tổng môn học được quản lý
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} style={{ background: '#fff7e6' }}>
            <Statistic
              title="Ngân hàng câu hỏi"
              value={stats?.questions || 0}
              prefix={<BookOutlined />}
              valueStyle={{ color: '#fa8c16' }}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#595959' }}>
              Câu hỏi phân loại theo Bloom
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} style={{ background: '#f9f0ff' }}>
            <Statistic
              title="Kỳ thi đã phát hành"
              value={stats?.active_exams || 0}
              prefix={<FormOutlined />}
              valueStyle={{ color: '#722ed1' }}
              suffix={`/ ${stats?.exams || 0} tổng`}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#595959' }}>
              Đang thi: {stats?.in_progress_attempts || 0} lượt
            </div>
          </Card>
        </Col>
      </Row>

      <Card title="Lượt thi gần đây nhất" style={{ marginTop: 24 }} bordered={false}>
        <Table
          dataSource={recent_attempts}
          columns={columns}
          rowKey="id"
          pagination={false}
        />
      </Card>
    </div>
  );
}
