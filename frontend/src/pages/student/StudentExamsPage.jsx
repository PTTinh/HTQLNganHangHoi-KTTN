import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Table, Tag, Button, Typography, message } from 'antd';
import { FormOutlined, ClockCircleOutlined } from '@ant-design/icons';
import api from '../../api/client';

const { Title, Text } = Typography;

export default function StudentExamsPage() {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchAllExams();
  }, []);

  const fetchAllExams = async () => {
    setLoading(true);
    try {
      // Get all enrolled classrooms
      const classRes = await api.get('/student/classrooms');
      const approvedClasses = classRes.data.filter((m) => m.status === 'approved');

      const allExams = [];
      for (const m of approvedClasses) {
        const exRes = await api.get(`/student/classrooms/${m.classroom.id}/exams`);
        (exRes.data.exams || []).forEach((ex) => {
          allExams.push({
            ...ex,
            classroom_name: m.classroom.name,
          });
        });
      }
      setExams(allExams);
    } catch (err) {
      message.error('Không thể tải danh sách bài thi.');
    } finally {
      setLoading(false);
    }
  };

  const columns = [
    {
      title: 'Tên kỳ thi',
      dataIndex: 'title',
      key: 'title',
      render: (t, r) => (
        <div>
          <div style={{ fontWeight: 600, fontSize: 15 }}>{t}</div>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>
            Lớp: <b>{r.classroom_name}</b> | Mã đề: {r.exam_code}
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
          {type === 'fixed' ? 'Đề cố định' : 'Đề ma trận'}
        </Tag>
      ),
    },
    {
      title: 'Thời gian thi',
      key: 'time',
      width: 180,
      render: (_, r) => (
        <div>
          <div><ClockCircleOutlined /> {r.duration_minutes} phút</div>
          <div style={{ fontSize: 11, color: '#8c8c8c' }}>
            Hạn: {new Date(r.end_time).toLocaleString('vi-VN')}
          </div>
        </div>
      ),
    },
    {
      title: 'Lượt đã thi',
      key: 'attempts',
      width: 110,
      render: (_, r) => `${r.my_attempts_count || 0} / ${r.max_attempts === 0 ? '∞' : r.max_attempts}`,
    },
    {
      title: 'Điểm số',
      key: 'score',
      width: 120,
      render: (_, r) => {
        if (!r.latest_attempt) return <Text type="secondary">Chưa thi</Text>;
        if (r.latest_attempt.status === 'in_progress') return <Tag color="processing">Đang thi</Tag>;
        return <b style={{ fontSize: 16, color: '#52c41a' }}>{Number(r.latest_attempt.total_score).toFixed(2)}</b>;
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 160,
      render: (_, r) => {
        if (r.latest_attempt && r.latest_attempt.status === 'in_progress') {
          return (
            <Button
              type="primary"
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
              icon={<FormOutlined />}
              onClick={() => navigate(`/student/exam-room/${r.id}`)}
            >
              Vào thi
            </Button>
          );
        }
        if (r.latest_attempt) {
          return (
            <Button onClick={() => navigate(`/student/exam-result/${r.latest_attempt.id}`)}>
              Xem kết quả
            </Button>
          );
        }
        return <Tag color="default">Đã đóng</Tag>;
      },
    },
  ];

  return (
    <div>
      <Title level={3}>Kỳ thi Trắc nghiệm Trực tuyến</Title>
      <Text type="secondary">Danh sách tất cả các bài thi được giao trong các lớp học bạn tham gia</Text>

      <Table
        dataSource={exams}
        columns={columns}
        rowKey="id"
        loading={loading}
        style={{ marginTop: 20 }}
        pagination={{ pageSize: 10 }}
      />
    </div>
  );
}
