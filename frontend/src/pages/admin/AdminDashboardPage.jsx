import React, { useCallback, useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, Table, Tag, Typography, Spin, Space, Button, Alert, Progress } from 'antd';
import {
  UserOutlined,
  TeamOutlined,
  BookOutlined,
  FormOutlined,
  SafetyCertificateOutlined,
  ArrowRightOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import api from '../../api/client';

const { Title, Text } = Typography;

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchStats = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/dashboard/stats');
      setData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchStats();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchStats]);

  if (loading) return <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>;

  const { users, stats, recent_attempts, attempt_trends, live_exams, status_distribution } = data || {};

  const totalFinishedAttempts = (status_distribution?.submitted || 0) + (status_distribution?.auto_submitted || 0) + (status_distribution?.violated || 0);

  const attemptColumns = [
    {
      title: 'Học sinh / Sinh viên',
      dataIndex: ['student', 'full_name'],
      key: 'student',
      render: (name, record) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 500 }}>{name}</span>
          <span style={{ fontSize: 12, color: '#8c8c8c' }}>{record.student?.student_code || '---'}</span>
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
          {type === 'fixed' ? 'Cố định' : 'Ma trận'}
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
          auto_submitted: { label: 'Hết giờ tự nộp', color: 'warning' },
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

  const liveExamColumns = [
    {
      title: 'Mã ca thi',
      dataIndex: 'exam_code',
      key: 'exam_code',
      render: (code) => <Tag color="blue">{code}</Tag>,
    },
    {
      title: 'Tên kỳ thi',
      dataIndex: 'title',
      key: 'title',
      render: (title, r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{title}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>{r.subject?.name} • GV: {r.teacher?.full_name}</Text>
        </div>
      ),
    },
    {
      title: 'Đang làm bài',
      dataIndex: 'in_progress_count',
      key: 'in_progress_count',
      render: (cnt) => <Tag color="processing" style={{ fontWeight: 'bold' }}>{cnt} thí sinh</Tag>,
    },
    {
      title: 'Đã hoàn thành',
      dataIndex: 'finished_count',
      key: 'finished_count',
      render: (cnt) => <Tag color="success">{cnt} bài nộp</Tag>,
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>Tổng Quan Quản Trị Hệ Thống</Title>
          <Text type="secondary">Thống kê ca thi thời gian thực, lưu lượng làm bài và chỉ số vận hành toàn trường</Text>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={fetchStats}>Làm mới</Button>
          <Button type="primary" icon={<SafetyCertificateOutlined />} onClick={() => navigate('/admin/system')}>
            Kiểm duyệt & Nhật ký
          </Button>
        </Space>
      </div>

      {stats?.pending_public_questions > 0 && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>
                Hiện có <b>{stats.pending_public_questions} câu hỏi</b> do giáo viên đề xuất đang chờ Ban quản trị kiểm duyệt lên Ngân hàng câu hỏi chung.
              </span>
              <Button size="small" type="link" onClick={() => navigate('/admin/system')}>
                Duyệt ngay <ArrowRightOutlined />
              </Button>
            </div>
          }
        />
      )}

      {/* Top statistics row */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} style={{ background: '#e6f4ff' }}>
            <Statistic
              title="Tổng người dùng"
              value={users?.total || 0}
              prefix={<UserOutlined />}
              valueStyle={{ color: '#1677ff' }}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#595959' }}>
              GV: <b>{users?.teacher}</b> • SV: <b>{users?.student}</b> • Khóa: <b>{users?.locked}</b>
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
              Lớp đang hoạt động trên hệ thống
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
              Kho chung: <b>{stats?.public_questions || 0}</b> • Chờ duyệt: <b>{stats?.pending_public_questions || 0}</b>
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
              Đang thi: <b>{stats?.in_progress_attempts || 0} lượt</b> • Vi phạm: <b>{stats?.cheat_logs_count || 0}</b>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Middle row: Charts & Live Exams */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={15}>
          <Card title="Số lượt thi trong 7 ngày gần nhất" bordered={false} style={{ height: '100%' }}>
            {attempt_trends && attempt_trends.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={attempt_trends} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="submitted" name="Nộp bài thành công" fill="#52c41a" stackId="a" />
                  <Bar dataKey="auto_submitted" name="Hết giờ tự nộp" fill="#faad14" stackId="a" />
                  <Bar dataKey="violated" name="Bị đình chỉ" fill="#ff4d4f" stackId="a" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>Chưa có dữ liệu lượt thi trong tuần</div>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={9}>
          <Card title="Tỉ lệ kết quả bài thi" bordered={false} style={{ height: '100%' }}>
            <div style={{ padding: '8px 0' }}>
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span>Nộp bài đúng giờ</span>
                  <span style={{ fontWeight: 'bold', color: '#52c41a' }}>{status_distribution?.submitted || 0}</span>
                </div>
                <Progress
                  percent={totalFinishedAttempts > 0 ? Math.round(((status_distribution?.submitted || 0) / totalFinishedAttempts) * 100) : 0}
                  strokeColor="#52c41a"
                />
              </div>

              <div style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span>Hết giờ tự động nộp</span>
                  <span style={{ fontWeight: 'bold', color: '#faad14' }}>{status_distribution?.auto_submitted || 0}</span>
                </div>
                <Progress
                  percent={totalFinishedAttempts > 0 ? Math.round(((status_distribution?.auto_submitted || 0) / totalFinishedAttempts) * 100) : 0}
                  strokeColor="#faad14"
                />
              </div>

              <div style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span>Bị đình chỉ do gian lận</span>
                  <span style={{ fontWeight: 'bold', color: '#ff4d4f' }}>{status_distribution?.violated || 0}</span>
                </div>
                <Progress
                  percent={totalFinishedAttempts > 0 ? Math.round(((status_distribution?.violated || 0) / totalFinishedAttempts) * 100) : 0}
                  strokeColor="#ff4d4f"
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span>Đang trong phòng thi (Live)</span>
                  <span style={{ fontWeight: 'bold', color: '#1677ff' }}>{status_distribution?.in_progress || 0}</span>
                </div>
                <Progress
                  percent={status_distribution?.in_progress > 0 ? 100 : 0}
                  strokeColor="#1677ff"
                  status={status_distribution?.in_progress > 0 ? 'active' : 'normal'}
                />
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Live Exams row */}
      <Card
        title={
          <Space>
            <span>Các ca thi đang mở hôm nay</span>
            <Tag color="red">Live</Tag>
          </Space>
        }
        style={{ marginTop: 16 }}
        bordered={false}
      >
        <Table
          dataSource={live_exams || []}
          columns={liveExamColumns}
          rowKey="id"
          pagination={false}
          locale={{ emptyText: 'Hiện không có ca thi nào đang mở' }}
        />
      </Card>

      {/* Recent Attempts */}
      <Card title="Lượt thi gần đây nhất toàn trường" style={{ marginTop: 16 }} bordered={false}>
        <Table
          dataSource={recent_attempts}
          columns={attemptColumns}
          rowKey="id"
          pagination={false}
        />
      </Card>
    </div>
  );
}
