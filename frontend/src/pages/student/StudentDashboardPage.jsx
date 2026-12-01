import React, { useCallback, useEffect, useState } from 'react';
import { Row, Col, Card, Table, Spin, Button, Empty } from 'antd';
import {
  ArrowRightOutlined,
  BookOutlined,
  CheckCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  TeamOutlined,
  TrophyOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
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
import { requestAppFullscreen } from '../../utils/fullscreen';

const FB_STATUS_META = {
  resolved: { label: 'Đã giải đáp', cls: 'app-pill--green' },
  dismissed: { label: 'Bác bỏ', cls: 'app-pill--slate' },
  pending: { label: 'Đang chờ GV', cls: 'app-pill--amber' },
};

export default function StudentDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/student/dashboard');
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải dữ liệu bảng điều khiển học tập.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = setTimeout(() => {
      void fetchDashboard();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchDashboard]);

  if (loading && !data) {
    return (
      <div className="app-card" style={{ textAlign: 'center', padding: '72px 24px' }}>
        <Spin size="large" />
        <div style={{ marginTop: 14, color: 'var(--text-secondary)', fontSize: 13.5 }}>
          Đang tải tổng quan góc học tập...
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="app-card" style={{ padding: 28, textAlign: 'center' }}>
        <div className="soft-banner soft-banner--red" style={{ marginBottom: 16, textAlign: 'left' }}>
          <div style={{ fontWeight: 700, marginBottom: 2 }}>Không thể tải dữ liệu</div>
          <div style={{ fontSize: 13 }}>{error}</div>
        </div>
        <Button type="primary" icon={<ReloadOutlined />} onClick={fetchDashboard}>
          Thử lại
        </Button>
      </div>
    );
  }

  const { stats, score_progression, open_exams, recent_feedbacks } = data || {};
  const averageScore =
    stats?.average_score !== null && stats?.average_score !== undefined
      ? Number(stats.average_score).toFixed(2)
      : '—';

  const openExamColumns = [
    {
      title: 'Kỳ thi',
      dataIndex: 'title',
      key: 'title',
      render: (t, r) => (
        <div>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 13.5 }}>{t}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            {r.subject?.name || 'Môn học'} {r.exam_code ? `· ${r.exam_code}` : ''}
          </div>
        </div>
      ),
    },
    {
      title: 'Thời lượng',
      dataIndex: 'duration_minutes',
      key: 'duration_minutes',
      width: 110,
      render: (m) => <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{m} phút</span>,
    },
    {
      title: 'Hạn chót',
      dataIndex: 'end_time',
      key: 'end_time',
      width: 120,
      render: (t) => (
        <span style={{ color: 'var(--text-secondary)' }}>
          {t ? new Date(t).toLocaleDateString('vi-VN') : 'Không giới hạn'}
        </span>
      ),
    },
    {
      title: 'Lượt',
      key: 'attempts',
      width: 85,
      render: (_, r) => (
        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
          {r.my_attempts_count ?? 0} / {r.max_attempts === 0 ? '∞' : r.max_attempts}
        </span>
      ),
    },
    {
      title: '',
      key: 'actions',
      width: 110,
      align: 'right',
      render: (_, r) =>
        r.can_take ? (
          <button
            type="button"
            className="pill-btn pill-btn--blue"
            onClick={() => {
              void requestAppFullscreen();
              navigate(`/student/exam-room/${r.id}`);
            }}
          >
            Vào thi <ArrowRightOutlined />
          </button>
        ) : (
          <span className="app-pill app-pill--slate">Hết lượt</span>
        ),
    },
  ];

  return (
    <div className="student-page student-dashboard">
      <PageHeader
        title={`Xin chào, ${user?.full_name || 'bạn'}!`}
        subtitle="Hãy tiếp tục ôn luyện để chinh phục mục tiêu của bạn nhé!"
        extra={
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <Button icon={<ReloadOutlined />} loading={loading} onClick={fetchDashboard}>
              Làm mới
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/student/practice')}>
              Tự tạo đề từ file
            </Button>
          </div>
        }
      />

      {error ? (
        <div
          className="soft-banner soft-banner--red"
          style={{
            marginBottom: 18,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <span>{error}</span>
          <Button size="small" icon={<ReloadOutlined />} onClick={fetchDashboard}>
            Thử lại
          </Button>
        </div>
      ) : null}

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} xl={6}>
          <StatCard
            icon={<TeamOutlined />}
            tone="blue"
            value={stats?.enrolled_classrooms ?? 0}
            label="Lớp học tham gia"
            sub="Các lớp đã được duyệt"
            onClick={() => navigate('/student/classrooms')}
          />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <StatCard
            icon={<CheckCircleOutlined />}
            tone="green"
            value={stats?.completed_exams ?? 0}
            label="Bài thi đã hoàn thành"
            sub="Tổng số lượt đã nộp"
            onClick={() => navigate('/student/exams')}
          />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <StatCard
            icon={<TrophyOutlined />}
            tone="amber"
            value={averageScore}
            label="Điểm trung bình tích lũy"
            sub="Tính trên thang điểm 10"
          />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <StatCard
            icon={<BookOutlined />}
            tone="purple"
            value={stats?.practice_decks ?? 0}
            label="Bộ đề tự ôn tập"
            sub="Lưu từ file cá nhân"
            onClick={() => navigate('/student/practice')}
          />
        </Col>
      </Row>

      <div className="student-dashboard-grid">
      <Card
        className="app-card student-dashboard-progress"
        variant="borderless"
        title="Tiến độ điểm số qua các kỳ thi"
        extra={
          score_progression?.length ? (
            <span className="app-pill app-pill--blue">
              <span className="app-pill-dot" />
              {score_progression.length} kỳ thi gần đây
            </span>
          ) : null
        }
        style={{ marginTop: 18 }}
      >
        {score_progression && score_progression.length > 0 ? (
          <ResponsiveContainer width="100%" height={218}>
            <AreaChart
              data={score_progression}
              margin={{ top: 24, right: 24, left: -14, bottom: 4 }}
            >
              <defs>
                <linearGradient id="studentScoreAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2269eb" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="#2269eb" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis
                dataKey="exam_title"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#526581', fontSize: 11.5 }}
              />
              <YAxis
                domain={[0, 10]}
                ticks={[0, 2, 4, 6, 8, 10]}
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
                formatter={(value) => [`${Number(value).toFixed(2)} / 10 điểm`, 'Điểm số']}
                labelFormatter={(label) => `Đề thi: ${label}`}
              />
              <Area
                type="monotone"
                dataKey="score"
                stroke="#2269eb"
                strokeWidth={2.5}
                fill="url(#studentScoreAreaGrad)"
                dot={{ r: 4.5, fill: '#2269eb', stroke: '#ffffff', strokeWidth: 2 }}
                activeDot={{ r: 6.5, fill: '#2269eb' }}
              >
                <LabelList
                  dataKey="score"
                  position="top"
                  offset={10}
                  formatter={(v) => (v != null ? Number(v).toFixed(1) : '')}
                  style={{ fill: '#2269eb', fontSize: 11.5, fontWeight: 700 }}
                />
              </Area>
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Bạn chưa hoàn thành bài thi nào để hiển thị biểu đồ tiến độ."
            style={{ padding: '28px 0' }}
          />
        )}
      </Card>

      <Row className="student-dashboard-detail" gutter={[16, 16]}>
        <Col xs={24} lg={15} className="student-dashboard-exams">
          <Card
            className="app-card"
            variant="borderless"
            title="Các bài thi đang mở / sắp tới"
            extra={
              <Button
                type="link"
                style={{ padding: 0, fontWeight: 600 }}
                onClick={() => navigate('/student/exams')}
              >
                Xem tất cả <ArrowRightOutlined />
              </Button>
            }
            style={{ height: '100%' }}
            styles={{ body: { padding: 0 } }}
          >
            <Table
              className="app-table"
              dataSource={open_exams || []}
              columns={openExamColumns}
              rowKey="id"
              pagination={false}
              scroll={{ x: 'max-content' }}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="Hiện không có bài thi nào đang mở."
                  />
                ),
              }}
            />
          </Card>
        </Col>

        <Col xs={24} lg={9} className="student-dashboard-feedback">
          <Card
            className="app-card"
            variant="borderless"
            title="Danh sách thắc mắc"
            style={{ height: '100%' }}
          >
            {recent_feedbacks && recent_feedbacks.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {recent_feedbacks.map((item) => {
                  const st = FB_STATUS_META[item.status] || FB_STATUS_META.pending;
                  return (
                    <div
                      key={item.id}
                      style={{
                        borderBottom: '1px solid #eef2f7',
                        paddingBottom: 14,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          marginBottom: 8,
                        }}
                      >
                        <span className={`app-pill ${st.cls}`}>
                          <span className="app-pill-dot" />
                          {st.label}
                        </span>
                        <span
                          style={{
                            fontSize: 12,
                            color: 'var(--text-muted)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                          title={item.exam?.title || 'Câu hỏi'}
                        >
                          {item.exam?.title || 'Câu hỏi'}
                        </span>
                      </div>

                      <div
                        style={{
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          lineHeight: 1.5,
                          marginBottom: item.teacher_reply ? 10 : 0,
                        }}
                      >
                        {item.content}
                      </div>

                      {item.teacher_reply ? (
                        <div className="explanation-box">
                          <div style={{ fontWeight: 700, color: '#2269eb', marginBottom: 3, fontSize: 12.5 }}>
                            Giáo viên phản hồi
                          </div>
                          <div style={{ color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.55 }}>
                            {item.teacher_reply}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Bạn chưa gửi báo lỗi hay thắc mắc câu hỏi nào."
                style={{ padding: '28px 0' }}
              />
            )}
          </Card>
        </Col>
      </Row>
      </div>
    </div>
  );
}
