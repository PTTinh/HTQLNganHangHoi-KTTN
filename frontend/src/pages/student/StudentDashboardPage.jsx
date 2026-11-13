import React, { useCallback, useEffect, useState } from 'react';
import {
  Row,
  Col,
  Card,
  Statistic,
  Table,
  Tag,
  Typography,
  Spin,
  Space,
  Button,
  List,
} from 'antd';
import {
  CheckCircleOutlined,
  TeamOutlined,
  FileWordOutlined,
  CommentOutlined,
  RocketOutlined,
  TrophyOutlined,
  ClockCircleOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';

const { Title, Text, Paragraph } = Typography;

export default function StudentDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/student/dashboard');
      setData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchDashboard();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchDashboard]);

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  const { stats, score_progression, open_exams, recent_feedbacks } = data || {};

  const openExamColumns = [
    {
      title: 'Kỳ thi',
      dataIndex: 'title',
      key: 'title',
      render: (t, r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{t}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>{r.subject?.name} • Mã: <b>{r.exam_code}</b></Text>
        </div>
      ),
    },
    {
      title: 'Thời lượng',
      dataIndex: 'duration_minutes',
      key: 'duration_minutes',
      render: (m) => `${m} phút`,
    },
    {
      title: 'Hạn chót',
      dataIndex: 'end_time',
      key: 'end_time',
      render: (t) => new Date(t).toLocaleString('vi-VN'),
    },
    {
      title: 'Lượt đã thi',
      key: 'attempts',
      render: (_, r) => (
        <Tag color={r.my_attempts_count > 0 ? 'blue' : 'default'}>
          {r.my_attempts_count} / {r.max_attempts === 0 ? '∞' : r.max_attempts}
        </Tag>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      align: 'right',
      render: (_, r) => (
        <Button
          size="small"
          type="primary"
          icon={<RocketOutlined />}
          disabled={!r.can_take}
          onClick={() => navigate(`/student/exam-room/${r.id}`)}
        >
          {r.can_take ? 'Vào thi' : 'Đã hết lượt'}
        </Button>
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>Góc Học Tập & Ôn Luyện</Title>
          <Text type="secondary">Xin chào, <b>{user?.full_name}</b> ({user?.student_code || user?.email})! Chúc bạn có những bài kiểm tra đạt kết quả cao.</Text>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={fetchDashboard}>Làm mới</Button>
          <Button type="primary" icon={<FileWordOutlined />} onClick={() => navigate('/student/practice')}>
            Tự tạo đề từ file
          </Button>
        </Space>
      </div>

      {/* Top 4 stats cards */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} style={{ background: '#e6f4ff' }}>
            <Statistic
              title="Lớp học tham gia"
              value={stats?.enrolled_classrooms || 0}
              prefix={<TeamOutlined />}
              valueStyle={{ color: '#1677ff' }}
              suffix="lớp"
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#595959' }}>
              Được phân bổ đề thi trực tuyến
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} style={{ background: '#f6ffed' }}>
            <Statistic
              title="Bài thi đã hoàn thành"
              value={stats?.completed_exams || 0}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#52c41a' }}
              suffix="bài"
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#595959' }}>
              Đã nộp và được chấm điểm
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} style={{ background: '#fff7e6' }}>
            <Statistic
              title="Điểm trung bình tích lũy"
              value={stats?.average_score !== null ? stats?.average_score : '---'}
              precision={2}
              prefix={<TrophyOutlined />}
              valueStyle={{ color: '#fa8c16' }}
              suffix="/ 10"
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#595959' }}>
              Quy đổi trên thang điểm 10
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} style={{ background: '#f9f0ff' }}>
            <Statistic
              title="Bộ đề tự ôn tập"
              value={stats?.practice_decks || 0}
              prefix={<FileWordOutlined />}
              valueStyle={{ color: '#722ed1' }}
              suffix="bộ đề"
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#595959' }}>
              Tự tải file Word/PDF ôn luyện
            </div>
          </Card>
        </Col>
      </Row>

      {/* Score Progression Line Chart */}
      <Card title="Biểu đồ tiến độ điểm số qua các kỳ thi" bordered={false} style={{ marginTop: 16 }}>
        {score_progression && score_progression.length > 0 ? (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={score_progression} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="exam_title" />
              <YAxis domain={[0, 10]} />
              <Tooltip
                formatter={(value) => [`${value} / 10 điểm`, 'Điểm số']}
                labelFormatter={(label) => `Đề thi: ${label}`}
              />
              <Line type="monotone" dataKey="score" stroke="#1677ff" strokeWidth={3} activeDot={{ r: 8 }} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>
            Bạn chưa hoàn thành bài thi nào để hiển thị biểu đồ tiến độ.
          </div>
        )}
      </Card>

      {/* Lower Row: Open Exams & Question Feedbacks */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={15}>
          <Card
            title={
              <Space>
                <ClockCircleOutlined style={{ color: '#1677ff' }} />
                <span>Các bài thi đang mở / sắp tới</span>
              </Space>
            }
            bordered={false}
            extra={<Button type="link" onClick={() => navigate('/student/exams')}>Xem tất cả</Button>}
          >
            <Table
              dataSource={open_exams || []}
              columns={openExamColumns}
              rowKey="id"
              pagination={false}
              locale={{ emptyText: 'Hiện không có bài thi nào đang mở' }}
            />
          </Card>
        </Col>

        <Col xs={24} lg={9}>
          <Card
            title={
              <Space>
                <CommentOutlined style={{ color: '#ff4d4f' }} />
                <span>Thắc mắc câu hỏi của bạn</span>
              </Space>
            }
            bordered={false}
          >
            {recent_feedbacks && recent_feedbacks.length > 0 ? (
              <List
                dataSource={recent_feedbacks}
                renderItem={(item) => (
                  <List.Item>
                    <List.Item.Meta
                      title={
                        <Space>
                          <span>{item.exam?.title || 'Câu hỏi'}</span>
                          <Tag color={item.status === 'resolved' ? 'green' : item.status === 'dismissed' ? 'default' : 'orange'}>
                            {item.status === 'resolved' ? 'Đã giải đáp' : item.status === 'dismissed' ? 'Bác bỏ' : 'Đang chờ GV'}
                          </Tag>
                        </Space>
                      }
                      description={
                        <div>
                          <Paragraph ellipsis={{ rows: 2 }} style={{ margin: 0, fontSize: 13 }}>
                            {item.content}
                          </Paragraph>
                          {item.teacher_reply && (
                            <div style={{ marginTop: 6, padding: '4px 8px', background: '#e6f4ff', borderRadius: 4, fontSize: 12 }}>
                              <b>Thầy/Cô phản hồi:</b> {item.teacher_reply}
                            </div>
                          )}
                        </div>
                      }
                    />
                  </List.Item>
                )}
              />
            ) : (
              <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>
                Bạn chưa gửi báo lỗi hay thắc mắc câu hỏi nào
              </div>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
