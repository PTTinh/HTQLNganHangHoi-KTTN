import React, { useCallback, useEffect, useState } from 'react';
import { Card, Spin, Button, Empty } from 'antd';
import {
  ReloadOutlined,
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
import { chartTooltipProps } from '../../theme/chartStyle';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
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
      const [dashboard, examList] = await Promise.allSettled([
        api.get('/student/dashboard'), api.get('/student/exams'),
      ]);
      if (dashboard.status === 'rejected') throw dashboard.reason;
      const exams = examList.value?.data;
      const assigned = Array.isArray(exams) ? exams : exams?.exams || [];
      const resumed = assigned.filter(exam => exam.latest_attempt?.status === 'in_progress');
      const running = new Set(resumed.map(exam => exam.id));
      setData({ ...dashboard.value.data, resumed,
        open_exams: [...resumed, ...(dashboard.value.data.open_exams || []).filter(exam => !running.has(exam.id))],
      });
      if (examList.status === 'rejected') setError('Không thể tải tiến độ các lượt thi.');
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

  const featured = data?.resumed?.[0] || open_exams?.find(exam => exam.can_take);
  const inProgress = featured?.latest_attempt?.status === 'in_progress';
  return (
    <div className="student-page student-dashboard">
      <section className="academic-hero kttn-dashboard-hero">
        <div><p>Góc học tập của {user?.full_name || 'bạn'}</p>
          <h1>Chào {user?.full_name?.trim().split(/\s+/).at(-1) || 'bạn'}, sẵn sàng cho bài hôm nay chưa?</h1>
          <dl className="kttn-hero-stats">
            {[[stats?.enrolled_classrooms || 0, 'lớp đã tham gia'], [stats?.completed_exams || 0, 'bài đã hoàn thành'],
              [averageScore, 'điểm trung bình']].map(([value, label]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
        </div>
      </section>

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

      <div className="kttn-student-dashboard">
        <section className="app-card resume-exam-card">
          <div className="kttn-exam-kicker"><strong>Kỳ thi nổi bật</strong>{inProgress && <span className="app-pill app-pill--amber">Đang làm dở</span>}</div>
          {featured ? <>
            <h2>{featured.title}</h2>
            <p>{featured.classroom_name || featured.subject?.name} · {featured.duration_minutes} phút
              {featured.end_time && ' · Hạn ' + new Date(featured.end_time).toLocaleString('vi-VN')}</p>
            {inProgress && <p className="kttn-resume-hint">Bạn đang làm dở. Thời gian làm bài vẫn đang đếm.</p>}
            <Button type="primary" onClick={() => {
              void requestAppFullscreen();
              navigate('/student/exam-room/' + featured.id, { state: { examTitle: featured.title } });
            }}>{inProgress ? 'Tiếp tục' : 'Vào thi'}</Button>
          </> : <p>Hiện không có kỳ thi đang mở.</p>}
        </section>
        <Card className="app-card kttn-study-links" title="Ôn tập">
          <p>Luyện lại câu từng làm sai hoặc bộ đề tự soạn.</p>
          <Button block onClick={() => navigate('/student/practice', { state: { activeTab: 'mistakes' } })}>Luyện lại câu sai</Button>
          <Button block onClick={() => navigate('/student/practice', { state: { activeTab: 'decks' } })}>Bộ đề của tôi</Button>
        </Card>
      <Card
        className="app-card student-dashboard-progress"
        variant="borderless"
        title="Điểm các bài gần đây"
        extra={
          score_progression?.length ? (
            <span className="app-pill app-pill--blue">
              <span className="app-pill-dot" />
              {score_progression.length} kỳ thi gần đây
            </span>
          ) : null
        }

      >
        {score_progression && score_progression.length > 0 ? (
          <ResponsiveContainer width="100%" height={218}>
            <AreaChart
              data={score_progression}
              margin={{ top: 24, right: 24, left: -14, bottom: 4 }}
            >
              <defs>
                <linearGradient id="studentScoreAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--brand-primary)" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="var(--brand-primary)" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
              <XAxis
                dataKey="exam_title"
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'var(--text-muted)', fontSize: 11.5 }}
              />
              <YAxis
                domain={[0, 10]}
                ticks={[0, 2, 4, 6, 8, 10]}
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'var(--text-muted)', fontSize: 11.5 }}
              />
              <Tooltip
                {...chartTooltipProps}
                formatter={(value) => [`${Number(value).toFixed(2)} / 10 điểm`, 'Điểm số']}
                labelFormatter={(label) => `Đề thi: ${label}`}
              />
              <Area
                type="monotone"
                dataKey="score"
                stroke="var(--brand-primary)"
                strokeWidth={2.5}
                fill="url(#studentScoreAreaGrad)"
                dot={{ r: 4.5, fill: 'var(--brand-primary)', stroke: 'var(--bg-surface)', strokeWidth: 2 }}
                activeDot={{ r: 6.5, fill: 'var(--brand-primary)' }}
              >
                <LabelList
                  dataKey="score"
                  position="top"
                  offset={10}
                  formatter={(v) => (v != null ? Number(v).toFixed(1) : '')}
                  style={{ fill: 'var(--brand-primary)', fontSize: 11.5, fontWeight: 700 }}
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


          <Card
            className="app-card"
            variant="borderless"
            title="Phản hồi của giáo viên"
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
                        borderBottom: '1px solid var(--border-subtle)',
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
                          <div style={{ fontWeight: 700, color: 'var(--brand-primary)', marginBottom: 3, fontSize: 12.5 }}>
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

        <Card className="app-card kttn-recent-results" title="Lịch sử gần đây"
          extra={<Button type="link" onClick={() => navigate('/student/exams')}>Tất cả kỳ thi</Button>}>
          {score_progression?.length ? [...score_progression].reverse().slice(0, 5).map(item => (
            <article key={item.attempt_id} className="kttn-history-item">
              <div><strong>{item.exam_title}</strong><div className="kttn-exam-facts">{item.date}</div></div>
              <span>{Number(item.raw_score ?? item.score).toLocaleString('vi-VN')} điểm</span>
              <Button onClick={() => navigate('/student/exam-result/' + item.attempt_id)}>Xem</Button>
            </article>
          )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có kết quả được công bố" />}
        </Card>

      </div>
    </div>
  );
}
