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
  Badge,
  Alert,
  Modal,
  Form,
  Input,
  Select,
  message,
  Popconfirm,
} from 'antd';
import {
  TeamOutlined,
  BookOutlined,
  FormOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  UserAddOutlined,
  CommentOutlined,
  ReloadOutlined,
  ArrowRightOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';

const { Title, Text, Paragraph } = Typography;

export default function TeacherDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { user } = useAuthStore();
  const navigate = useNavigate();

  // Reply Feedback Modal
  const [replyModal, setReplyModal] = useState({ visible: false, feedback: null });
  const [replyForm] = Form.useForm();
  const [replying, setReplying] = useState(false);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/teacher/dashboard');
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

  const handleApproveStudent = async (classroomId, memberId) => {
    try {
      await api.patch(`/teacher/classrooms/${classroomId}/members/${memberId}`, {
        status: 'approved',
      });
      message.success('Đã phê duyệt học sinh vào lớp!');
      fetchDashboard();
    } catch {
      message.error('Thao tác phê duyệt thất bại.');
    }
  };

  const handleRejectStudent = async (classroomId, memberId) => {
    try {
      await api.patch(`/teacher/classrooms/${classroomId}/members/${memberId}`, {
        status: 'remove',
      });
      message.info('Đã từ chối yêu cầu vào lớp.');
      fetchDashboard();
    } catch {
      message.error('Thao tác từ chối thất bại.');
    }
  };

  const handleSendReply = async (values) => {
    if (!replyModal.feedback) return;
    setReplying(true);
    try {
      const res = await api.put(`/teacher/question-feedbacks/${replyModal.feedback.id}/reply`, values);
      message.success(res.data.message || 'Đã gửi phản hồi cho học sinh.');
      setReplyModal({ visible: false, feedback: null });
      fetchDashboard();
    } catch {
      message.error('Không thể gửi phản hồi.');
    } finally {
      setReplying(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  const { stats, active_exams, pending_members, class_averages, recent_feedbacks } = data || {};

  const activeExamColumns = [
    {
      title: 'Mã đề',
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
          <Text type="secondary" style={{ fontSize: 12 }}>{r.subject?.name}</Text>
        </div>
      ),
    },
    {
      title: 'Thời gian kết thúc',
      dataIndex: 'end_time',
      key: 'end_time',
      render: (t) => new Date(t).toLocaleString('vi-VN'),
    },
    {
      title: 'Đang làm bài',
      dataIndex: 'in_progress_count',
      key: 'in_progress_count',
      render: (cnt) => (
        <Badge count={cnt} overflowCount={999} style={{ backgroundColor: '#52c41a' }} />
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
          icon={<EyeOutlined />}
          onClick={() => navigate(`/teacher/exams/${r.id}/report`)}
        >
          Giám sát
        </Button>
      ),
    },
  ];

  const pendingStudentColumns = [
    {
      title: 'Học sinh',
      key: 'student',
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.student?.full_name}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>MSSV: {r.student?.student_code || r.student?.email}</Text>
        </div>
      ),
    },
    {
      title: 'Lớp xin vào',
      key: 'classroom',
      render: (_, r) => (
        <Tag color="purple">{r.classroom?.name} ({r.classroom?.class_code})</Tag>
      ),
    },
    {
      title: 'Thời gian gửi',
      dataIndex: 'joined_at',
      key: 'joined_at',
      render: (t) => (t ? new Date(t).toLocaleTimeString('vi-VN') : '---'),
    },
    {
      title: 'Xử lý',
      key: 'actions',
      align: 'right',
      render: (_, r) => (
        <Space>
          <Button
            size="small"
            type="primary"
            icon={<CheckCircleOutlined />}
            onClick={() => handleApproveStudent(r.classroom_id, r.id)}
          >
            Duyệt
          </Button>
          <Popconfirm title="Từ chối học sinh này vào lớp?" onConfirm={() => handleRejectStudent(r.classroom_id, r.id)}>
            <Button size="small" danger>
              Từ chối
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>Tổng Quan Giảng Dạy</Title>
          <Text type="secondary">Xin chào, Thầy/Cô <b>{user?.full_name}</b>! Dưới đây là tình hình lớp học và các ca thi hôm nay.</Text>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={fetchDashboard}>Làm mới</Button>
          <Button type="primary" icon={<FormOutlined />} onClick={() => navigate('/teacher/exams/create')}>
            Tạo đề thi mới
          </Button>
        </Space>
      </div>

      {stats?.pending_students > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={
            <span>
              Có <b>{stats.pending_students} học sinh</b> đang chờ Thầy/Cô phê duyệt vào lớp học. Vui lòng duyệt ở bảng bên dưới.
            </span>
          }
        />
      )}

      {/* Overview Cards */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} style={{ background: '#e6f4ff' }}>
            <Statistic
              title="Lớp học phụ trách"
              value={stats?.classrooms || 0}
              prefix={<TeamOutlined />}
              valueStyle={{ color: '#1677ff' }}
              suffix={`/ ${stats?.students || 0} HS`}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#595959' }}>
              Chờ duyệt vào lớp: <b>{stats?.pending_students || 0}</b>
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} style={{ background: '#f6ffed' }}>
            <Statistic
              title="Kỳ thi đã phát hành"
              value={stats?.published_exams || 0}
              prefix={<FormOutlined />}
              valueStyle={{ color: '#52c41a' }}
              suffix={`/ ${stats?.exams || 0} đề`}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#595959' }}>
              Đang diễn ra hôm nay: <b>{stats?.active_exams || 0}</b>
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} style={{ background: '#fff7e6' }}>
            <Statistic
              title="Kho câu hỏi cá nhân"
              value={stats?.my_questions || 0}
              prefix={<BookOutlined />}
              valueStyle={{ color: '#fa8c16' }}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#595959' }}>
              Đang chờ Admin duyệt: <b>{stats?.pending_public_questions || 0}</b>
            </div>
          </Card>
        </Col>

        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} style={{ background: '#fff1f0' }}>
            <Statistic
              title="Báo lỗi / Thắc mắc câu hỏi"
              value={stats?.pending_feedbacks || 0}
              prefix={<CommentOutlined />}
              valueStyle={{ color: '#ff4d4f' }}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#595959' }}>
              Thắc mắc câu hỏi từ học sinh
            </div>
          </Card>
        </Col>
      </Row>

      {/* Middle: Active exams & Pending student approvals */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={14}>
          <Card
            title={
              <Space>
                <ClockCircleOutlined style={{ color: '#1677ff' }} />
                <span>Các ca thi đang diễn ra hôm nay</span>
                {active_exams?.length > 0 && <Tag color="green">Đang mở</Tag>}
              </Space>
            }
            bordered={false}
            style={{ height: '100%' }}
            extra={<Button type="link" onClick={() => navigate('/teacher/exams')}>Xem tất cả đề</Button>}
          >
            <Table
              dataSource={active_exams || []}
              columns={activeExamColumns}
              rowKey="id"
              pagination={false}
              locale={{ emptyText: 'Hôm nay không có ca thi nào đang diễn ra' }}
            />
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card
            title={
              <Space>
                <UserAddOutlined style={{ color: '#fa8c16' }} />
                <span>Học sinh chờ duyệt vào lớp ({pending_members?.length || 0})</span>
              </Space>
            }
            bordered={false}
            style={{ height: '100%' }}
          >
            <Table
              dataSource={pending_members || []}
              columns={pendingStudentColumns}
              rowKey="id"
              pagination={false}
              locale={{ emptyText: 'Không có yêu cầu vào lớp nào cần phê duyệt' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Lower Row: Average score per class & Question feedbacks */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={14}>
          <Card title="Điểm trung bình theo từng lớp học (Thang 10)" bordered={false}>
            {class_averages && class_averages.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={class_averages} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" />
                  <YAxis domain={[0, 10]} />
                  <Tooltip />
                  <Bar dataKey="average" name="Điểm TB tích lũy" fill="#1677ff" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>Chưa có dữ liệu bài thi được chấm</div>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card
            title={
              <Space>
                <CommentOutlined style={{ color: '#ff4d4f' }} />
                <span>Thắc mắc câu hỏi từ học sinh</span>
              </Space>
            }
            bordered={false}
            extra={<Button type="link" onClick={() => navigate('/teacher/questions')}>Xem kho câu hỏi</Button>}
          >
            {recent_feedbacks && recent_feedbacks.length > 0 ? (
              <div>
                {recent_feedbacks.map((fb) => (
                  <div
                    key={fb.id}
                    style={{
                      padding: '10px 12px',
                      background: '#fafafa',
                      borderRadius: 6,
                      marginBottom: 8,
                      border: '1px solid #f0f0f0',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 600 }}>{fb.student?.full_name}</span>
                      <Tag color="orange">Chờ xử lý</Tag>
                    </div>
                    <Text type="secondary" style={{ fontSize: 12 }}>Bài thi: {fb.exam?.title || '---'}</Text>
                    <Paragraph ellipsis={{ rows: 2 }} style={{ margin: '4px 0 8px', fontSize: 13 }}>
                      {fb.content}
                    </Paragraph>
                    <Button
                      size="small"
                      type="link"
                      style={{ padding: 0 }}
                      onClick={() => {
                        setReplyModal({ visible: true, feedback: fb });
                        replyForm.setFieldsValue({
                          teacher_reply: fb.teacher_reply,
                          status: 'resolved',
                        });
                      }}
                    >
                      Phản hồi học sinh <ArrowRightOutlined />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>Không có thắc mắc câu hỏi nào</div>
            )}
          </Card>
        </Col>
      </Row>

      {/* Modal Reply Feedback */}
      <Modal
        title="Giải đáp thắc mắc câu hỏi"
        open={replyModal.visible}
        onCancel={() => setReplyModal({ visible: false, feedback: null })}
        footer={null}
      >
        {replyModal.feedback && (
          <div>
            <div style={{ marginBottom: 12, padding: 10, background: '#f5f5f5', borderRadius: 6 }}>
              <div style={{ fontWeight: 600 }}>Nội dung học sinh báo lỗi:</div>
              <p style={{ margin: '4px 0 0' }}>{replyModal.feedback.content}</p>
            </div>

            <Form form={replyForm} layout="vertical" onFinish={handleSendReply}>
              <Form.Item
                label="Lời giải đáp của Thầy/Cô"
                name="teacher_reply"
                rules={[{ required: true, message: 'Vui lòng nhập lời giải đáp' }]}
              >
                <Input.TextArea rows={4} placeholder="Giải thích chi tiết hoặc ghi nhận chỉnh sửa điểm..." />
              </Form.Item>

              <Form.Item label="Trạng thái xử lý" name="status" initialValue="resolved">
                <Select
                  options={[
                    { label: 'Đã giải quyết (Resolved)', value: 'resolved' },
                    { label: 'Bác bỏ thắc mắc (Dismissed)', value: 'dismissed' },
                  ]}
                />
              </Form.Item>

              <div style={{ textAlign: 'right', marginTop: 16 }}>
                <Space>
                  <Button onClick={() => setReplyModal({ visible: false, feedback: null })}>Đóng</Button>
                  <Button type="primary" htmlType="submit" loading={replying}>
                    Gửi phản hồi cho học sinh
                  </Button>
                </Space>
              </div>
            </Form>
          </div>
        )}
      </Modal>
    </div>
  );
}
