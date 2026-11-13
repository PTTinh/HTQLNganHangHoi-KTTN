import React, { useCallback, useEffect, useState } from 'react';
import {
  Row,
  Col,
  Card,
  Table,
  Spin,
  Space,
  Button,
  Modal,
  Form,
  Input,
  Select,
  message,
  Popconfirm,
} from 'antd';
import { PlusOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LabelList,
} from 'recharts';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import PageHeader from '../../components/PageHeader';

export default function TeacherDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { user } = useAuthStore();
  const navigate = useNavigate();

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
      width: 110,
      render: (code) => <span style={{ fontWeight: 700, color: '#0f172a' }}>{code}</span>,
    },
    {
      title: 'Tên kỳ thi',
      dataIndex: 'title',
      key: 'title',
      render: (title) => <span style={{ fontWeight: 500, color: '#334155' }}>{title}</span>,
    },
    {
      title: 'Kết thúc',
      dataIndex: 'end_time',
      key: 'end_time',
      width: 110,
      render: (t) => (
        <span style={{ color: '#475569' }}>
          {t ? new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—'}
        </span>
      ),
    },
    {
      title: 'Đang thi',
      dataIndex: 'in_progress_count',
      key: 'in_progress_count',
      width: 95,
      render: (cnt) => <span style={{ fontWeight: 500, color: '#334155' }}>{cnt || 0} HS</span>,
    },
    {
      title: '',
      key: 'actions',
      width: 90,
      align: 'right',
      render: (_, r) => (
        <Button
          type="link"
          size="small"
          style={{ padding: 0, fontWeight: 600 }}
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
          <div style={{ fontWeight: 600, color: '#0f172a' }}>{r.student?.full_name}</div>
          <div style={{ fontSize: 12, color: '#64748b' }}>
            {r.student?.student_code || r.student?.email}
          </div>
        </div>
      ),
    },
    {
      title: 'Lớp',
      key: 'classroom',
      width: 110,
      render: (_, r) => (
        <span style={{ fontWeight: 500, color: '#334155' }}>
          {r.classroom?.class_code || r.classroom?.name}
        </span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 130,
      align: 'right',
      render: (_, r) => (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Button
            type="link"
            size="small"
            style={{ padding: 0, fontWeight: 600 }}
            onClick={() => handleApproveStudent(r.classroom_id, r.id)}
          >
            Duyệt
          </Button>
          <span style={{ color: '#cbd5e1' }}>/</span>
          <Popconfirm
            title="Từ chối học sinh này vào lớp?"
            onConfirm={() => handleRejectStudent(r.classroom_id, r.id)}
            okText="Từ chối"
            cancelText="Hủy"
          >
            <Button type="link" size="small" style={{ padding: 0, fontWeight: 500 }}>
              Từ chối
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={`Xin chào, Thầy/Cô ${user?.full_name || ''}!`}
        subtitle="Theo dõi lớp học, quản lý kỳ thi và đồng hành cùng học sinh."
        extra={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate('/teacher/exams/create')}
          >
            Tạo đề thi mới
          </Button>
        }
      />

      {stats?.pending_students > 0 && (
        <div className="soft-banner soft-banner--amber" style={{ marginBottom: 18 }}>
          <span>
            Có <strong>{stats.pending_students} học sinh</strong> đang chờ Thầy/Cô phê duyệt vào lớp học. Vui lòng duyệt ở bảng bên dưới.
          </span>
        </div>
      )}

      {/* KPI Row */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} xl={6}>
          <div className="kpi-card">
            <div className="kpi-label">Lớp học phụ trách</div>
            <div className="kpi-value" style={{ color: '#2563eb' }}>
              {stats?.classrooms || 0} / {stats?.students || 0} HS
            </div>
            <div className="kpi-sub">Chờ duyệt vào lớp: {stats?.pending_students || 0}</div>
          </div>
        </Col>

        <Col xs={24} sm={12} xl={6}>
          <div className="kpi-card">
            <div className="kpi-label">Kỳ thi đã phát hành</div>
            <div className="kpi-value" style={{ color: '#16a34a' }}>
              {stats?.published_exams || 0} / {stats?.exams || 0} đề
            </div>
            <div className="kpi-sub">Đang diễn ra hôm nay: {stats?.active_exams || 0}</div>
          </div>
        </Col>

        <Col xs={24} sm={12} xl={6}>
          <div className="kpi-card">
            <div className="kpi-label">Kho câu hỏi cá nhân</div>
            <div className="kpi-value" style={{ color: '#7c3aed' }}>
              {(stats?.my_questions || 0).toLocaleString('vi-VN')}
            </div>
            <div className="kpi-sub">
              Đang chờ Admin duyệt: {stats?.pending_public_questions || 0}
            </div>
          </div>
        </Col>

        <Col xs={24} sm={12} xl={6}>
          <div className="kpi-card">
            <div className="kpi-label">Báo lỗi / Thắc mắc câu hỏi</div>
            <div className="kpi-value" style={{ color: '#ea580c' }}>
              {stats?.pending_feedbacks || 0}
            </div>
            <div className="kpi-sub">Thắc mắc câu hỏi từ học sinh</div>
          </div>
        </Col>
      </Row>

      {/* Middle: Active exams & Pending approvals */}
      <Row gutter={[16, 16]} style={{ marginTop: 18 }}>
        <Col xs={24} lg={13}>
          <Card
            className="app-card"
            variant="borderless"
            title="Các ca thi đang diễn ra hôm nay"
            style={{ height: '100%' }}
            styles={{ body: { padding: 0 } }}
          >
            <Table
              className="app-table"
              dataSource={active_exams || []}
              columns={activeExamColumns}
              rowKey="id"
              pagination={false}
              locale={{ emptyText: 'Hôm nay không có ca thi nào đang diễn ra' }}
            />
          </Card>
        </Col>

        <Col xs={24} lg={11}>
          <Card
            className="app-card"
            variant="borderless"
            title="Học sinh chờ duyệt vào lớp"
            style={{ height: '100%' }}
            styles={{ body: { padding: 0 } }}
          >
            <Table
              className="app-table"
              dataSource={pending_members || []}
              columns={pendingStudentColumns}
              rowKey="id"
              pagination={false}
              locale={{ emptyText: 'Không có yêu cầu vào lớp nào cần phê duyệt' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Lower Row: Class Averages Chart & Question Feedbacks */}
      <Row gutter={[16, 16]} style={{ marginTop: 18 }}>
        <Col xs={24} lg={13}>
          <Card
            className="app-card"
            variant="borderless"
            title="Điểm trung bình theo từng lớp học (Thang 10)"
            style={{ height: '100%' }}
          >
            {class_averages && class_averages.length > 0 ? (
              <ResponsiveContainer width="100%" height={235}>
                <BarChart
                  data={class_averages}
                  margin={{ top: 22, right: 16, left: -16, bottom: 0 }}
                  barSize={32}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748b', fontSize: 11 }}
                  />
                  <YAxis
                    domain={[0, 10]}
                    ticks={[0, 5, 10]}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748b', fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 10,
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 8px 20px rgba(15,23,42,0.08)',
                    }}
                  />
                  <Bar
                    dataKey="average"
                    name="Điểm TB tích lũy"
                    fill="#2563eb"
                    radius={[6, 6, 0, 0]}
                  >
                    <LabelList
                      dataKey="average"
                      position="top"
                      style={{ fill: '#2563eb', fontSize: 11, fontWeight: 700 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ textAlign: 'center', padding: 52, color: '#64748b', fontSize: 13 }}>
                Chưa có dữ liệu bài thi được chấm
              </div>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={11}>
          <Card
            className="app-card"
            variant="borderless"
            title="Thắc mắc câu hỏi từ học sinh"
            style={{ height: '100%' }}
          >
            {recent_feedbacks && recent_feedbacks.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {recent_feedbacks.map((fb) => (
                  <div
                    key={fb.id}
                    style={{
                      padding: 14,
                      background: '#f8fafc',
                      borderRadius: 10,
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 4,
                      }}
                    >
                      <span style={{ fontWeight: 700, fontSize: 13, color: '#0f172a' }}>
                        {fb.student?.full_name}
                      </span>
                      <span className="app-pill app-pill--amber">Chờ xử lý</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>
                      {fb.exam?.title || 'Đề thi'}
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        color: '#334155',
                        lineHeight: 1.5,
                        marginBottom: 10,
                      }}
                    >
                      {fb.content}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setReplyModal({ visible: true, feedback: fb });
                        replyForm.setFieldsValue({
                          teacher_reply: fb.teacher_reply,
                          status: 'resolved',
                        });
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        color: '#2563eb',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        fontFamily: 'inherit',
                      }}
                    >
                      <span>Phản hồi học sinh</span>
                      <ArrowRightOutlined style={{ fontSize: 11 }} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: 52, color: '#64748b', fontSize: 13 }}>
                Không có thắc mắc câu hỏi nào
              </div>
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
            <div
              style={{
                marginBottom: 14,
                padding: 12,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 8,
              }}
            >
              <div style={{ fontWeight: 600, fontSize: 12, color: '#64748b', marginBottom: 4 }}>
                Nội dung học sinh báo lỗi:
              </div>
              <p style={{ margin: 0, color: '#0f172a' }}>{replyModal.feedback.content}</p>
            </div>

            <Form form={replyForm} layout="vertical" requiredMark={false} onFinish={handleSendReply}>
              <Form.Item
                label="Lời giải đáp của Thầy/Cô"
                name="teacher_reply"
                rules={[{ required: true, message: 'Vui lòng nhập lời giải đáp' }]}
              >
                <Input.TextArea
                  rows={4}
                  placeholder="Giải thích chi tiết hoặc ghi nhận chỉnh sửa điểm..."
                />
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
                  <Button onClick={() => setReplyModal({ visible: false, feedback: null })}>
                    Đóng
                  </Button>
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
