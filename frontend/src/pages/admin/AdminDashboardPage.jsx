import React, { useCallback, useEffect, useState } from 'react';
import { Row, Col, Card, Table, Spin, Button, Empty, Grid } from 'antd';
import {
  ArrowRightOutlined,
  BookOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  FileSearchOutlined,
  ReadOutlined,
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
  Legend,
  CartesianGrid,
} from 'recharts';
import api from '../../api/client';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import { getAvatarColor, getInitials } from '../../utils/ui';

const ATTEMPT_STATUS_MAP = {
  in_progress: { label: 'Đang làm bài', cls: 'app-pill--blue' },
  submitted: { label: 'Đã nộp', cls: 'app-pill--green' },
  auto_submitted: { label: 'Hết giờ tự nộp', cls: 'app-pill--amber' },
  violated: { label: 'Đình chỉ vi phạm', cls: 'app-pill--red' },
};

function StatProgressRow({ label, rightText, rightColor, percent, barColor }) {
  return (
    <div className="admin-status-row">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 8,
          marginBottom: 7,
          fontSize: 13.5,
        }}
      >
        <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{label}</span>
        <span style={{ fontWeight: 700, color: rightColor }}>{rightText}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.min(100, Math.max(0, percent))}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={rightText}
        style={{
          width: '100%',
          height: 8,
          borderRadius: 999,
          background: '#eef2f7',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${Math.min(100, Math.max(0, percent))}%`,
            height: '100%',
            borderRadius: 999,
            background: barColor,
            transition: 'width 0.35s ease',
          }}
        />
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const isMobile = Object.keys(screens).length === 0
    ? typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches
    : !screens.md;

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/dashboard/stats');
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải dữ liệu thống kê hệ thống.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchStats();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchStats]);

  if (loading && !data) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  const {
    users,
    stats,
    recent_attempts,
    attempt_trends,
    live_exams,
    status_distribution,
  } = data || {};

  const totalFinishedAttempts =
    (status_distribution?.submitted || 0) +
    (status_distribution?.auto_submitted || 0) +
    (status_distribution?.violated || 0);

  const calcPct = (val) =>
    totalFinishedAttempts > 0 ? Math.round(((val || 0) / totalFinishedAttempts) * 100) : 0;

  const liveExamColumns = [
    {
      title: 'Kỳ thi',
      dataIndex: 'title',
      key: 'title',
      width: 240,
      render: (title, r) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{title}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            <span style={{ fontWeight: 600, color: 'var(--brand-primary)' }}>{r.exam_code}</span> ·{' '}
            {r.subject?.name || 'Môn học'} · {r.teacher?.full_name || 'Giáo viên'}
          </div>
        </div>
      ),
    },
    {
      title: 'Đang làm',
      dataIndex: 'in_progress_count',
      key: 'in_progress_count',
      width: 110,
      render: (cnt) => <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{cnt || 0}</span>,
    },
    {
      title: 'Trạng thái',
      key: 'finished_count',
      width: 155,
      align: 'right',
      render: (_, r) => (
        <span className="app-pill app-pill--green">
          <span className="app-pill-dot" />
          Đang diễn ra ({r.finished_count || 0})
        </span>
      ),
    },
  ];

  const attemptColumns = [
    {
      title: 'Thí sinh',
      dataIndex: ['student', 'full_name'],
      key: 'student',
      width: 190,
      render: (name, record) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            className="user-avatar-chip"
            style={{ background: getAvatarColor(record.student?.student_code || name) }}
          >
            {getInitials(name)}
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{name || '—'}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {record.student?.student_code || '—'}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Đề thi',
      dataIndex: ['exam', 'title'],
      key: 'exam',
      width: 210,
      render: (title, record) => (
        <div>
          <div style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{title || '—'}</div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
            {record.exam?.exam_type === 'fixed' ? 'Đề cố định' : 'Ma trận'}
          </div>
        </div>
      ),
    },
    {
      title: 'Kết quả',
      dataIndex: 'total_score',
      key: 'total_score',
      width: 95,
      render: (score) =>
        score !== null && score !== undefined ? (
          <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{Number(score).toFixed(2)}</span>
        ) : (
          <span style={{ color: 'var(--text-muted)' }}>—</span>
        ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 145,
      render: (status) => {
        const s = ATTEMPT_STATUS_MAP[status] || { label: status, cls: 'app-pill--slate' };
        return <span className={`app-pill ${s.cls}`}>{s.label}</span>;
      },
    },
  ];

  return (
    <div className="admin-page admin-dashboard">
      <PageHeader
        title="Tổng quan hệ thống"
        subtitle="Thống kê ca thi thời gian thực, lưu lượng làm bài và chỉ số vận hành toàn trường."
        extra={
          <>
            <Button icon={<ReloadOutlined />} loading={loading} onClick={fetchStats}>
              Làm mới
            </Button>
            <Button type="primary" icon={<FileSearchOutlined />} onClick={() => navigate('/admin/system')}>
              Kiểm duyệt &amp; Nhật ký
            </Button>
          </>
        }
      />

      {error && (
        <div role="alert" className="soft-banner soft-banner--red" style={{ marginBottom: 18 }}>
          <span>{error}</span>
          <Button size="small" onClick={fetchStats}>
            Thử lại
          </Button>
        </div>
      )}

      {stats?.pending_public_questions > 0 && (
        <div className="soft-banner soft-banner--blue" style={{ marginBottom: 20 }}>
          <div className="soft-banner-content">
            <span className="soft-banner-icon" style={{ color: 'var(--brand-primary)' }}>
              <CheckCircleOutlined />
            </span>
            <div>
              <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                Hiện có {stats.pending_public_questions} câu hỏi do giáo viên đề xuất đang chờ Ban quản trị kiểm duyệt
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Kiểm tra nội dung và phê duyệt lên Ngân hàng câu hỏi chung toàn trường.
              </div>
            </div>
          </div>
          <Button type="primary" onClick={() => navigate('/admin/system')}>
            Duyệt ngay <ArrowRightOutlined />
          </Button>
        </div>
      )}

      <Row className="admin-summary-grid" gutter={[16, 16]}>
        <Col xs={24} sm={12} xl={6}>
          <StatCard
            icon={<TeamOutlined />}
            tone="blue"
            value={(users?.total || 0).toLocaleString('vi-VN')}
            label="Tổng người dùng"
            sub={`GV: ${users?.teacher || 0} · HS: ${users?.student || 0} · Khóa: ${users?.locked || 0}`}
            onClick={() => navigate('/admin/users')}
          />
        </Col>

        <Col xs={24} sm={12} xl={6}>
          <StatCard
            icon={<ReadOutlined />}
            tone="green"
            value={`${stats?.classrooms || 0} / ${stats?.subjects || 0} môn`}
            label="Môn học & Lớp học"
            sub="Lớp đang hoạt động trên hệ thống"
            onClick={() => navigate('/admin/subjects')}
          />
        </Col>

        <Col xs={24} sm={12} xl={6}>
          <StatCard
            icon={<BookOutlined />}
            tone="purple"
            value={(stats?.questions || 0).toLocaleString('vi-VN')}
            label="Ngân hàng câu hỏi"
            sub={`Kho chung: ${(stats?.public_questions || 0).toLocaleString('vi-VN')} · Chờ duyệt: ${stats?.pending_public_questions || 0}`}
            onClick={() => navigate('/teacher/questions')}
          />
        </Col>

        <Col xs={24} sm={12} xl={6}>
          <StatCard
            icon={<CalendarOutlined />}
            tone="amber"
            value={`${stats?.active_exams || 0} / ${stats?.exams || 0} tổng`}
            label="Kỳ thi đã phát hành"
            sub={`Đang thi: ${stats?.in_progress_attempts || 0} lượt · Vi phạm: ${stats?.cheat_logs_count || 0}`}
            onClick={() => navigate('/teacher/exams')}
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 18 }}>
        <Col xs={24} lg={15}>
          <Card
            className="app-card"
            variant="borderless"
            title={<span><span className="admin-section-icon"><CalendarOutlined /></span>Số lượt thi trong 7 ngày gần nhất</span>}
            extra={<span className="admin-period-label">7 ngày gần nhất</span>}
            style={{ height: '100%' }}
          >
            {attempt_trends && attempt_trends.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={attempt_trends} margin={{ top: 10, right: 16, left: -14, bottom: 0 }} barSize={32}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11.5 }} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11.5 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 10,
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 8px 20px rgba(16, 34, 61, 0.08)',
                    }}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                  <Bar dataKey="submitted" name="Nộp bài đúng giờ" fill="#2269eb" stackId="a" />
                  <Bar dataKey="auto_submitted" name="Hết giờ tự nộp" fill="#10b981" stackId="a" />
                  <Bar dataKey="violated" name="Bị đình chỉ" fill="#ef4444" stackId="a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có dữ liệu lượt thi trong tuần" />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={9}>
          <Card
            className="app-card"
            variant="borderless"
            title={<span><span className="admin-section-icon"><CheckCircleOutlined /></span>Tình trạng làm bài</span>}
            style={{ height: '100%' }}
          >
            <div style={{ paddingTop: 4 }}>
              <StatProgressRow
                label="Nộp bài đúng giờ"
                rightText={`${calcPct(status_distribution?.submitted)}%`}
                rightColor="#10b981"
                percent={calcPct(status_distribution?.submitted)}
                barColor="#10b981"
              />
              <StatProgressRow
                label="Hết giờ tự động nộp"
                rightText={`${calcPct(status_distribution?.auto_submitted)}%`}
                rightColor="#2269eb"
                percent={calcPct(status_distribution?.auto_submitted)}
                barColor="#2269eb"
              />
              <StatProgressRow
                label="Bị đình chỉ do gian lận"
                rightText={`${calcPct(status_distribution?.violated)}%`}
                rightColor="#ef4444"
                percent={calcPct(status_distribution?.violated)}
                barColor="#ef4444"
              />
              <div className="admin-live-summary">
                <span className="app-pill app-pill--amber"><span className="app-pill-dot" />Đang trong phòng thi</span>
                <strong>{status_distribution?.in_progress || 0}<small> lượt</small></strong>
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 18 }}>
        <Col xs={24} lg={11}>
          <Card
            className="app-card"
            variant="borderless"
            style={{ height: '100%' }}
            title={
              <span style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <span><span className="admin-section-icon"><CalendarOutlined /></span>Các ca thi đang mở</span>
                {!!live_exams?.length && <span className="app-pill app-pill--red">
                  <span className="app-pill-dot" />
                  LIVE
                </span>}
              </span>
            }
            extra={
              <Button type="link" size="small" onClick={() => navigate('/teacher/exams')}>
                Xem tất cả <ArrowRightOutlined />
              </Button>
            }
            styles={{ body: { padding: 0 } }}
          >
            {isMobile ? (
              live_exams && live_exams.length > 0 ? (
                <div className="mobile-data-list">
                  {live_exams.map((r) => (
                    <div key={r.id} className="mobile-data-item">
                      <div className="mobile-data-item-title">{r.title}</div>
                      <div className="mobile-data-item-meta">
                        <span style={{ fontWeight: 600, color: 'var(--brand-primary)' }}>{r.exam_code}</span> ·{' '}
                        {r.subject?.name || 'Môn học'} · {r.teacher?.full_name || 'Giáo viên'}
                      </div>
                      <div className="mobile-data-item-footer">
                        <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                          Đang làm: <strong style={{ color: 'var(--text-primary)' }}>{r.in_progress_count || 0}</strong>
                        </span>
                        <span className="app-pill app-pill--green">
                          <span className="app-pill-dot" />
                          Đang diễn ra ({r.finished_count || 0})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ padding: 20 }}>
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Hiện không có ca thi nào đang mở" />
                </div>
              )
            ) : (
              <Table
                className="app-table"
                dataSource={live_exams || []}
                columns={liveExamColumns}
                rowKey="id"
                pagination={false}
                scroll={{ x: 520 }}
                locale={{
                  emptyText: (
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Hiện không có ca thi nào đang mở" />
                  ),
                }}
              />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={13}>
          <Card
            className="app-card"
            variant="borderless"
            title={<span><span className="admin-section-icon"><FileSearchOutlined /></span>Lượt thi gần đây</span>}
            style={{ height: '100%' }}
            extra={
              <Button type="link" size="small" onClick={() => navigate('/admin/system')}>
                Xem tất cả <ArrowRightOutlined />
              </Button>
            }
            styles={{ body: { padding: 0 } }}
          >
            {isMobile ? (
              recent_attempts && recent_attempts.length > 0 ? (
                <div className="mobile-data-list">
                  {recent_attempts.map((record) => {
                    const statusMeta = ATTEMPT_STATUS_MAP[record.status] || {
                      label: record.status,
                      cls: 'app-pill--slate',
                    };
                    const scoreText =
                      record.total_score !== null && record.total_score !== undefined
                        ? `${Number(record.total_score).toFixed(2)} đ`
                        : '—';
                    return (
                      <div key={record.id} className="mobile-data-item">
                        <div className="mobile-data-item-top">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                            <span
                              className="user-avatar-chip"
                              style={{ background: getAvatarColor(record.student?.student_code || record.student?.full_name) }}
                            >
                              {getInitials(record.student?.full_name)}
                            </span>
                            <div style={{ minWidth: 0 }}>
                              <div className="mobile-data-item-title">{record.student?.full_name || '—'}</div>
                              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                {record.student?.student_code || '—'}
                              </div>
                            </div>
                          </div>
                          <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                            {scoreText}
                          </span>
                        </div>
                        <div className="mobile-data-item-meta">
                          {record.exam?.title || '—'} ·{' '}
                          {record.exam?.exam_type === 'fixed' ? 'Đề cố định' : 'Ma trận'}
                        </div>
                        <div className="mobile-data-item-footer">
                          <span className={`app-pill ${statusMeta.cls}`}>{statusMeta.label}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{ padding: 20 }}>
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có lượt thi nào gần đây" />
                </div>
              )
            ) : (
              <Table
                className="app-table"
                dataSource={recent_attempts || []}
                columns={attemptColumns}
                rowKey="id"
                pagination={false}
                scroll={{ x: 640 }}
                locale={{
                  emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có lượt thi nào gần đây" />,
                }}
              />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
