import React, { useCallback, useEffect, useState } from 'react';
import { Row, Col, Card, Table, Spin, Button } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LabelList,
} from 'recharts';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import PageHeader from '../../components/PageHeader';

const FB_STATUS_META = {
  resolved: { label: 'Đã giải đáp', cls: 'app-pill--green' },
  dismissed: { label: 'Bác bỏ', cls: 'app-pill--slate' },
  pending: { label: 'Đang chờ GV', cls: 'app-pill--amber' },
};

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
          <div style={{ fontWeight: 600, color: '#0f172a' }}>{t}</div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 1 }}>
            {r.subject?.name} · {r.exam_code}
          </div>
        </div>
      ),
    },
    {
      title: 'Thời lượng',
      dataIndex: 'duration_minutes',
      key: 'duration_minutes',
      width: 110,
      render: (m) => <span style={{ color: '#475569' }}>{m} phút</span>,
    },
    {
      title: 'Hạn chót',
      dataIndex: 'end_time',
      key: 'end_time',
      width: 120,
      render: (t) => (
        <span style={{ color: '#475569' }}>
          {t ? new Date(t).toLocaleDateString('vi-VN') : '—'}
        </span>
      ),
    },
    {
      title: 'Lượt',
      key: 'attempts',
      width: 80,
      render: (_, r) => (
        <span style={{ fontWeight: 500, color: '#334155' }}>
          {r.my_attempts_count} / {r.max_attempts === 0 ? '∞' : r.max_attempts}
        </span>
      ),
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
          disabled={!r.can_take}
          style={{ padding: 0, fontWeight: 600 }}
          onClick={() => navigate(`/student/exam-room/${r.id}`)}
        >
          {r.can_take ? 'Vào thi →' : 'Hết lượt'}
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Góc Học Tập & Ôn Luyện"
        subtitle={`Chào ${user?.full_name || 'bạn'}, tiếp tục hành trình chinh phục tri thức của bạn.`}
        extra={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate('/student/practice')}
          >
            Tự tạo đề từ file
          </Button>
        }
      />

      {/* KPI Row */}
      <Row gutter={[16, 16]}>
        <Col xs={12} xl={6}>
          <div className="kpi-card">
            <div className="kpi-label">Lớp học tham gia</div>
            <div className="kpi-value" style={{ color: '#2563eb' }}>
              {stats?.enrolled_classrooms || 0} lớp
            </div>
          </div>
        </Col>

        <Col xs={12} xl={6}>
          <div className="kpi-card">
            <div className="kpi-label">Bài thi đã hoàn thành</div>
            <div className="kpi-value" style={{ color: '#16a34a' }}>
              {stats?.completed_exams || 0} bài
            </div>
          </div>
        </Col>

        <Col xs={12} xl={6}>
          <div className="kpi-card">
            <div className="kpi-label">Điểm trung bình tích lũy</div>
            <div className="kpi-value" style={{ color: '#ea580c' }}>
              {stats?.average_score !== null && stats?.average_score !== undefined
                ? `${Number(stats.average_score).toFixed(2)} / 10`
                : '—'}
            </div>
          </div>
        </Col>

        <Col xs={12} xl={6}>
          <div className="kpi-card">
            <div className="kpi-label">Bộ đề tự ôn tập</div>
            <div className="kpi-value" style={{ color: '#7c3aed' }}>
              {stats?.practice_decks || 0} bộ đề
            </div>
          </div>
        </Col>
      </Row>

      {/* Score Progression Line Chart */}
      <Card
        className="app-card"
        variant="borderless"
        title="Biểu đồ tiến độ điểm số qua các kỳ thi"
        style={{ marginTop: 18 }}
      >
        {score_progression && score_progression.length > 0 ? (
          <ResponsiveContainer width="100%" height={235}>
            <LineChart
              data={score_progression}
              margin={{ top: 24, right: 28, left: -16, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis
                dataKey="exam_title"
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
                formatter={(value) => [`${value} / 10 điểm`, 'Điểm số']}
                labelFormatter={(label) => `Đề thi: ${label}`}
              />
              <Line
                type="monotone"
                dataKey="score"
                stroke="#2563eb"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#2563eb', strokeWidth: 0 }}
                activeDot={{ r: 6 }}
              >
                <LabelList
                  dataKey="score"
                  position="top"
                  offset={10}
                  style={{ fill: '#2563eb', fontSize: 11, fontWeight: 700 }}
                />
              </Line>
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div style={{ textAlign: 'center', padding: 48, color: '#64748b', fontSize: 13 }}>
            Bạn chưa hoàn thành bài thi nào để hiển thị biểu đồ tiến độ.
          </div>
        )}
      </Card>

      {/* Lower Row */}
      <Row gutter={[16, 16]} style={{ marginTop: 18 }}>
        <Col xs={24} lg={15}>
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
                Xem tất cả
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
              locale={{ emptyText: 'Hiện không có bài thi nào đang mở' }}
            />
          </Card>
        </Col>

        <Col xs={24} lg={9}>
          <Card
            className="app-card"
            variant="borderless"
            title="Thắc mắc câu hỏi của bạn"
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
                        borderBottom: '1px solid #f1f5f9',
                        paddingBottom: 12,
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
                        <span className={`app-pill ${st.cls}`}>{st.label}</span>
                        <span
                          style={{
                            fontSize: 12,
                            color: '#64748b',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {item.exam?.title || 'Câu hỏi'}
                        </span>
                      </div>

                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 500,
                          color: '#0f172a',
                          marginBottom: item.teacher_reply ? 10 : 0,
                        }}
                      >
                        {item.content}
                      </div>

                      {item.teacher_reply && (
                        <div
                          style={{
                            padding: '10px 12px',
                            background: '#eff6ff',
                            border: '1px solid #bfdbfe',
                            borderRadius: 8,
                            fontSize: 12,
                          }}
                        >
                          <div style={{ fontWeight: 700, color: '#2563eb', marginBottom: 2 }}>
                            Giáo viên phản hồi
                          </div>
                          <div style={{ color: '#334155', lineHeight: 1.5 }}>
                            {item.teacher_reply}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: 48, color: '#64748b', fontSize: 13 }}>
                Bạn chưa gửi báo lỗi hay thắc mắc câu hỏi nào
              </div>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
