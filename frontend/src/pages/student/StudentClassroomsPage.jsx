import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Row,
  Col,
  Button,
  Modal,
  Input,
  Spin,
  Drawer,
  Table,
  message,
  Empty,
} from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import api from '../../api/client';
import PageHeader from '../../components/PageHeader';

const CARD_ACCENTS = ['#2563eb', '#7c3aed', '#16a34a', '#d97706'];

export default function StudentClassroomsPage() {
  const [memberships, setMemberships] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isJoinOpen, setIsJoinOpen] = useState(false);
  const [classCode, setClassCode] = useState('');
  const [joining, setJoining] = useState(false);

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
          <div style={{ fontWeight: 600, color: '#0f172a' }}>{t}</div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 1 }}>
            Thời gian: {r.duration_minutes} phút · Thang điểm: {r.total_score_scale}
          </div>
        </div>
      ),
    },
    {
      title: 'Hạn chót',
      dataIndex: 'end_time',
      key: 'end_time',
      render: (t) => (
        <span style={{ color: '#475569' }}>
          {t ? new Date(t).toLocaleString('vi-VN') : '—'}
        </span>
      ),
    },
    {
      title: 'Kết quả',
      key: 'result',
      render: (_, r) => {
        if (!r.latest_attempt) {
          return <span className="app-pill app-pill--slate">Chưa làm bài</span>;
        }
        if (r.latest_attempt.status === 'in_progress') {
          return <span className="app-pill app-pill--blue">Đang làm dở</span>;
        }
        if (r.review_mode === 'no_review' || r.latest_attempt.total_score == null) {
          return <span className="app-pill app-pill--slate">Đã nộp (Ẩn điểm)</span>;
        }
        return (
          <span className="app-pill app-pill--green">
            Đạt: {Number(r.latest_attempt.total_score).toFixed(2)} đ
          </span>
        );
      },
    },
    {
      title: 'Hành động',
      key: 'actions',
      align: 'right',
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
        return <span style={{ color: '#94a3b8', fontSize: 12 }}>Chưa mở</span>;
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Lớp học của tôi"
        subtitle="Theo dõi lớp học và các bài thi được giảng viên giao."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsJoinOpen(true)}>
            Tham gia bằng Mã lớp
          </Button>
        }
      />

      <Spin spinning={loading}>
        {memberships.length === 0 && !loading ? (
          <div className="app-card" style={{ padding: 48, textAlign: 'center' }}>
            <Empty description="Bạn chưa tham gia lớp học nào. Hãy bấm 'Tham gia bằng Mã lớp' để bắt đầu." />
          </div>
        ) : (
          <Row gutter={[18, 18]}>
            {memberships.map((m, idx) => {
              const c = m.classroom || {};
              const isApproved = m.status === 'approved';
              const accentColor = isApproved
                ? CARD_ACCENTS[idx % CARD_ACCENTS.length]
                : '#d97706';

              return (
                <Col xs={24} md={12} lg={8} key={m.id}>
                  <div
                    className="app-card"
                    style={{
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      height: '100%',
                    }}
                  >
                    <div style={{ height: 4, background: accentColor }} />

                    <div style={{ padding: '20px 22px 18px', flex: 1 }}>
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          letterSpacing: '0.04em',
                          color: '#2563eb',
                          textTransform: 'uppercase',
                          marginBottom: 6,
                        }}
                      >
                        NHÓM LỚP · {c.class_code}
                      </div>

                      <h3
                        style={{
                          margin: '0 0 12px',
                          fontSize: 17,
                          fontWeight: 700,
                          color: '#0f172a',
                          lineHeight: 1.35,
                        }}
                      >
                        {c.name}
                      </h3>

                      <div style={{ marginBottom: 14 }}>
                        <span
                          className={`app-pill ${
                            isApproved ? 'app-pill--green' : 'app-pill--amber'
                          }`}
                        >
                          {isApproved ? 'Đã duyệt' : 'Chờ duyệt'}
                        </span>
                      </div>

                      <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.7 }}>
                        <div>
                          Môn học: <strong style={{ color: '#0f172a' }}>{c.subject?.name}</strong>{' '}
                          {c.subject?.code ? `(${c.subject.code})` : ''}
                        </div>
                        <div>
                          Giảng viên:{' '}
                          <strong style={{ color: '#0f172a' }}>{c.teacher?.full_name}</strong>
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        borderTop: '1px solid #f1f5f9',
                        padding: '13px 22px',
                        background: '#ffffff',
                      }}
                    >
                      {isApproved ? (
                        <button
                          type="button"
                          onClick={() => handleOpenExams(c)}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            color: '#2563eb',
                            fontWeight: 600,
                            fontSize: 13,
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                          }}
                        >
                          Xem đề thi của lớp →
                        </button>
                      ) : (
                        <span style={{ fontSize: 13, color: '#64748b' }}>
                          Đang chờ giảng viên phê duyệt
                        </span>
                      )}
                    </div>
                  </div>
                </Col>
              );
            })}
          </Row>
        )}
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
        <p style={{ color: '#475569', marginBottom: 12 }}>
          Nhập mã lớp học (6 ký tự) do giáo viên cung cấp:
        </p>
        <Input
          placeholder="Ví dụ: MMT001"
          size="large"
          value={classCode}
          onChange={(e) => setClassCode(e.target.value.toUpperCase())}
          maxLength={10}
          style={{
            textTransform: 'uppercase',
            letterSpacing: 3,
            fontWeight: 700,
            textAlign: 'center',
          }}
        />
      </Modal>

      {/* Drawer Classroom Exams */}
      <Drawer
        title={selectedClass ? `Đề thi lớp: ${selectedClass.name}` : 'Đề thi'}
        size="min(740px, 100vw)"
        open={Boolean(selectedClass)}
        onClose={() => setSelectedClass(null)}
      >
        <Table
          className="app-table"
          dataSource={exams}
          columns={examColumns}
          rowKey="id"
          loading={examsLoading}
          pagination={false}
          locale={{ emptyText: 'Lớp học này chưa có bài thi nào được giao' }}
        />
      </Drawer>
    </div>
  );
}
