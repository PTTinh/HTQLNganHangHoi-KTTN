import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Row,
  Col,
  Card,
  Button,
  Modal,
  Input,
  Tag,
  Space,
  Spin,
  Drawer,
  Table,
  message,
  Typography,
} from 'antd';
import {
  TeamOutlined,
  PlusOutlined,
  FormOutlined,
} from '@ant-design/icons';
import api from '../../api/client';

const { Title, Text, Paragraph } = Typography;

export default function StudentClassroomsPage() {
  const [memberships, setMemberships] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isJoinOpen, setIsJoinOpen] = useState(false);
  const [classCode, setClassCode] = useState('');
  const [joining, setJoining] = useState(false);

  // Classroom exams drawer
  const [selectedClass, setSelectedClass] = useState(null);
  const [exams, setExams] = useState([]);
  const [examsLoading, setExamsLoading] = useState(false);

  const navigate = useNavigate();

  const fetchClassrooms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/student/classrooms');
      setMemberships(res.data);
    } catch {
      message.error('Không thể tải danh sách lớp học.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchClassrooms();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchClassrooms]);

  const handleJoinClass = async () => {
    if (!classCode.trim()) {
      message.warning('Vui lòng nhập mã lớp học!');
      return;
    }
    setJoining(true);
    try {
      const res = await api.post('/student/classrooms/join', { class_code: classCode });
      message.success(res.data.message);
      setIsJoinOpen(false);
      setClassCode('');
      fetchClassrooms();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể tham gia lớp học.');
    } finally {
      setJoining(false);
    }
  };

  const handleOpenExams = async (classroom) => {
    setSelectedClass(classroom);
    setExamsLoading(true);
    try {
      const res = await api.get(`/student/classrooms/${classroom.id}/exams`);
      setExams(res.data.exams);
    } catch {
      message.error('Không thể tải danh sách bài thi của lớp.');
    } finally {
      setExamsLoading(false);
    }
  };

  const examColumns = [
    {
      title: 'Tên kỳ thi',
      dataIndex: 'title',
      key: 'title',
      render: (t, r) => (
        <div>
          <b>{t}</b>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>
            Thời gian: {r.duration_minutes} phút | Thang điểm: {r.total_score_scale}
          </div>
        </div>
      ),
    },
    {
      title: 'Hạn chót',
      dataIndex: 'end_time',
      key: 'end_time',
      render: (t) => new Date(t).toLocaleString('vi-VN'),
    },
    {
      title: 'Kết quả của bạn',
      key: 'result',
      render: (_, r) => {
        if (!r.latest_attempt) {
          return <Tag color="default">Chưa làm bài</Tag>;
        }
        if (r.latest_attempt.status === 'in_progress') {
          return <Tag color="processing">Đang làm dở</Tag>;
        }
        if (r.review_mode === 'no_review' || r.latest_attempt.total_score == null) {
          return <Tag>Đã nộp (Ẩn điểm)</Tag>;
        }
        return (
          <Tag color="success">
            Đạt: <b>{r.latest_attempt.total_score}</b> điểm
          </Tag>
        );
      },
    },
    {
      title: 'Hành động',
      key: 'actions',
      render: (_, r) => {
        if (r.latest_attempt && r.latest_attempt.status === 'in_progress') {
          return (
            <Button
              type="primary"
              size="small"
              onClick={() => navigate(`/student/exam-room/${r.id}`)}
            >
              Tiếp tục thi
            </Button>
          );
        }
        if (r.can_take) {
          return (
            <Button
              type="primary"
              size="small"
              icon={<FormOutlined />}
              onClick={() => navigate(`/student/exam-room/${r.id}`)}
            >
              Vào thi ngay
            </Button>
          );
        }
        if (r.latest_attempt) {
          return (
            <Button
              size="small"
              onClick={() => navigate(`/student/exam-result/${r.latest_attempt.id}`)}
            >
              Xem kết quả
            </Button>
          );
        }
        return <Text type="secondary">Chưa mở</Text>;
      },
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>Lớp học của tôi</Title>
          <Text type="secondary">Danh sách các lớp học phần bạn đã tham gia</Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsJoinOpen(true)}>
          Tham gia lớp bằng Mã lớp
        </Button>
      </div>

      <Spin spinning={loading}>
        <Row gutter={[16, 16]}>
          {memberships.map((m) => {
            const c = m.classroom;
            return (
              <Col xs={24} sm={12} md={8} key={m.id}>
                <Card
                  title={
                    <Space>
                      <TeamOutlined style={{ color: '#1677ff' }} />
                      <span>{c.name}</span>
                    </Space>
                  }
                  extra={
                    <Tag color={m.status === 'approved' ? 'success' : 'warning'}>
                      {m.status === 'approved' ? 'Đã duyệt' : 'Chờ duyệt'}
                    </Tag>
                  }
                  actions={[
                    <Button key="view-exams" type="link" onClick={() => handleOpenExams(c)}>
                      Xem đề thi của lớp
                    </Button>,
                  ]}
                >
                  <Paragraph style={{ margin: 0 }}>
                    Môn học: <b>{c.subject?.name}</b> ({c.subject?.code})
                  </Paragraph>
                  <Paragraph style={{ margin: 0, marginTop: 4 }}>
                    Giảng viên: <b>{c.teacher?.full_name}</b>
                  </Paragraph>
                  <Paragraph style={{ margin: 0, marginTop: 4 }}>
                    Mã lớp: <Tag color="cyan">{c.class_code}</Tag>
                  </Paragraph>
                </Card>
              </Col>
            );
          })}
        </Row>
      </Spin>

      {/* Modal Join Classroom */}
      <Modal
        title="Tham gia lớp học mới"
        open={isJoinOpen}
        onCancel={() => setIsJoinOpen(false)}
        onOk={handleJoinClass}
        confirmLoading={joining}
        okText="Tham gia ngay"
        cancelText="Đóng"
      >
        <p>Nhập mã lớp học (6 ký tự) do giáo viên cung cấp:</p>
        <Input
          placeholder="Ví dụ: MMT001"
          size="large"
          value={classCode}
          onChange={(e) => setClassCode(e.target.value.toUpperCase())}
          maxLength={10}
          style={{ textTransform: 'uppercase', letterSpacing: 2, fontWeight: 'bold', textAlign: 'center' }}
        />
      </Modal>

      {/* Drawer Classroom Exams */}
      <Drawer
        title={selectedClass ? `Đề thi: ${selectedClass.name}` : 'Đề thi'}
        width={720}
        open={Boolean(selectedClass)}
        onClose={() => setSelectedClass(null)}
      >
        <Table
          dataSource={exams}
          columns={examColumns}
          rowKey="id"
          loading={examsLoading}
          pagination={false}
        />
      </Drawer>
    </div>
  );
}

