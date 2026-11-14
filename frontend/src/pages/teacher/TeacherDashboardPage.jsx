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
  Empty,
  message,
  Popconfirm,
} from 'antd';
import {
  ArrowRightOutlined,
  ClockCircleOutlined,
  BarChartOutlined,
  BookOutlined,
  CheckOutlined,
  CloseOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  FileTextOutlined,
  MessageOutlined,
  PlusOutlined,
  ReloadOutlined,
  TeamOutlined,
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
  LabelList,
} from 'recharts';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import { getAvatarColor, getInitials } from '../../utils/ui';

export default function TeacherDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [processingMemberId, setProcessingMemberId] = useState(null);
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const [replyModal, setReplyModal] = useState({ visible: false, feedback: null });
  const [replyForm] = Form.useForm();
  const [replying, setReplying] = useState(false);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.get('/teacher/dashboard');
      setData(res.data);
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message || 'Không thể tải dữ liệu bảng điều khiển giáo viên.'
      );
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
    setProcessingMemberId(memberId);
    try {
      await api.patch(`/teacher/classrooms/${classroomId}/members/${memberId}`, {
        status: 'approved',
      });
      message.success('Đã phê duyệt học sinh vào lớp!');
      fetchDashboard();
    } catch {
      message.error('Thao tác phê duyệt thất bại.');
    } finally {
      setProcessingMemberId(null);
    }
  };

  const handleRejectStudent = async (classroomId, memberId) => {
    setProcessingMemberId(memberId);
    try {
      await api.patch(`/teacher/classrooms/${classroomId}/members/${memberId}`, {
        status: 'remove',
      });
      message.info('Đã từ chối yêu cầu vào lớp.');
      fetchDashboard();
    } catch {
      message.error('Thao tác từ chối thất bại.');
    } finally {
      setProcessingMemberId(null);
    }
  };

  const handleSendReply = async (values) => {
    if (!replyModal.feedback) return;
    setReplying(true);
    try {
      const res = await api.put(
        `/teacher/question-feedbacks/${replyModal.feedback.id}/reply`,
        values
      );
      message.success(res.data.message || 'Đã gửi phản hồi cho học sinh.');
      setReplyModal({ visible: false, feedback: null });
      fetchDashboard();
    } catch {
      message.error('Không thể gửi phản hồi.');
    } finally {
      setReplying(false);
    }
  };

  if (loading && !data) {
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
      width: 118,
      render: (code) => <span className="classroom-code-pill">{code}</span>,
    },
    {
      title: 'Tên kỳ thi',
      dataIndex: 'title',
      key: 'title',
      render: (title) => (
        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{title}</span>
      ),
    },
    {
      title: 'Kết thúc',
      dataIndex: 'end_time',
      key: 'end_time',
      width: 105,
      render: (t) => (
        <span style={{ color: 'var(--text-secondary)' }}>
          {t
            ? new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
            : '—'}
        </span>
      ),
    },
    {
      title: 'Đang thi',
      dataIndex: 'in_progress_count',
      key: 'in_progress_count',
      width: 96,
      render: (cnt) => (
        <span className="app-pill app-pill--blue">
          <span className="app-pill-dot" />
          {cnt || 0} HS
        </span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 115,
      align: 'right',
      render: (_, r) => (
        <Button
          size="small"
          className="pill-btn pill-btn--blue"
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
      render: (_, r) => {
        const name = r.student?.full_name || 'Học sinh';
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              className="user-avatar-chip"
              style={{ background: getAvatarColor(r.student?.email || name) }}
            >
              {getInitials(name)}
            </span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {r.student?.student_code || r.student?.email}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Lớp',
      key: 'classroom',
      width: 120,
      render: (_, r) => (
        <span className="app-pill app-pill--slate">
          {r.classroom?.class_code || r.classroom?.name}
        </span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 168,
      align: 'right',
      render: (_, r) => {
        const isBusy = processingMemberId === r.id;
        return (
          <Space size={6}>
            <Button
              size="small"
              className="pill-btn pill-btn--green"
              icon={<CheckOutlined />}
              loading={isBusy}
              disabled={isBusy}
              onClick={() => handleApproveStudent(r.classroom_id, r.id)}
            >
              Duyệt
            </Button>
            <Popconfirm
              title="Từ chối học sinh này vào lớp?"
              onConfirm={() => handleRejectStudent(r.classroom_id, r.id)}
              okText="Từ chối"
              cancelText="Hủy"
            >
              <Button
                size="small"
                className="pill-btn pill-btn--red"
                icon={<CloseOutlined />}
                disabled={isBusy}
              >
                Từ chối
              </Button>
            </Popconfirm>
          </Space>
        );
      },
    },
  ];

  return (
    <div className="teacher-page teacher-dashboard">
      <PageHeader
        title={`Xin chào, Thầy/Cô ${user?.full_name || ''}!`}
        subtitle="Theo dõi lớp học, quản lý kỳ thi và đồng hành cùng học sinh."
        extra={
          <Space wrap>
            <Button icon={<ReloadOutlined />} loading={loading} onClick={fetchDashboard}>
              Làm mới
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate('/teacher/exams/create')}
            >
              Tạo đề thi mới
            </Button>
          </Space>
        }
      />

      {errorMsg && (
        <div role="alert" className="soft-banner soft-banner--red" style={{ marginBottom: 18 }}>
          <div className="soft-banner-content">
            <ExclamationCircleOutlined />
            <span>{errorMsg}</span>
          </div>
          <Button size="small" onClick={fetchDashboard}>
            Thử lại
          </Button>
        </div>
      )}

      {stats?.pending_students > 0 && (
        <div className="soft-banner soft-banner--amber" style={{ marginBottom: 18 }}>
          <div className="soft-banner-content">
            <ExclamationCircleOutlined />
            <span>
              Có <strong>{stats.pending_students} học sinh</strong> đang chờ Thầy/Cô phê duyệt vào
              lớp học. Vui lòng xem xét ở bảng bên dưới.
            </span>
          </div>
          <Button
            size="small"
            className="pill-btn pill-btn--amber"
            onClick={() => navigate('/teacher/classrooms')}
          >
            Quản lý lớp học
          </Button>
        </div>
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} xl={6}>
          <StatCard
            icon={<TeamOutlined />}
            tone="blue"
            value={`${stats?.classrooms || 0} lớp · ${stats?.students || 0} HS`}
            label="Lớp học phụ trách"
            sub={`Chờ duyệt vào lớp: ${stats?.pending_students || 0}`}
            onClick={() => navigate('/teacher/classrooms')}
          />
        </Col>

        <Col xs={24} sm={12} xl={6}>
          <StatCard
            icon={<FileTextOutlined />}
            tone="green"
            value={`${stats?.published_exams || 0} / ${stats?.exams || 0} đề`}
            label="Kỳ thi đã phát hành"
            sub={`Đang diễn ra hôm nay: ${stats?.active_exams || 0}`}
            onClick={() => navigate('/teacher/exams')}
          />
        </Col>

        <Col xs={24} sm={12} xl={6}>
          <StatCard
            icon={<BookOutlined />}
            tone="purple"
            value={(stats?.my_questions || 0).toLocaleString('vi-VN')}
            label="Kho câu hỏi cá nhân"
            sub={`Chờ Admin duyệt: ${stats?.pending_public_questions || 0}`}
            onClick={() => navigate('/teacher/questions')}
          />
        </Col>

        <Col xs={24} sm={12} xl={6}>
          <StatCard
            icon={<MessageOutlined />}
            tone="amber"
            value={stats?.pending_feedbacks || 0}
            label="Báo lỗi / Thắc mắc câu hỏi"
            sub="Thắc mắc từ học sinh cần phản hồi"
            onClick={() => navigate('/teacher/questions')}
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 18 }}>
        <Col xs={24} lg={12}>
          <Card
            className="app-card"
            variant="borderless"
            title={<span className="teacher-section-title"><ClockCircleOutlined /> Ca thi đang diễn ra</span>}
            extra={
              <span className="app-pill app-pill--green">
                <span className="app-pill-dot" />
                {active_exams?.length || 0} đang mở
              </span>
            }
            style={{ height: '100%' }}
            styles={{ body: { padding: 0 } }}
          >
            <Table
              className="app-table"
              dataSource={active_exams || []}
              columns={activeExamColumns}
              rowKey="id"
              pagination={false}
              scroll={{ x: 'max-content' }}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="Hôm nay không có ca thi nào đang diễn ra"
                  />
                ),
              }}
            />
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card
            className="app-card"
            variant="borderless"
            title={<span className="teacher-section-title"><TeamOutlined /> Học sinh chờ duyệt</span>}
            extra={
              <span className="app-pill app-pill--amber">
                {pending_members?.length || 0} yêu cầu
              </span>
            }
            style={{ height: '100%' }}
            styles={{ body: { padding: 0 } }}
          >
            <Table
              className="app-table"
              dataSource={pending_members || []}
              columns={pendingStudentColumns}
              rowKey="id"
              pagination={false}
              scroll={{ x: 'max-content' }}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="Không có yêu cầu vào lớp nào cần phê duyệt"
                  />
                ),
              }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 18 }}>
        <Col xs={24} lg={12}>
          <Card
            className="app-card"
            variant="borderless"
            title={<span className="teacher-section-title"><BarChartOutlined /> Điểm trung bình theo lớp</span>}
            style={{ height: '100%' }}
          >
            {class_averages && class_averages.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart
                  data={class_averages}
                  margin={{ top: 22, right: 16, left: -16, bottom: 0 }}
                  barSize={36}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#526581', fontSize: 11.5 }}
                  />
                  <YAxis
                    domain={[0, 10]}
                    ticks={[0, 5, 10]}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#526581', fontSize: 11.5 }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 10,
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 8px 20px rgba(16, 34, 61, 0.08)',
                    }}
                  />
                  <Bar
                    dataKey="average"
                    name="Điểm TB tích lũy"
                    fill="#2269eb"
                    radius={[6, 6, 0, 0]}
                  >
                    <LabelList
                      dataKey="average"
                      position="top"
                      style={{ fill: '#2269eb', fontSize: 11, fontWeight: 700 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ padding: '44px 0' }}>
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Chưa có dữ liệu bài thi được chấm"
                />
              </div>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card
            className="app-card"
            variant="borderless"
            title="Thắc mắc câu hỏi từ học sinh"
            extra={
              <Button
                type="link"
                size="small"
                style={{ padding: 0, fontWeight: 600 }}
                onClick={() => navigate('/teacher/questions')}
              >
                Xem tất cả
              </Button>
            }
            style={{ height: '100%' }}
          >
            {recent_feedbacks && recent_feedbacks.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {recent_feedbacks.map((fb) => {
                  const name = fb.student?.full_name || 'Học sinh';
                  return (
                    <div
                      key={fb.id}
                      style={{
                        padding: 14,
                        background: '#f8fafc',
                        borderRadius: 12,
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 10,
                          marginBottom: 8,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <span
                            className="user-avatar-chip"
                            style={{
                              width: 28,
                              height: 28,
                              fontSize: 11,
                              background: getAvatarColor(name),
                            }}
                          >
                            {getInitials(name)}
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                fontWeight: 700,
                                fontSize: 13,
                                color: 'var(--text-primary)',
                              }}
                            >
                              {name}
                            </div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                              {fb.exam?.title || 'Đề thi'}
                            </div>
                          </div>
                        </div>
                        <span className="app-pill app-pill--amber">Chờ xử lý</span>
                      </div>

                      <div
                        style={{
                          fontSize: 13,
                          color: 'var(--text-secondary)',
                          lineHeight: 1.55,
                          marginBottom: 10,
                        }}
                      >
                        {fb.content}
                      </div>

                      <Button
                        size="small"
                        className="pill-btn pill-btn--blue"
                        icon={<ArrowRightOutlined />}
                        iconPlacement="end"
                        onClick={() => {
                          setReplyModal({ visible: true, feedback: fb });
                          replyForm.setFieldsValue({
                            teacher_reply: fb.teacher_reply || '',
                            status: 'resolved',
                          });
                        }}
                      >
                        Phản hồi học sinh
                      </Button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ padding: '44px 0' }}>
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Không có thắc mắc câu hỏi nào"
                />
              </div>
            )}
          </Card>
        </Col>
      </Row>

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
                border: '1px solid var(--border-color)',
                borderRadius: 10,
              }}
            >
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 12,
                  color: 'var(--text-muted)',
                  marginBottom: 4,
                }}
              >
                Nội dung học sinh báo lỗi:
              </div>
              <p style={{ margin: 0, color: 'var(--text-primary)' }}>
                {replyModal.feedback.content}
              </p>
            </div>

            <Form
              form={replyForm}
              layout="vertical"
              requiredMark={false}
              onFinish={handleSendReply}
            >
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
