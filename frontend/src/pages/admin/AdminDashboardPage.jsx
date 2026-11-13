import React, { useCallback, useEffect, useState } from 'react';
import { Row, Col, Card, Table, Spin, Button } from 'antd';
import { ReloadOutlined, ArrowRightOutlined } from '@ant-design/icons';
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

const ATTEMPT_STATUS_MAP = {
  in_progress: { label: 'Đang làm bài', cls: 'app-pill--blue' },
  submitted: { label: 'Đã nộp bài', cls: 'app-pill--green' },
  auto_submitted: { label: 'Hết giờ tự nộp', cls: 'app-pill--amber' },
  violated: { label: 'Đình chỉ vi phạm', cls: 'app-pill--red' },
};

function StatProgressRow({ label, rightText, rightColor, percent, barColor }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 6,
          fontSize: 13,
        }}
      >
        <span style={{ color: '#334155', fontWeight: 500 }}>{label}</span>
        <span style={{ fontWeight: 700, color: rightColor }}>{rightText}</span>
      </div>
      <div
        style={{
          width: '100%',
          height: 6,
          borderRadius: 999,
          background: '#f1f5f9',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${Math.min(100, Math.max(0, percent))}%`,
            height: '100%',
            borderRadius: 999,
            background: barColor,
            transition: 'width 0.3s ease',
          }}
        />
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchStats = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/dashboard/stats');
      setData(res.data);
    } catch (err) {
      console.error(err);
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

  if (loading) {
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
      title: 'Mã ca thi',
      dataIndex: 'exam_code',
      key: 'exam_code',
      width: 130,
      render: (code) => (
        <span style={{ fontWeight: 600, color: '#0f172a' }}>{code}</span>
      ),
    },
    {
      title: 'Tên kỳ thi',
      dataIndex: 'title',
      key: 'title',
      render: (title, r) => (
        <div>
          <div style={{ fontWeight: 600, color: '#0f172a' }}>{title}</div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
            {r.subject?.name || 'Môn học'} · {r.teacher?.full_name || 'Giảng viên'}
          </div>
        </div>
      ),
    },
    {
      title: 'Đang làm bài',
      dataIndex: 'in_progress_count',
      key: 'in_progress_count',
      width: 160,
      render: (cnt) => (
        <span style={{ fontWeight: 500, color: '#334155' }}>{cnt || 0} thí sinh</span>
      ),
    },
    {
      title: 'Đã hoàn thành',
      dataIndex: 'finished_count',
      key: 'finished_count',
      width: 160,
      render: (cnt) => (
        <span style={{ fontWeight: 600, color: '#2563eb' }}>{cnt || 0} bài nộp</span>
      ),
    },
  ];

  const attemptColumns = [
    {
      title: 'Học sinh / Sinh viên',
      dataIndex: ['student', 'full_name'],
      key: 'student',
      render: (name, record) => (
        <div>
          <div style={{ fontWeight: 600, color: '#0f172a' }}>{name}</div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
            {record.student?.student_code || '—'}
          </div>
        </div>
      ),
    },
    {
      title: 'Đề thi',
      dataIndex: ['exam', 'title'],
      key: 'exam',
      render: (title) => <span style={{ color: '#334155', fontWeight: 500 }}>{title}</span>,
    },
    {
      title: 'Hình thức',
      dataIndex: ['exam', 'exam_type'],
      key: 'exam_type',
      render: (type) => (
        <span className={`app-pill ${type === 'fixed' ? 'app-pill--blue' : 'app-pill--purple'}`}>
          {type === 'fixed' ? 'Cố định' : 'Ma trận'}
        </span>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const s = ATTEMPT_STATUS_MAP[status] || { label: status, cls: 'app-pill--slate' };
        return <span className={`app-pill ${s.cls}`}>{s.label}</span>;
      },
    },
    {
      title: 'Điểm số',
      dataIndex: 'total_score',
      key: 'total_score',
      render: (score) =>
        score !== null && score !== undefined ? (
          <span style={{ fontWeight: 700, color: '#0f172a' }}>{Number(score).toFixed(2)}</span>
        ) : (
          '—'
        ),
    },
    {
      title: 'Vi phạm',
      dataIndex: 'violation_count',
      key: 'violation_count',
      render: (count) => (
        <span
          style={{
            fontWeight: 600,
            color: count > 0 ? '#dc2626' : '#2563eb',
          }}
        >
          {count || 0} lần
        </span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Tổng Quan Quản Trị Hệ Thống"
        subtitle="Thống kê ca thi thời gian thực, lưu lượng làm bài và chỉ số vận hành toàn trường"
        extra={
          <>
            <Button icon={<ReloadOutlined />} onClick={fetchStats}>
              Làm mới
            </Button>
            <Button type="primary" onClick={() => navigate('/admin/system')}>
              Kiểm duyệt &amp; Nhật ký
            </Button>
          </>
        }
      />

      {stats?.pending_public_questions > 0 && (
        <div className="soft-banner soft-banner--blue" style={{ marginBottom: 20 }}>
          <span>
            Hiện có <strong>{stats.pending_public_questions} câu hỏi</strong> do giáo viên đề xuất đang chờ kiểm duyệt lên Ngân hàng câu hỏi chung.
          </span>
          <button
            type="button"
            onClick={() => navigate('/admin/system')}
            style={{
              background: 'none',
              border: 'none',
              color: '#1d4ed8',
              fontWeight: 600,
              fontSize: 13,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              whiteSpace: 'nowrap',
              fontFamily: 'inherit',
            }}
          >
            <span>Duyệt ngay</span>
            <ArrowRightOutlined style={{ fontSize: 12 }} />
          </button>
        </div>
      )}

      {/* KPI Row */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} xl={6}>
          <div className="kpi-card">
            <div className="kpi-label">Tổng người dùng</div>
            <div className="kpi-value" style={{ color: '#2563eb' }}>
              {(users?.total || 0).toLocaleString('vi-VN')}
            </div>
            <div className="kpi-sub">
              GV: {users?.teacher || 0} • SV: {users?.student || 0} • Khóa: {users?.locked || 0}
            </div>
          </div>
        </Col>

        <Col xs={24} sm={12} xl={6}>
          <div className="kpi-card">
            <div className="kpi-label">Môn học &amp; Lớp học</div>
            <div className="kpi-value" style={{ color: '#16a34a' }}>
              {stats?.classrooms || 0} / {stats?.subjects || 0} môn
            </div>
            <div className="kpi-sub">Lớp đang hoạt động trên hệ thống</div>
          </div>
        </Col>

        <Col xs={24} sm={12} xl={6}>
          <div className="kpi-card">
            <div className="kpi-label">Ngân hàng câu hỏi</div>
            <div className="kpi-value" style={{ color: '#ea580c' }}>
              {(stats?.questions || 0).toLocaleString('vi-VN')}
            </div>
            <div className="kpi-sub">
              Kho chung: {(stats?.public_questions || 0).toLocaleString('vi-VN')} • Chờ duyệt: {stats?.pending_public_questions || 0}
            </div>
          </div>
        </Col>

        <Col xs={24} sm={12} xl={6}>
          <div className="kpi-card">
            <div className="kpi-label">Kỳ thi đã phát hành</div>
            <div className="kpi-value" style={{ color: '#7c3aed' }}>
              {stats?.active_exams || 0} / {stats?.exams || 0} tổng
            </div>
            <div className="kpi-sub">
              Đang thi: {stats?.in_progress_attempts || 0} lượt • Vi phạm: {stats?.cheat_logs_count || 0}
            </div>
          </div>
        </Col>
      </Row>

      {/* Chart + Progress Breakdown */}
      <Row gutter={[16, 16]} style={{ marginTop: 18 }}>
        <Col xs={24} lg={15}>
          <Card
            className="app-card"
            variant="borderless"
            title="Số lượt thi trong 7 ngày gần nhất"
            style={{ height: '100%' }}
          >
            {attempt_trends && attempt_trends.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={attempt_trends} margin={{ top: 8, right: 16, left: -14, bottom: 0 }} barSize={32}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748b', fontSize: 11 }}
                  />
                  <YAxis
                    allowDecimals={false}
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
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                  <Bar dataKey="submitted" name="Nộp bài thành công" fill="#16a34a" stackId="a" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="auto_submitted" name="Hết giờ tự nộp" fill="#ea580c" stackId="a" />
                  <Bar dataKey="violated" name="Bị đình chỉ" fill="#dc2626" stackId="a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ textAlign: 'center', padding: 56, color: '#64748b', fontSize: 13 }}>
                Chưa có dữ liệu lượt thi trong tuần
              </div>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={9}>
          <Card
            className="app-card"
            variant="borderless"
            title="Tỉ lệ kết quả bài thi"
            style={{ height: '100%' }}
          >
            <div style={{ paddingTop: 4 }}>
              <StatProgressRow
                label="Nộp bài đúng giờ"
                rightText={`${calcPct(status_distribution?.submitted)}%`}
                rightColor="#16a34a"
                percent={calcPct(status_distribution?.submitted)}
                barColor="#16a34a"
              />
              <StatProgressRow
                label="Hết giờ tự động nộp"
                rightText={`${calcPct(status_distribution?.auto_submitted)}%`}
                rightColor="#d97706"
                percent={calcPct(status_distribution?.auto_submitted)}
                barColor="#d97706"
              />
              <StatProgressRow
                label="Bị đình chỉ do gian lận"
                rightText={`${calcPct(status_distribution?.violated)}%`}
                rightColor="#dc2626"
                percent={calcPct(status_distribution?.violated)}
                barColor="#dc2626"
              />
              <div style={{ marginBottom: 0 }}>
                <StatProgressRow
                  label="Đang trong phòng thi (Live)"
                  rightText={`${status_distribution?.in_progress || 0} lượt`}
                  rightColor="#2563eb"
                  percent={status_distribution?.in_progress > 0 ? 60 : 0}
                  barColor="#2563eb"
                />
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Live Exams Table */}
      <Card
        className="app-card"
        variant="borderless"
        style={{ marginTop: 18 }}
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <span>Các ca thi đang mở hôm nay ·</span>
            <span style={{ color: '#dc2626', fontSize: 13, fontWeight: 700 }}>LIVE</span>
          </span>
        }
        styles={{ body: { padding: 0 } }}
      >
        <Table
          className="app-table"
          dataSource={live_exams || []}
          columns={liveExamColumns}
          rowKey="id"
          pagination={false}
          locale={{ emptyText: 'Hiện không có ca thi nào đang mở' }}
        />
      </Card>

      {/* Recent Attempts Table */}
      <Card
        className="app-card"
        variant="borderless"
        title="Lượt thi gần đây nhất toàn trường"
        style={{ marginTop: 18 }}
        styles={{ body: { padding: 0 } }}
      >
        <Table
          className="app-table"
          dataSource={recent_attempts || []}
          columns={attemptColumns}
          rowKey="id"
          pagination={false}
          locale={{ emptyText: 'Chưa có lượt thi nào gần đây' }}
        />
      </Card>
    </div>
  );
}
