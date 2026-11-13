import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Table, Tag, Button, Typography, Input, Card, Space, Modal, message } from 'antd';
import { FormOutlined, ClockCircleOutlined, LockOutlined, HistoryOutlined, SearchOutlined } from '@ant-design/icons';
import api from '../../api/client';

const { Title, Text } = Typography;

export default function StudentExamsPage() {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(false);
  const [examCodeInput, setExamCodeInput] = useState('');
  const [searchingCode, setSearchingCode] = useState(false);
  const [historyExam, setHistoryExam] = useState(null);
  const navigate = useNavigate();

  const fetchAllExams = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/student/exams');
      setExams(res.data || []);
    } catch {
      message.error('Không thể tải danh sách bài thi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchAllExams();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchAllExams]);

  const handleJoinByCode = async () => {
    if (!examCodeInput.trim()) {
      message.warning('Vui lòng nhập Mã phòng thi!');
      return;
    }
    setSearchingCode(true);
    try {
      const res = await api.post('/student/exams/find-by-code', {
        exam_code: examCodeInput.trim().toUpperCase(),
      });
      const ex = res.data.exam;
      if (ex.latest_attempt?.status === 'in_progress' || ex.can_take) {
        navigate(`/student/exam-room/${ex.id}`);
      } else if (ex.latest_attempt) {
        message.info('Bạn đã hoàn thành số lượt thi tối đa của đề này. Đang mở kết quả...');
        navigate(`/student/exam-result/${ex.latest_attempt.id}`);
      } else {
        message.warning('Đề thi hiện không trong thời gian mở.');
      }
    } catch (err) {
      message.error(err.response?.data?.message || 'Không tìm thấy phòng thi.');
    } finally {
      setSearchingCode(false);
    }
  };

  const columns = [
    {
      title: 'Tên kỳ thi',
      dataIndex: 'title',
      key: 'title',
      render: (t, r) => (
        <div>
          <div style={{ fontWeight: 600, fontSize: 15 }}>
            {t}{' '}
            {r.has_password && (
              <Tag color="gold" icon={<LockOutlined />} style={{ marginLeft: 4 }}>
                Có mật khẩu
              </Tag>
            )}
          </div>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>
            Lớp: <b>{r.classroom_name}</b> | Mã đề: <b>{r.exam_code}</b>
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
        if (r.review_mode === 'no_review' || r.latest_attempt.total_score == null) return <Tag>Đã nộp (Ẩn điểm)</Tag>;
        return <b style={{ fontSize: 16, color: '#52c41a' }}>{Number(r.latest_attempt.total_score).toFixed(2)}</b>;
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 240,
      render: (_, r) => (
        <Space wrap>
          {r.latest_attempt && r.latest_attempt.status === 'in_progress' ? (
            <Button
              type="primary"
              onClick={() => navigate(`/student/exam-room/${r.id}`)}
            >
              Tiếp tục thi
            </Button>
          ) : r.can_take ? (
            <Button
              type="primary"
              icon={<FormOutlined />}
              onClick={() => navigate(`/student/exam-room/${r.id}`)}
            >
              {r.my_attempts_count > 0 ? 'Thi lại' : 'Vào thi'}
            </Button>
          ) : !r.latest_attempt ? (
            <Tag color="default">Đã đóng</Tag>
          ) : null}

          {r.latest_attempt && r.latest_attempt.status !== 'in_progress' && (
            <Button onClick={() => navigate(`/student/exam-result/${r.latest_attempt.id}`)}>
              Xem kết quả
            </Button>
          )}

          {(r.attempts_history || []).length > 1 && (
            <Button
              size="small"
              icon={<HistoryOutlined />}
              onClick={() => setHistoryExam(r)}
            >
              Lịch sử ({r.attempts_history.length})
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>Kỳ thi Trắc nghiệm Trực tuyến</Title>
          <Text type="secondary">Danh sách tất cả các bài thi được giao trong các lớp học bạn tham gia</Text>
        </div>

        <Card size="small" style={{ background: '#f0f5ff', borderColor: '#adc6ff' }}>
          <Space>
            <Input
              placeholder="Nhập Mã phòng thi (VD: EXAMFIX01)"
              prefix={<SearchOutlined />}
              value={examCodeInput}
              onChange={(e) => setExamCodeInput(e.target.value.toUpperCase())}
              onPressEnter={handleJoinByCode}
              style={{ width: 240, fontWeight: 'bold' }}
            />
            <Button type="primary" loading={searchingCode} onClick={handleJoinByCode}>
              Vào thi nhanh
            </Button>
          </Space>
        </Card>
      </div>

      <Table
        dataSource={exams}
        columns={columns}
        rowKey="id"
        loading={loading}
        style={{ marginTop: 20 }}
        pagination={{ pageSize: 10 }}
      />

      <Modal
        title={historyExam ? `Lịch sử các lần thi: ${historyExam.title}` : 'Lịch sử thi'}
        open={Boolean(historyExam)}
        onCancel={() => setHistoryExam(null)}
        footer={null}
      >
        <Table
          dataSource={historyExam?.attempts_history || []}
          rowKey="id"
          size="small"
          pagination={false}
          columns={[
            {
              title: 'Lượt thi',
              dataIndex: 'attempt_number',
              render: (n) => <b>Lần #{n}</b>,
            },
            {
              title: 'Điểm số',
              dataIndex: 'total_score',
              render: (s) => (s !== null ? <b style={{ color: '#52c41a' }}>{Number(s).toFixed(2)}</b> : '---'),
            },
            {
              title: 'Số câu đúng',
              render: (_, a) => `${a.correct_count || 0} / ${a.total_questions}`,
            },
            {
              title: 'Thời gian nộp',
              dataIndex: 'submitted_at',
              render: (t) => (t ? new Date(t).toLocaleString('vi-VN') : 'Đang thi'),
            },
            {
              title: '',
              render: (_, a) =>
                a.status !== 'in_progress' && (
                  <Button
                    size="small"
                    type="link"
                    onClick={() => {
                      setHistoryExam(null);
                      navigate(`/student/exam-result/${a.id}`);
                    }}
                  >
                    Chi tiết
                  </Button>
                ),
            },
          ]}
        />
      </Modal>
    </div>
  );
}
