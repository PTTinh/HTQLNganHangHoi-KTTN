import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Tabs,
  Card,
  Row,
  Col,
  Button,
  Input,
  Space,
  Progress,
  Modal,
  Select,
  Popconfirm,
  Empty,
  message,
  Alert,
  Spin,
} from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  DownloadOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  ReloadOutlined,
  SearchOutlined,
  TrophyOutlined,
} from '@ant-design/icons';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LabelList,
} from 'recharts';
import { chartTooltipProps } from '../../theme/chartStyle';
import api from '../../api/client';
import MathContent from '../../components/MathContent';
import RecordTable from '../../components/ui/RecordTable';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { getAvatarColor, getInitials } from '../../utils/ui';

const ATTEMPT_STATUS_META = {
  submitted: { label: 'Đã nộp bài', cls: 'app-pill--green' },
  auto_submitted: { label: 'Hết giờ tự nộp', cls: 'app-pill--amber' },
  violated: { label: 'Đình chỉ vi phạm', cls: 'app-pill--red' },
  in_progress: { label: 'Đang làm bài', cls: 'app-pill--blue' },
};

export default function ExamReportPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const activeTab = ['1', '2', '3', '4'].includes(requestedTab) ? requestedTab : '1';

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [syncingDifficulty, setSyncingDifficulty] = useState(false);
  const [actionAttemptId, setActionAttemptId] = useState(null);

  const [overview, setOverview] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [distribution, setDistribution] = useState([]);
  const [itemAnalysis, setItemAnalysis] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [attemptsError, setAttemptsError] = useState('');
  const [attemptsLoading, setAttemptsLoading] = useState(false);
  const [attemptsPagination, setAttemptsPagination] = useState({ current: 1, pageSize: 20, total: 0 });
  const [attemptSearch, setAttemptSearch] = useState('');
  const debouncedAttemptSearch = useDebouncedValue(attemptSearch, 350);
  const [attemptStatusFilter, setAttemptStatusFilter] = useState('');
  const attemptsRequestRef = useRef(0);
  const [liveMonitor, setLiveMonitor] = useState([]);

  const [selectedAttempt, setSelectedAttempt] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchAttempts = useCallback(
    async (
      page = 1,
      pageSize = attemptsPagination.pageSize,
      searchVal = debouncedAttemptSearch,
      statusVal = attemptStatusFilter,
    ) => {
      const requestId = ++attemptsRequestRef.current;
      setAttemptsError('');
      setAttemptsLoading(true);
      try {
        const res = await api.get(`/teacher/exams/${id}/attempts`, {
          params: {
            page,
            per_page: pageSize,
            search: searchVal || undefined,
            status: statusVal || undefined,
          },
        });
        if (requestId !== attemptsRequestRef.current) return;
        setAttempts(res.data.data || []);
        setAttemptsPagination({
          current: res.data.current_page || page,
          pageSize: res.data.per_page || pageSize,
          total: res.data.total ?? 0,
        });
      } catch (err) {
        if (requestId === attemptsRequestRef.current) {
          setAttemptsError(err.response?.data?.message || 'Không thể tải danh sách lượt thi.');
        }
      } finally {
        if (requestId === attemptsRequestRef.current) setAttemptsLoading(false);
      }
    },
    [id, attemptsPagination.pageSize, debouncedAttemptSearch, attemptStatusFilter],
  );

  const fetchData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [overRes, distRes, itemRes, liveRes] = await Promise.all([
        api.get(`/teacher/exams/${id}/report/overview`),
        api.get(`/teacher/exams/${id}/report/distribution`),
        api.get(`/teacher/exams/${id}/report/items`),
        api.get(`/teacher/exams/${id}/monitor`),
      ]);
      setOverview(overRes.data);
      setDistribution(distRes.data || []);
      setItemAnalysis(itemRes.data || []);
      setLiveMonitor(liveRes.data || []);
      setUpdatedAt(new Date());
    } catch (err) {
      const msg = err.response?.data?.message || 'Không thể tải dữ liệu thống kê kỳ thi.';
      setErrorMsg(msg);
      message.error(msg);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchData();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchData]);

  useEffect(() => {
    const loadAttempts = setTimeout(() => {
      fetchAttempts(1, attemptsPagination.pageSize, debouncedAttemptSearch, attemptStatusFilter);
    }, 0);
    return () => clearTimeout(loadAttempts);
  }, [fetchAttempts, attemptsPagination.pageSize, debouncedAttemptSearch, attemptStatusFilter]);

  const refreshAllReportData = useCallback(() => {
    fetchData();
    fetchAttempts(attemptsPagination.current, attemptsPagination.pageSize);
  }, [fetchData, fetchAttempts, attemptsPagination]);

  const exam = overview?.exam;
  const stats = overview?.overview;

  const handleExportExcel = async () => {
    try {
      const res = await api.get(`/teacher/exams/${id}/export`, {
        responseType: 'blob',
      });
      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Bang_Diem_${exam?.exam_code || id}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      message.success('Đã xuất bảng điểm Excel thành công!');
    } catch {
      message.error('Không thể xuất file Excel.');
    }
  };

  const handleUpdateQuestionDifficulty = async (questionId, difficulty) => {
    try {
      await api.post('/teacher/questions/bulk-update', {
        question_ids: [questionId],
        difficulty,
      });
      message.success('Đã cập nhật mức độ khó mới vào Ngân hàng câu hỏi!');
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể cập nhật độ khó.');
    }
  };

  const handleAddTime = async (attemptId, minutes) => {
    setActionAttemptId(attemptId);
    try {
      const res = await api.post(`/teacher/exams/${id}/attempts/${attemptId}/add-time`, {
        minutes,
      });
      message.success(res.data.message);
      refreshAllReportData();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể cộng thêm giờ.');
    } finally {
      setActionAttemptId(null);
    }
  };

  const handleForceSubmit = async (attemptId, asViolated = false) => {
    setActionAttemptId(attemptId);
    try {
      const res = await api.post(`/teacher/exams/${id}/attempts/${attemptId}/force-submit`, {
        as_violated: asViolated,
      });
      message.success(res.data.message);
      refreshAllReportData();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể thu bài.');
    } finally {
      setActionAttemptId(null);
    }
  };

  const handleResetAttempt = async (attemptId) => {
    setActionAttemptId(attemptId);
    try {
      const res = await api.delete(`/teacher/exams/${id}/attempts/${attemptId}/reset`);
      message.success(res.data.message);
      refreshAllReportData();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể hủy lượt thi.');
    } finally {
      setActionAttemptId(null);
    }
  };

  const handleSyncAllDifficulty = async () => {
    setSyncingDifficulty(true);
    try {
      const res = await api.post(`/teacher/exams/${id}/sync-difficulty`);
      message.success(res.data.message);
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể đồng bộ độ khó.');
    } finally {
      setSyncingDifficulty(false);
    }
  };

  const handleViewAttemptDetail = async (attemptId) => {
    setDetailLoading(true);
    try {
      const res = await api.get(`/teacher/exams/${id}/attempts/${attemptId}`);
      setSelectedAttempt(res.data);
    } catch {
      message.error('Không thể tải chi tiết bài làm.');
    } finally {
      setDetailLoading(false);
    }
  };

  if (loading && !overview) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  const attemptColumns = [
    {
      title: 'Học sinh',
      dataIndex: ['student', 'full_name'],
      key: 'name',
      render: (name, r) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            className="user-avatar-chip"
            style={{ background: getAvatarColor(r.student?.email || name) }}
          >
            {getInitials(name)}
          </span>
          <div>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{name}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {r.student?.student_code || r.student?.email}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Điểm số',
      dataIndex: 'total_score',
      key: 'score',
      width: 110,
      render: (s) =>
        s !== null && s !== undefined ? (
          <strong style={{ fontSize: 15, color: 'var(--brand-primary)' }}>
            {Number(s).toFixed(2)}
          </strong>
        ) : (
          '—'
        ),
    },
    {
      title: 'Số câu đúng',
      key: 'correct',
      width: 120,
      render: (_, r) => `${r.correct_count} / ${r.total_questions}`,
    },
    {
      title: 'Vi phạm quy chế',
      dataIndex: 'violation_count',
      key: 'violations',
      width: 140,
      render: (count) => (
        <span className={`app-pill ${count > 0 ? 'app-pill--red' : 'app-pill--green'}`}>
          {count || 0} lần
        </span>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 145,
      render: (st) => {
        const s = ATTEMPT_STATUS_META[st] || { label: st, cls: 'app-pill--slate' };
        return <span className={`app-pill ${s.cls}`}>{s.label}</span>;
      },
    },
    {
      title: 'Thời gian nộp',
      dataIndex: 'submitted_at',
      key: 'submitted_at',
      width: 175,
      render: (t) => (t ? new Date(t).toLocaleString('vi-VN') : '—'),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 230,
      align: 'right',
      render: (_, r) => (
        <Space size={6}>
          <Button
            size="small"
            className="pill-btn pill-btn--blue"
            icon={<EyeOutlined />}
            onClick={() => handleViewAttemptDetail(r.id)}
          >
            Xem bài làm
          </Button>
          <Popconfirm
            title="Hủy lượt thi này để thí sinh được vào làm lại từ đầu?"
            onConfirm={() => handleResetAttempt(r.id)}
            okText="Cho thi lại"
            cancelText="Hủy"
          >
            <Button
              size="small"
              className="pill-btn pill-btn--red"
              loading={actionAttemptId === r.id}
            >
              Cho thi lại
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const itemColumns = [
    {
      title: 'Nội dung câu hỏi',
      dataIndex: 'content',
      key: 'content',
      width: '32%',
      render: (content) => <MathContent content={content} />,
    },
    {
      title: 'Chỉ số Độ khó (p)',
      dataIndex: 'difficulty_p',
      key: 'p',
      width: 155,
      render: (p) => (
        <div>
          <strong style={{ color: 'var(--text-primary)' }}>p = {p}</strong>
          <Progress
            percent={Math.round(p * 100)}
            size="small"
            strokeColor={p > 0.85 ? 'var(--success)' : p < 0.25 ? 'var(--danger)' : 'var(--brand-primary)'}
          />
        </div>
      ),
    },
    {
      title: 'Độ phân biệt (D)',
      dataIndex: 'discrimination_d',
      key: 'd',
      width: 135,
      render: (d) => (
        <span
          className={`app-pill ${
            d >= 0.3 ? 'app-pill--green' : d >= 0.2 ? 'app-pill--blue' : 'app-pill--amber'
          }`}
        >
          D = {d}
        </span>
      ),
    },
    {
      title: 'Tỉ lệ chọn phương án A, B, C, D',
      key: 'options_dist',
      width: 225,
      render: (_, r) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {(r.options_distribution || []).map((opt) => (
            <div
              key={opt.option_id}
              style={{ fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <span
                className={`app-pill ${opt.is_correct ? 'app-pill--green' : 'app-pill--slate'}`}
                style={{ minWidth: 24, justifyContent: 'center' }}
              >
                {opt.label}
              </span>
              <span style={{ color: 'var(--text-secondary)' }}>
                {opt.percentage}% ({opt.chosen_count} HS)
              </span>
              {opt.is_correct && <CheckCircleOutlined style={{ color: 'var(--success)' }} />}
            </div>
          ))}
        </div>
      ),
    },
    {
      title: 'Khuyến nghị & Điều chỉnh',
      key: 'recs',
      width: 240,
      render: (_, r) => (
        <div>
          <ul style={{ paddingLeft: 16, margin: '0 0 8px 0', fontSize: 12 }}>
            {(r.recommendations || []).map((rec, idx) => (
              <li key={idx} style={{ color: rec.includes('tốt') ? 'var(--success)' : 'var(--danger)' }}>
                {rec}
              </li>
            ))}
          </ul>
          <Space size={6}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Độ khó:</span>
            <Select
              size="small"
              value={r.difficulty_level}
              style={{ width: 135 }}
              onChange={(val) => handleUpdateQuestionDifficulty(r.question_id, val)}
              options={[
                { label: 'Nhận biết', value: 'remember' },
                { label: 'Thông hiểu', value: 'understand' },
                { label: 'Vận dụng', value: 'apply' },
                { label: 'Vận dụng cao', value: 'high_apply' },
              ]}
            />
          </Space>
        </div>
      ),
    },
  ];

  return (
    <div className="teacher-page teacher-exam-report">
      <PageHeader
        title={exam?.title || 'Báo cáo & Giám sát'}
        subtitle={[exam?.exam_code && 'Mã phòng ' + exam.exam_code, exam?.classrooms?.map(item => item.name).join(', '),
          exam?.start_time && new Date(exam.start_time).toLocaleString('vi-VN'), exam?.end_time && new Date(exam.end_time).toLocaleString('vi-VN')].filter(Boolean).join(' · ')}
        backText="Quay lại danh sách kỳ thi"
        onBack={() => navigate('/teacher/exams')}
        extra={
          <Space wrap>
            <Button icon={<ReloadOutlined />} loading={loading || attemptsLoading} onClick={refreshAllReportData}>
              Làm mới
            </Button>
            <Button type="primary" icon={<DownloadOutlined />} onClick={handleExportExcel}>
              Xuất bảng điểm Excel
            </Button>
          </Space>
        }
      />

      {errorMsg && (
        <div role="alert" className="soft-banner soft-banner--red" style={{ marginBottom: 16 }}>
          <div className="soft-banner-content">
            <ExclamationCircleOutlined />
            <span>{errorMsg}</span>
          </div>
          <Button size="small" onClick={fetchData}>
            Thử lại
          </Button>
        </div>
      )}

      <Tabs
        className="app-tabs"
        activeKey={activeTab}
        onChange={key => { const params = new URLSearchParams(searchParams); params.set('tab', key); setSearchParams(params); }}
        items={[
          {
            key: '1',
            label: 'Tổng quan & Phổ điểm',
            children: (
              <div>
                <Row className="kttn-kpis" gutter={[14, 14]}>
                  <Col xs={12} lg={6}><StatCard value={(stats?.completed_count || 0) + '/' + (stats?.total_assigned_students || 0)} label="Đã nộp" sub={liveMonitor.length + ' đang làm'} /></Col>
                  <Col xs={12} lg={6}><StatCard value={Number(stats?.avg_score || 0).toFixed(2)} label="Điểm trung bình" sub={'Trung vị ' + Number(stats?.median_score || 0).toFixed(2)} /></Col>
                  <Col xs={12} lg={6}><StatCard value={Number(stats?.max_score || 0).toFixed(2) + ' / ' + Number(stats?.min_score || 0).toFixed(2)}
                    label="Cao nhất / Thấp nhất" sub={'Thang ' + (exam?.total_score_scale || 10)} /></Col>
                  <Col xs={12} lg={6}><StatCard value={Number(stats?.std_deviation || 0).toFixed(2)} label="Độ lệch chuẩn" /></Col>
                </Row>

                <div className="teacher-distribution-layout kttn-report-grid">
                  <Card className="app-card" title="Phổ điểm" extra={<span>Số học sinh theo khoảng điểm</span>}>
                  {distribution && distribution.length > 0 ? (
                    <div role="img" aria-label="Biểu đồ phân bố số thí sinh theo khoảng điểm" style={{ height: 280, width: '100%', minWidth: 0 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={distribution}
                          margin={{ top: 22, right: 20, left: -14, bottom: 5 }}
                          barSize={42}
                        >
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
                          <XAxis
                            dataKey="range"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: 'var(--text-muted)', fontSize: 11.5 }}
                          />
                          <YAxis
                            allowDecimals={false}
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: 'var(--text-muted)', fontSize: 11.5 }}
                          />
                          <Tooltip
                            {...chartTooltipProps}
                          />
                          <Bar
                            dataKey="count"
                            fill="var(--brand-primary)"
                            name="Số thí sinh"
                            radius={[6, 6, 0, 0]}
                          >
                            <LabelList
                              dataKey="count"
                              position="top"
                              style={{ fill: 'var(--brand-primary)', fontSize: 11, fontWeight: 700 }}
                            />
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div style={{ padding: '48px 0' }}>
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description="Chưa có bài làm hoàn thành để thống kê phổ điểm"
                      />
                    </div>
                  )}
                  {distribution.length > 0 && <details className="score-distribution-data">
                    <summary>Xem số liệu phổ điểm</summary>
                    <table><thead><tr><th>Khoảng điểm</th><th>Số thí sinh</th></tr></thead>
                      <tbody>{distribution.map(row => <tr key={row.range}><th scope="row">{row.range}</th><td>{row.count}</td></tr>)}</tbody>
                    </table>
                  </details>}
                  </Card>
                  <Card className="app-card" title="Theo lớp">
                    {exam?.classrooms?.length ? <ul className="kttn-report-classes">
                      {exam.classrooms.map(classroom => <li key={classroom.id}>{classroom.name}</li>)}
                    </ul> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có lớp được giao" />}
                  </Card>
                </div>
              </div>
            ),
          },
          {
            key: '2',
            label: 'Phân tích chất lượng câu hỏi',
            children: (
              <div>
                <div className="soft-banner soft-banner--blue" style={{ marginBottom: 16 }}>
                  <span>
                    <strong>Phân tích độ khó (p) &amp; độ phân biệt (D):</strong> p là tỉ lệ học sinh
                    làm đúng (0.0 – 1.0). D là chênh lệch giữa nhóm 27% điểm cao và 27% điểm thấp.
                  </span>
                  <Button
                    type="primary"
                    size="small"
                    icon={<ReloadOutlined />}
                    loading={syncingDifficulty}
                    onClick={handleSyncAllDifficulty}
                  >
                    Đồng bộ độ khó (p)
                  </Button>
                </div>

                <Card
                  className="app-card"
                  variant="borderless"
                  title="Bảng phân tích từng câu hỏi"
                  styles={{ body: { padding: 0 } }}
                >
                  <RecordTable
                    className="app-table"
                    dataSource={itemAnalysis}
                    columns={itemColumns}
                    rowKey="question_id"
                    scroll={{ x: 'max-content' }}
                    pagination={{ pageSize: 8 }}
                    locale={{
                      emptyText: (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description="Chưa có dữ liệu phân tích câu hỏi"
                        />
                      ),
                    }}
                  />
                </Card>
              </div>
            ),
          },
          {
            key: '3',
            label: `Bảng điểm chi tiết & Nhật ký vi phạm (${attemptsPagination.total})`,
            children: (
              <Card
                className="app-card"
                variant="borderless"
                title="Bảng điểm chi tiết & Nhật ký vi phạm"
                extra={
                  <Space wrap size={8}>
                    <Input
                      allowClear
                      aria-label="Tìm kiếm thí sinh theo tên, MSSV hoặc email"
                      placeholder="Tìm tên, MSSV, email..."
                      prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
                      value={attemptSearch}
                      onChange={(e) => setAttemptSearch(e.target.value)}
                      style={{ width: 220 }}
                    />
                    <Select
                      aria-label="Lọc theo trạng thái lượt thi"
                      placeholder="Tất cả trạng thái"
                      allowClear
                      value={attemptStatusFilter || undefined}
                      onChange={(val) => setAttemptStatusFilter(val || '')}
                      style={{ width: 170 }}
                      options={[
                        { label: 'Tất cả trạng thái', value: '' },
                        { label: 'Đã nộp bài', value: 'submitted' },
                        { label: 'Hết giờ tự nộp', value: 'auto_submitted' },
                        { label: 'Đình chỉ vi phạm', value: 'violated' },
                        { label: 'Đang làm bài', value: 'in_progress' },
                      ]}
                    />
                  </Space>
                }
                styles={{ body: { padding: 0 } }}
              >
                <RecordTable
                  error={attemptsError}
                  onRetry={() => fetchAttempts(attemptsPagination.current, attemptsPagination.pageSize)}
                  className="app-table"
                  dataSource={attempts}
                  columns={attemptColumns}
                  rowKey="id"
                  loading={attemptsLoading}
                  scroll={{ x: 'max-content' }}
                  pagination={{
                    current: attemptsPagination.current,
                    pageSize: attemptsPagination.pageSize,
                    total: attemptsPagination.total,
                    showSizeChanger: true,
                    pageSizeOptions: ['15', '20', '50', '100'],
                    showTotal: (total, range) => `${range[0]}–${range[1]} / ${total} lượt thi`,
                    onChange: (page, pageSize) => fetchAttempts(page, pageSize),
                  }}
                  locale={{
                    emptyText: (
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description="Chưa có lượt làm bài nào"
                      />
                    ),
                  }}
                />
              </Card>
            ),
          },
          {
            key: '4',
            label: `Giám sát trực tiếp (${liveMonitor.length})`,
            children: (
              <Card
                className="app-card"
                variant="borderless"
                title={`Thí sinh đang làm bài (${liveMonitor.length})`}
                extra={
                  <Space wrap>{updatedAt && <time dateTime={updatedAt.toISOString()}>Cập nhật lúc {updatedAt.toLocaleTimeString('vi-VN')}</time>}
                  <Button icon={<ReloadOutlined />} loading={loading} onClick={fetchData}>
                    Làm mới
                  </Button></Space>
                }
                styles={{ body: { padding: 0 } }}
              >
                <RecordTable
                  className="app-table"
                  dataSource={liveMonitor}
                  rowKey="attempt_id"
                  pagination={false}
                  scroll={{ x: 'max-content' }}
                  locale={{
                    emptyText: (
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description="Hiện không có thí sinh nào đang trong phòng thi"
                      />
                    ),
                  }}
                  columns={[
                    {
                      title: 'Học sinh',
                      dataIndex: 'full_name',
                      render: (name, r) => (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span
                            className="user-avatar-chip"
                            style={{ background: getAvatarColor(r.student_code || name) }}
                          >
                            {getInitials(name)}
                          </span>
                          <div>
                            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                              {name}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {r.student_code}
                            </div>
                          </div>
                        </div>
                      ),
                    },
                    {
                      title: 'Tiến độ làm bài',
                      render: (_, r) => (
                        <div style={{ width: 150 }}>
                          <div style={{ fontSize: 12, marginBottom: 2 }}>
                            {r.answered_count} / {r.total_questions} câu
                          </div>
                          <Progress
                            percent={
                              r.total_questions
                                ? Math.round((r.answered_count / r.total_questions) * 100)
                                : 0
                            }
                            size="small"
                            strokeColor="var(--brand-primary)"
                          />
                        </div>
                      ),
                    },
                    {
                      title: 'Thời gian còn lại',
                      dataIndex: 'remaining_seconds',
                      render: (sec) => (
                        <span className={`app-pill ${sec < 300 ? 'app-pill--red' : 'app-pill--blue'}`}>
                          <ClockCircleOutlined /> {Math.floor(sec / 60)}p {sec % 60}s
                        </span>
                      ),
                    },
                    {
                      title: 'Số lần vi phạm',
                      dataIndex: 'violation_count',
                      render: (c) => (
                        <span className={`app-pill ${c > 0 ? 'app-pill--red' : 'app-pill--green'}`}>
                          {c || 0} lần
                        </span>
                      ),
                    },
                    {
                      title: 'Can thiệp phòng thi',
                      key: 'proctor_actions',
                      align: 'right',
                      render: (_, r) => {
                        const isBusy = actionAttemptId === r.attempt_id;
                        return (
                          <Space wrap size={6}>
                            <Button
                              size="small"
                              className="pill-btn pill-btn--blue"
                              loading={isBusy}
                              onClick={() => handleAddTime(r.attempt_id, 5)}
                            >
                              +5 phút
                            </Button>
                            <Button
                              size="small"
                              className="pill-btn pill-btn--blue"
                              loading={isBusy}
                              onClick={() => handleAddTime(r.attempt_id, 10)}
                            >
                              +10 phút
                            </Button>
                            <Popconfirm
                              title="Thu bài cưỡng chế và chấm điểm ngay cho thí sinh này?"
                              onConfirm={() => handleForceSubmit(r.attempt_id, false)}
                              okText="Thu bài"
                              cancelText="Hủy"
                            >
                              <Button
                                size="small"
                                className="pill-btn pill-btn--amber"
                                disabled={isBusy}
                              >
                                Thu bài
                              </Button>
                            </Popconfirm>
                            <Popconfirm
                              title="Đình chỉ bài thi do vi phạm quy chế?"
                              onConfirm={() => handleForceSubmit(r.attempt_id, true)}
                              okText="Đình chỉ"
                              cancelText="Hủy"
                            >
                              <Button
                                size="small"
                                className="pill-btn pill-btn--red"
                                disabled={isBusy}
                              >
                                Đình chỉ
                              </Button>
                            </Popconfirm>
                          </Space>
                        );
                      },
                    },
                  ]}
                />
              </Card>
            ),
          },
        ]}
      />

      <Modal
        title={
          selectedAttempt
            ? `Bài thi: ${selectedAttempt.student?.full_name}`
            : 'Chi tiết bài thi'
        }
        open={Boolean(selectedAttempt)}
        onCancel={() => setSelectedAttempt(null)}
        width={840}
        footer={[
          <Button key="close" type="primary" onClick={() => setSelectedAttempt(null)}>
            Đóng
          </Button>,
        ]}
        loading={detailLoading}
      >
        {selectedAttempt && (
          <div>
            <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
              <Col xs={12} sm={6}>
                <StatCard
                  icon={<TrophyOutlined />}
                  tone="blue"
                  value={
                    selectedAttempt.total_score !== null
                      ? Number(selectedAttempt.total_score).toFixed(2)
                      : '—'
                  }
                  label="Điểm số"
                />
              </Col>
              <Col xs={12} sm={6}>
                <StatCard
                  icon={<CheckCircleOutlined />}
                  tone="green"
                  value={`${selectedAttempt.correct_count} / ${selectedAttempt.total_questions}`}
                  label="Số câu đúng"
                />
              </Col>
              <Col xs={12} sm={6}>
                <StatCard
                  icon={<ExclamationCircleOutlined />}
                  tone={selectedAttempt.violation_count > 0 ? 'red' : 'green'}
                  value={selectedAttempt.violation_count}
                  label="Vi phạm quy chế"
                />
              </Col>
              <Col xs={12} sm={6}>
                <StatCard
                  icon={<ClockCircleOutlined />}
                  tone="purple"
                  value={
                    (ATTEMPT_STATUS_META[selectedAttempt.status] || {}).label ||
                    selectedAttempt.status
                  }
                  label="Trạng thái"
                />
              </Col>
            </Row>

            {selectedAttempt.cheat_logs && selectedAttempt.cheat_logs.length > 0 && (
              <Alert
                type="warning"
                showIcon
                title={`Lịch sử ghi nhận vi phạm (${selectedAttempt.cheat_logs.length} lần)`}
                description={
                  <ul style={{ margin: 0, paddingLeft: 16 }}>
                    {selectedAttempt.cheat_logs.map((log) => (
                      <li key={log.id}>
                        {new Date(log.detected_at).toLocaleTimeString('vi-VN')}: Hành vi [
                        <strong>{log.violation_type}</strong>] –{' '}
                        {log.details || 'Rời màn hình thi'}
                      </li>
                    ))}
                  </ul>
                }
                style={{ marginBottom: 16 }}
              />
            )}

            <h4 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>
              Chi tiết bài làm từng câu
            </h4>
            {(selectedAttempt.questions || []).map((q, idx) => (
              <Card
                key={q.question_id}
                size="small"
                className="app-card"
                style={{
                  marginBottom: 12,
                  borderColor: q.is_correct ? 'var(--success-border)' : 'var(--danger-border)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 8,
                  }}
                >
                  <strong style={{ color: 'var(--text-primary)' }}>
                    Câu {idx + 1} ({q.score_earned} / {q.max_score} điểm)
                  </strong>
                  <span className={`app-pill ${q.is_correct ? 'app-pill--green' : 'app-pill--red'}`}>
                    {q.is_correct ? 'Đúng' : 'Sai'}
                  </span>
                </div>

                <MathContent content={q.content} />

                <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {q.options.map((opt) => {
                    const isSelected = opt.id === q.selected_option_id;
                    const isAnswer = opt.is_correct;
                    const boxCls = isAnswer
                      ? 'option-mini-box is-correct'
                      : isSelected
                      ? 'option-mini-box is-wrong'
                      : 'option-mini-box';
                    return (
                      <div key={opt.id} className={boxCls}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <strong>{opt.display_label}. </strong>
                          <MathContent content={opt.content} />
                        </div>
                        <Space size={6} style={{ flexShrink: 0 }}>
                          {isSelected && <span className="app-pill app-pill--blue">Thí sinh chọn</span>}
                          {isAnswer && <span className="app-pill app-pill--green">Đáp án đúng</span>}
                        </Space>
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <div className="explanation-box">
                    <strong>Lời giải: </strong>
                    <MathContent content={q.explanation} />
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
