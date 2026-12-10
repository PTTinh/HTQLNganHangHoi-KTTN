import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Tabs,
  Card,
  Row,
  Col,
  Button,
  Input,
  InputNumber,
  Space,
  Progress,
  Modal,
  Select,
  Popconfirm,
  Empty,
  message,
  Spin,
} from 'antd';
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  CheckCircleOutlined,
  DownloadOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  ReloadOutlined,
  SearchOutlined,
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
import { decisionLabel as proctorEventLabel } from '../../utils/examActivity';
import MathContent from '../../components/MathContent';
import ExamMonitor from '../../components/ExamMonitor';
import ExamAttemptDetail from '../../components/ExamAttemptDetail';
import RecordTable from '../../components/ui/RecordTable';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { getAvatarColor, getInitials } from '../../utils/ui';
import '../../styles/exam-report-views.css';

const ATTEMPT_STATUS_META = {
  submitted: { label: 'Đã nộp bài', cls: 'app-pill--green' },
  auto_submitted: { label: 'Hết giờ tự nộp', cls: 'app-pill--amber' },
  violated: { label: 'Đình chỉ vi phạm', cls: 'app-pill--red' },
  in_progress: { label: 'Đang làm bài', cls: 'app-pill--blue' },
  cancelled: { label: 'Đã hủy', cls: 'app-pill--slate' },
};

const attemptEndTime = (attempt) => attempt.cancelled_at || attempt.submitted_at;
const scoreFormat = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function ExamReportPage() {
  const { id } = useParams();
  return <ExamReport key={id} id={id} />;
}

