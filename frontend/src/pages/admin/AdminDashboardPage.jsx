import React, { useCallback, useEffect, useState } from 'react';
import { Row, Col, Card, Table, Spin, Button, Empty, Grid } from 'antd';
import {
  ArrowRightOutlined,
  BookOutlined,
  CalendarOutlined,
  FileSearchOutlined,
  ReadOutlined,
  ReloadOutlined,
  RightOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Pie,
  PieChart,
  Cell,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { chartTooltipProps } from '../../theme/chartStyle';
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

function LiveExamStatus({ finished }) {
  return (
    <div className="admin-live-exam-status">
      <span className="app-pill app-pill--green">
        <span className="app-pill-dot" /> Đang diễn ra
      </span>
      <span>Đã kết thúc: {finished ?? 0} lượt</span>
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

  const header = (
    <PageHeader
      title="Tổng quan hệ thống"
      subtitle="Tình hình tài khoản, lớp học và lượt thi toàn trường."
      extra={data && <Button icon={<ReloadOutlined />} loading={loading} onClick={fetchStats}>Tải lại</Button>}
    />
  );

  const loadError = error && (
    <div role="alert" className="soft-banner soft-banner--red" style={{ marginBottom: 18 }}>
      <span>{error}{data && ' Đang hiển thị dữ liệu của lần tải thành công gần nhất.'}</span>
      <Button size="small" onClick={fetchStats}>Thử lại</Button>
    </div>
  );

  if (!data) {
    return (
      <div className="admin-page admin-dashboard">
        {header}
        {loading ? <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div> : loadError}
      </div>
    );
  }

  const {
    users,
    stats,
    recent_attempts,
    attempt_trends,
    live_exams,
  } = data;
  const hasLiveExams = Boolean(live_exams?.length);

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
      render: (_, r) => <LiveExamStatus finished={r.finished_count} />,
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
      {header}
      {loadError}

      <Row className="admin-summary-grid kttn-kpis" gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <StatCard
            icon={<TeamOutlined />}
            tone="blue"
            value={(users?.total || 0).toLocaleString('vi-VN')}
            label="Tài khoản"
            sub={`GV: ${users?.teacher || 0} · HS: ${users?.student || 0} · Khóa: ${users?.locked || 0}`}
            onClick={() => navigate('/admin/users')}
          />
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <StatCard
            icon={<ReadOutlined />}
            tone="green"
            value={stats?.classrooms || 0}
            label="Lớp học đang mở"
            sub="Lớp đang hoạt động trên hệ thống"
            onClick={() => navigate('/admin/system?tab=classrooms')}
          />
        </Col>

        <Col xs={24} sm={12} lg={6}>
          <StatCard
            icon={<BookOutlined />}
            tone="purple"
            value={stats?.pending_public_questions || 0}
            label="Câu hỏi chờ duyệt"
            sub={`Kho chung: ${(stats?.public_questions || 0).toLocaleString('vi-VN')} · Chờ duyệt: ${stats?.pending_public_questions || 0}`}
            onClick={() => navigate('/admin/system?tab=questions')}
          />
        </Col>

        <Col xs={24} sm={12} lg={6}>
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

      <nav className="app-card admin-shortcuts" aria-labelledby="admin-shortcuts-title">
        <h2 id="admin-shortcuts-title">Lối tắt quản lý</h2>
        <div className="admin-shortcut-grid">
          {[
            ['Quản lý người dùng', '/admin/users', TeamOutlined],
            ['Kiểm duyệt kho chung', '/admin/system?tab=questions', SafetyCertificateOutlined],
            ['Danh mục môn học', '/admin/subjects', ReadOutlined],
            ['Danh sách kỳ thi', '/teacher/exams', FileSearchOutlined],
          ].map(([label, path, Icon]) => (
            <Link className="admin-shortcut" key={path} to={path}>
              <span className="admin-shortcut-icon"><Icon aria-hidden="true" /></span>
              <span>{label}</span>
              <RightOutlined className="admin-shortcut-chevron" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </nav>

      <Row gutter={[16, 16]} style={{ marginTop: 18 }}>
        <Col xs={24} lg={15}>
          <Card
            className="app-card"
            variant="borderless"
            title="Lượt thi theo ngày"
            extra={<span className="admin-period-label">7 ngày gần nhất</span>}
            style={{ height: '100%' }}
          >
            {attempt_trends && attempt_trends.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={attempt_trends} margin={{ top: 10, right: 16, left: -14, bottom: 0 }} barSize={32}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
                  <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 11.5 }} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'var(--text-muted)', fontSize: 11.5 }} />
                  <Tooltip
                    {...chartTooltipProps}
                  />
                  <Bar dataKey={row => (row.submitted || 0) + (row.auto_submitted || 0) + (row.violated || 0)}
                    name="Lượt đã kết thúc" fill="var(--brand-primary)" radius={[6, 6, 0, 0]} />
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
            title="Phân bố tài khoản"
            style={{ height: '100%' }}
          >
            {users?.total > 0 ? <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={[{ name: 'Học sinh', count: users.student }, { name: 'Giáo viên', count: users.teacher }, { name: 'Quản trị viên', count: users.admin }]}
                  dataKey="count" innerRadius="65%" outerRadius="95%">
                  <Cell fill="var(--brand-primary)" /><Cell fill="var(--success)" /><Cell fill="var(--text-primary)" />
                </Pie>
                <Tooltip {...chartTooltipProps} />
              </PieChart>
            </ResponsiveContainer> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có tài khoản" />}
            <dl className="kttn-dashboard-counts">
              {[['Học sinh', users?.student], ['Giáo viên', users?.teacher], ['Quản trị viên', users?.admin], ['Đang khóa', users?.locked]]
                .map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{(value ?? 0).toLocaleString('vi-VN')}</dd></div>)}
            </dl>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 18 }}>
        <Col xs={24} lg={11}>
          <Card
            className="app-card"
            variant="borderless"
            title={<span><span className="admin-section-icon"><CalendarOutlined /></span>Các ca thi đang mở</span>}
            extra={
              <Button type="link" size="small" onClick={() => navigate('/teacher/exams')}>
                Xem tất cả <ArrowRightOutlined />
              </Button>
            }
            styles={{ body: { padding: 0 } }}
          >
            {!hasLiveExams ? (
              <p className="admin-live-exams-notice">Hiện không có kỳ thi nào trong khung giờ mở.</p>
            ) : isMobile ? (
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
                        Đang làm: <strong style={{ color: 'var(--text-primary)' }}>{r.in_progress_count ?? 0}</strong>
                      </span>
                      <LiveExamStatus finished={r.finished_count} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <Table
                className="app-table"
                dataSource={live_exams}
                columns={liveExamColumns}
                rowKey="id"
                pagination={false}
                scroll={{ x: 520 }}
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