function ExamReport({ id }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const activeTab = ['1', '2', '3', '4'].includes(requestedTab) ? requestedTab : '1';

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [syncingDifficulty, setSyncingDifficulty] = useState(false);
  const [actionAttemptId, setActionAttemptId] = useState(null);

  const [overview, setOverview] = useState(null);
  const [distribution, setDistribution] = useState(null);
  const [itemAnalysis, setItemAnalysis] = useState(null);
  const reportRequestRef = useRef(0);
  const [attempts, setAttempts] = useState([]);
  const [attemptsError, setAttemptsError] = useState('');
  const [attemptsLoading, setAttemptsLoading] = useState(true);
  const [attemptsPagination, setAttemptsPagination] = useState({ current: 1, pageSize: 20, total: 0 });
  const [unfilteredAttemptsTotal, setUnfilteredAttemptsTotal] = useState(null);
  const [attemptSearch, setAttemptSearch] = useState('');
  const debouncedAttemptSearch = useDebouncedValue(attemptSearch, 350);
  const [attemptStatusFilter, setAttemptStatusFilter] = useState('');
  const [attemptSort, setAttemptSort] = useState('ended_at_desc');
  const attemptsRequestRef = useRef(0);
  const [liveMonitor, setLiveMonitor] = useState([]);
  const [monitorEvents, setMonitorEvents] = useState([]);
  const [monitorError, setMonitorError] = useState('');
  const [monitorUpdatedAt, setMonitorUpdatedAt] = useState(null);
  const [monitorCounts, setMonitorCounts] = useState({ students: 0, attempts: 0 });
  const monitorInFlightRef = useRef(false);
  const [decision, setDecision] = useState(null);
  const [decisionReason, setDecisionReason] = useState('');

  const [selectedAttempt, setSelectedAttempt] = useState(null);
  const detailRequestRef = useRef(0);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchAttempts = useCallback(
    async (
      page = 1,
      pageSize = attemptsPagination.pageSize,
      searchVal = debouncedAttemptSearch,
      statusVal = attemptStatusFilter,
    ) => {
      const requestId = ++attemptsRequestRef.current;
      const search = searchVal.trim();
      setAttemptsError('');
      setAttemptsLoading(true);
      try {
        const res = await api.get(`/teacher/exams/${id}/attempts`, {
          params: {
            page,
            per_page: pageSize,
            search: search || undefined,
            status: statusVal || undefined,
            sort: attemptSort,
          },
        });
        if (requestId !== attemptsRequestRef.current) return;
        setAttempts(res.data.data || []);
        if (!search && !statusVal) setUnfilteredAttemptsTotal(res.data.total ?? null);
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
    [id, attemptsPagination.pageSize, debouncedAttemptSearch, attemptStatusFilter, attemptSort],
  );

  const fetchMonitor = useCallback(async (signal) => {
    if (monitorInFlightRef.current) return;
    monitorInFlightRef.current = true;
    try {
      const { data } = await api.get(`/teacher/exams/${id}/monitor`, { params: { version: 2 }, signal, timeout: 4000 });
      if (signal?.aborted) return;
      setLiveMonitor(data.attempts || []);
      setMonitorEvents(data.events || []);
      setMonitorCounts({ students: data.completed_students_count, attempts: data.completed_attempts_count });
      setMonitorUpdatedAt(new Date(data.server_time));
      setMonitorError('');
    } catch (error) {
      if (!signal?.aborted) setMonitorError(error.response?.data?.message || 'Mất kết nối với máy chủ. Đang giữ dữ liệu lần cập nhật cuối.');
    } finally {
      monitorInFlightRef.current = false;
    }
  }, [id]);

  useEffect(() => {
    if (activeTab !== '4') return;
    let controller = new AbortController();
    const poll = () => { if (!document.hidden) void fetchMonitor(controller.signal); };
    const visibility = () => {
      if (document.hidden) controller.abort();
      else { controller = new AbortController(); poll(); }
    };
    const initial = setTimeout(poll, 0);
    const timer = setInterval(poll, 3000);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('online', poll);
    return () => {
      controller.abort();
      clearTimeout(initial);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('online', poll);
    };
  }, [activeTab, fetchMonitor]);

  const fetchData = useCallback(async () => {
    const requestId = ++reportRequestRef.current;
    setLoading(true);
    setErrorMsg('');
    const requests = [api.get(`/teacher/exams/${id}/report/overview`)];
    if (activeTab === '1') requests.push(api.get(`/teacher/exams/${id}/report/distribution`));
    if (activeTab === '2') requests.push(api.get(`/teacher/exams/${id}/report/items`));
    const results = await Promise.allSettled(requests);
    if (requestId !== reportRequestRef.current) return;

    const [overviewResult, tabResult] = results;
    if (overviewResult.status === 'fulfilled') setOverview(overviewResult.value.data);
    if (tabResult?.status === 'fulfilled') {
      if (activeTab === '1') setDistribution(tabResult.value.data || []);
      if (activeTab === '2') setItemAnalysis(tabResult.value.data || []);
    }
    const failure = results.find((result) => result.status === 'rejected');
    if (failure) {
      const msg = failure.reason?.response?.data?.message || 'Không thể tải dữ liệu thống kê kỳ thi.';
      setErrorMsg(msg);
      message.error(msg);
    }
    setLoading(false);
  }, [id, activeTab]);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchData();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchData]);

  useEffect(() => {
    if (activeTab !== '3') return;
    const loadAttempts = setTimeout(() => {
      fetchAttempts(1, attemptsPagination.pageSize, debouncedAttemptSearch, attemptStatusFilter);
    }, 0);
    return () => clearTimeout(loadAttempts);
  }, [fetchAttempts, attemptsPagination.pageSize, debouncedAttemptSearch, attemptStatusFilter, activeTab]);

  const refreshAllReportData = useCallback(() => {
    fetchData();
    if (activeTab === '3') fetchAttempts(attemptsPagination.current, attemptsPagination.pageSize);
    if (activeTab === '4') void fetchMonitor();
  }, [fetchData, fetchAttempts, attemptsPagination, activeTab, fetchMonitor]);

  const exam = overview?.exam;
  const stats = overview?.overview;
  const inProgressCount = monitorUpdatedAt ? liveMonitor.length : stats?.in_progress_count;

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

  const openDecision = (row, action) => {
    setDecisionReason('');
    setDecision({ attemptId: row.attempt_id ?? row.id, name: row.full_name ?? row.student?.full_name,
      action, requestId: crypto.randomUUID(), minutes: 5 });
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
    const requestId = ++detailRequestRef.current;
    setSelectedAttempt(null);
    setDetailLoading(true);
    try {
      const res = await api.get(`/teacher/exams/${id}/attempts/${attemptId}`);
      if (requestId === detailRequestRef.current) setSelectedAttempt(res.data);
    } catch {
      if (requestId === detailRequestRef.current) message.error('Không thể tải chi tiết bài làm.');
    } finally {
      if (requestId === detailRequestRef.current) setDetailLoading(false);
    }
  };

  const closeAttemptDetail = () => {
    detailRequestRef.current++;
    setSelectedAttempt(null);
    setDetailLoading(false);
  };

  if (loading && !overview) {
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  const isLatestFirst = attemptSort === 'ended_at_desc';
  const toggleAttemptSort = () => setAttemptSort(isLatestFirst ? 'ended_at_asc' : 'ended_at_desc');
  const sortIcon = isLatestFirst ? <ArrowDownOutlined aria-hidden="true" /> : <ArrowUpOutlined aria-hidden="true" />;
  const dates = new Set(attempts.map(attemptEndTime).filter(Boolean).map((time) => new Date(time).toLocaleDateString('vi-VN')));
  const sharedDate = dates.size === 1 ? [...dates][0] : null;

  const attemptColumns = [
    {
      title: 'Học sinh',
      dataIndex: ['student', 'full_name'],
      key: 'name',
      width: '22%',
      render: (name, attempt) => (
        <div className="exam-report-student">
          <span className="user-avatar-chip" aria-hidden="true" style={{ background: getAvatarColor(attempt.student?.email || name) }}>
            {getInitials(name)}
          </span>
          <div>
            <strong>{name}</strong>
            <span className="exam-report-muted">{attempt.student?.student_code || attempt.student?.email}</span>
          </div>
        </div>
      ),
    },
    {
      title: 'Điểm',
      dataIndex: 'total_score',
      key: 'score',
      width: '8%',
      align: 'center',
      render: (score, attempt) => (
        !attempt.cancelled_at && score != null ? <strong className="exam-gradebook-score">{scoreFormat.format(score)}</strong> : '—'
      ),
    },
    {
      title: 'Câu đúng',
      key: 'correct',
      width: '9%',
      align: 'center',
      render: (_, attempt) => attempt.cancelled_at || attempt.correct_count == null ? '—' : attempt.correct_count + ' / ' + attempt.total_questions,
    },
    {
      title: 'Vi phạm',
      dataIndex: 'violation_count',
      key: 'violations',
      width: '9%',
      align: 'center',
      render: (count) => (
        <span className={'app-pill ' + (count > 0 ? 'app-pill--amber' : 'app-pill--slate')}>{count || 0} lần</span>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: '14%',
      render: (status, attempt) => {
        const meta = ATTEMPT_STATUS_META[attempt.cancelled_at ? 'cancelled' : status] || { label: status, cls: 'app-pill--slate' };
        const label = !attempt.cancelled_at && attempt.intervention ? proctorEventLabel(attempt.intervention.action) : meta.label;
        return <span className={'app-pill app-pill--wrap ' + meta.cls}>{label}</span>;
      },
    },
    {
      title: (
        <button type="button" className="exam-gradebook-sort" onClick={toggleAttemptSort}
          aria-label={'Nộp / hủy · ' + (isLatestFirst ? 'Sắp xếp cũ nhất trước' : 'Sắp xếp mới nhất trước')}>
          Nộp / hủy {sortIcon}
        </button>
      ),
      key: 'ended_at',
      width: '13%',
      onHeaderCell: () => ({ 'aria-sort': isLatestFirst ? 'descending' : 'ascending' }),
      render: (_, attempt) => {
        const value = attemptEndTime(attempt);
        if (!value) return '—';
        const date = new Date(value);
        const day = date.toLocaleDateString('vi-VN');
        return (
          <time dateTime={value} title={date.toLocaleString('vi-VN')}>
            {date.toLocaleTimeString('vi-VN')}
            {!sharedDate && <span className="exam-report-muted">{day}</span>}
          </time>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      align: 'right',
      render: (_, attempt) => (
        <div className="exam-gradebook-actions">
          <Button size="small" className="pill-btn pill-btn--blue" icon={<EyeOutlined aria-hidden="true" />}
            onClick={() => handleViewAttemptDetail(attempt.id)}>
            Xem bài làm
          </Button>
          {!attempt.cancelled_at && <Popconfirm
            title="Hủy lượt này để thí sinh có thể làm lại?"
            description="Bài làm và nhật ký được giữ trong lịch sử. Lượt đã hủy không tính điểm."
            onConfirm={() => handleResetAttempt(attempt.id)}
            okText="Cho thi lại"
            cancelText="Hủy"
          >
            <Button size="small" className="pill-btn pill-btn--red" loading={actionAttemptId === attempt.id}>
              Cho thi lại
            </Button>
          </Popconfirm>}
        </div>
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
        title={activeTab === '3' ? 'Báo cáo kỳ thi' : exam?.title || 'Báo cáo & Giám sát'}
        subtitle={[activeTab === '3' && exam?.title, exam?.exam_code && 'Mã phòng ' + exam.exam_code, exam?.classrooms?.map(item => item.name).join(', '),
          exam?.start_time && new Date(exam.start_time).toLocaleString('vi-VN'), exam?.end_time && new Date(exam.end_time).toLocaleString('vi-VN')].filter(Boolean).join(' · ')}
        backText="Quay lại danh sách kỳ thi"
        onBack={() => navigate('/teacher/exams')}
        extra={
          <Space wrap>
            <Button icon={<ReloadOutlined />} loading={loading || (activeTab === '3' && attemptsLoading)} onClick={refreshAllReportData}>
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
                {stats && <Row className="kttn-kpis" gutter={[14, 14]}>
                  <Col xs={12} lg={6}><StatCard value={(stats?.completed_students_count || 0) + '/' + (stats?.total_assigned_students || 0)} label="Đã nộp" sub={(stats?.completed_count || 0) + ' lượt thi, ' + (stats?.in_progress_count || 0) + ' đang làm'} /></Col>
                  <Col xs={12} lg={6}><StatCard value={Number(stats?.avg_score || 0).toFixed(2)} label="Điểm trung bình" sub={'Trung vị ' + Number(stats?.median_score || 0).toFixed(2)} /></Col>
                  <Col xs={12} lg={6}><StatCard value={Number(stats?.max_score || 0).toFixed(2) + ' / ' + Number(stats?.min_score || 0).toFixed(2)}
                    label="Cao nhất / Thấp nhất" sub={'Thang ' + (exam?.total_score_scale || 10)} /></Col>
                  <Col xs={12} lg={6}><StatCard value={Number(stats?.std_deviation || 0).toFixed(2)} label="Độ lệch chuẩn" /></Col>
                </Row>}

                {distribution && <div className="teacher-distribution-layout kttn-report-grid">
                  <Card className="app-card" title="Phổ điểm" extra={<span>Số học sinh theo khoảng điểm</span>}>
                  {distribution.length > 0 ? (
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
                </div>}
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

                {itemAnalysis && <Card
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
                </Card>}
              </div>
            ),
          },
          {
            key: '3',
            label: 'Bảng điểm & Nhật ký vi phạm' + (unfilteredAttemptsTotal == null ? '' : ' (' + unfilteredAttemptsTotal + ')'),
            children: (
              <Card className="app-card exam-report-panel exam-gradebook" role="region" aria-labelledby="exam-gradebook-heading">
                <header className="exam-report-toolbar">
                  <div>
                    <h2 id="exam-gradebook-heading">Chi tiết lượt thi</h2>
                    {sharedDate && <span className="exam-report-muted">{sharedDate}</span>}
                  </div>
                  <div className="exam-report-toolbar-controls exam-gradebook-filters">
                    <Input
                      allowClear
                      aria-label="Tìm kiếm thí sinh theo tên, MSSV hoặc email"
                      placeholder="Tìm tên, MSSV, email..."
                      prefix={<SearchOutlined aria-hidden="true" />}
                      value={attemptSearch}
                      onChange={(event) => setAttemptSearch(event.target.value)}
                    />
                    <Select
                      aria-label="Lọc theo trạng thái lượt thi"
                      virtual={false}
                      value={attemptStatusFilter}
                      onChange={setAttemptStatusFilter}
                      options={[
                        { label: 'Tất cả trạng thái', value: '' },
                        { label: 'Đã nộp bài', value: 'submitted' },
                        { label: 'Hết giờ tự nộp', value: 'auto_submitted' },
                        { label: 'Đã hủy', value: 'cancelled' },
                        { label: 'Đình chỉ vi phạm', value: 'violated' },
                        { label: 'Đang làm bài', value: 'in_progress' },
                      ]}
                    />
                    <Button className="exam-gradebook-mobile-sort" onClick={toggleAttemptSort} icon={sortIcon}>
                      {isLatestFirst ? 'Mới nhất trước' : 'Cũ nhất trước'}
                    </Button>
                  </div>
                </header>
                <RecordTable
                  error={attemptsError}
                  onRetry={() => fetchAttempts(attemptsPagination.current, attemptsPagination.pageSize)}
                  className="app-table exam-report-table"
                  dataSource={attempts}
                  columns={attemptColumns}
                  rowKey="id"
                  loading={attemptsLoading}
                  tableLayout="fixed"
                  mobileRender={(_, cell) => (
                    <div className="exam-gradebook-record">
                      <div className="exam-report-mobile-header">{cell('name')}{cell('status')}</div>
                      <dl className="exam-gradebook-record-facts">
                        <div><dt>Điểm</dt><dd>{cell('score')}</dd></div>
                        <div><dt>Câu đúng</dt><dd>{cell('correct')}</dd></div>
                        <div><dt>Vi phạm</dt><dd>{cell('violations')}</dd></div>
                        <div><dt>Nộp / hủy</dt><dd>{cell('ended_at')}</dd></div>
                      </dl>
                      {cell('actions')}
                    </div>
                  )}
                  pagination={{
                    current: attemptsPagination.current,
                    pageSize: attemptsPagination.pageSize,
                    total: attemptsPagination.total,
                    showSizeChanger: true,
                    pageSizeOptions: ['15', '20', '50', '100'],
                    showTotal: (total, range) => range[0] + '–' + range[1] + ' / ' + total + ' lượt thi',
                    onChange: (page, pageSize) => fetchAttempts(page, pageSize),
                  }}
                  locale={{
                    emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description={debouncedAttemptSearch || attemptStatusFilter ? 'Không tìm thấy lượt thi phù hợp' : 'Chưa có lượt làm bài nào'} />,
                  }}
                />
              </Card>
            ),
          },
          {
            key: '4',
            label: 'Giám sát trực tiếp' + (inProgressCount == null ? '' : ' (' + inProgressCount + ')'),
            children: (
              <ExamMonitor
                attempts={liveMonitor}
                events={monitorEvents}
                counts={monitorCounts}
                updatedAt={monitorUpdatedAt}
                error={monitorError}
                onRefresh={() => void fetchMonitor()}
                onViewAttempt={handleViewAttemptDetail}
                onDecision={openDecision}
              />
            ),
          },
        ]}
      />

      <Modal title={proctorEventLabel(decision?.action)} open={Boolean(decision)} onCancel={() => { if (actionAttemptId === null) setDecision(null); }} okText="Xác nhận"
        confirmLoading={actionAttemptId !== null} okButtonProps={{ disabled: decision?.action === 'time_added' ? !Number.isInteger(decision.minutes) || decision.minutes < 1 || decision.minutes > 60 : !decisionReason.trim() }} onOk={async () => {
          setActionAttemptId(decision.attemptId);
          try {
            const base = `/teacher/exams/${id}/attempts/${decision.attemptId}`;
            if (decision.action === 'time_added') await api.post(base + '/add-time', { minutes: decision.minutes, request_id: decision.requestId });
            else await api.post(base + '/proctor-decision', { action: decision.action, reason: decisionReason.trim(), request_id: decision.requestId });
            message.success('Đã ghi nhận quyết định.');
            setDecision(null);
            refreshAllReportData();
          } catch (error) { message.error(error.response?.data?.message || 'Không thể thực hiện quyết định.'); }
          finally { setActionAttemptId(null); }
        }}>
        <p><strong>{decision?.name}</strong> · Lượt thi #{decision?.attemptId}</p>
        {['collected', 'suspended'].includes(decision?.action) && <p>Lượt thi sẽ kết thúc ngay. Điểm được tính từ các đáp án máy chủ đã lưu.</p>}
        {decision?.action === 'time_added' ? <><label htmlFor="extra-minutes">Số phút cộng thêm (1–60)</label>{' '}
          <InputNumber id="extra-minutes" min={1} max={60} precision={0} value={decision.minutes}
            onChange={(minutes) => setDecision({ ...decision, minutes })} /></> : <>
        <label htmlFor="proctor-reason">{decision?.action === 'reminder' ? 'Lời nhắc riêng cho sinh viên' : 'Lý do hiển thị cho sinh viên'}</label>
        <Input.TextArea id="proctor-reason" value={decisionReason} maxLength={2000} onChange={(event) => setDecisionReason(event.target.value)} /></>}
      </Modal>

      <ExamAttemptDetail
        attempt={selectedAttempt}
        loading={detailLoading}
        statusLabel={selectedAttempt?.status !== 'cancelled' && selectedAttempt?.intervention
          ? proctorEventLabel(selectedAttempt.intervention.action)
          : ATTEMPT_STATUS_META[selectedAttempt?.status]?.label || selectedAttempt?.status}
        onClose={closeAttemptDetail}
      />
    </div>
  );
}
