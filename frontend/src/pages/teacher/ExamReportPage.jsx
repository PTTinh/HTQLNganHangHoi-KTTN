import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Tabs,
  Card,
  Row,
  Col,
  Table,
  Button,
  Space,
  Progress,
  Modal,
  Select,
  Popconfirm,
  message,
  Alert,
  Spin,
} from 'antd';
import {
  ReloadOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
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
import api from '../../api/client';
import MathContent from '../../components/MathContent';
import PageHeader from '../../components/PageHeader';

const ATTEMPT_STATUS_META = {
  submitted: { label: 'Đã nộp bài', cls: 'app-pill--green' },
  auto_submitted: { label: 'Hết giờ tự nộp', cls: 'app-pill--amber' },
  violated: { label: 'Đình chỉ vi phạm', cls: 'app-pill--red' },
  in_progress: { label: 'Đang làm bài', cls: 'app-pill--blue' },
};

export default function ExamReportPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [distribution, setDistribution] = useState([]);
  const [itemAnalysis, setItemAnalysis] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [liveMonitor, setLiveMonitor] = useState([]);

  const [selectedAttempt, setSelectedAttempt] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [overRes, distRes, itemRes, attRes, liveRes] = await Promise.all([
        api.get(`/teacher/exams/${id}/report/overview`),
        api.get(`/teacher/exams/${id}/report/distribution`),
        api.get(`/teacher/exams/${id}/report/items`),
        api.get(`/teacher/exams/${id}/attempts`),
        api.get(`/teacher/exams/${id}/monitor`),
      ]);
      setOverview(overRes.data);
      setDistribution(distRes.data);
      setItemAnalysis(itemRes.data);
      setAttempts(attRes.data.data || []);
      setLiveMonitor(liveRes.data);
    } catch {
      message.error('Không thể tải dữ liệu thống kê kỳ thi.');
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
    try {
      const res = await api.post(`/teacher/exams/${id}/attempts/${attemptId}/add-time`, {
        minutes,
      });
      message.success(res.data.message);
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể cộng thêm giờ.');
    }
  };

  const handleForceSubmit = async (attemptId, asViolated = false) => {
    try {
      const res = await api.post(`/teacher/exams/${id}/attempts/${attemptId}/force-submit`, {
        as_violated: asViolated,
      });
      message.success(res.data.message);
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể thu bài.');
    }
  };

  const handleResetAttempt = async (attemptId) => {
    try {
      const res = await api.delete(`/teacher/exams/${id}/attempts/${attemptId}/reset`);
      message.success(res.data.message);
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể hủy lượt thi.');
    }
  };

  const handleSyncAllDifficulty = async () => {
    try {
      const res = await api.post(`/teacher/exams/${id}/sync-difficulty`);
      message.success(res.data.message);
      fetchData();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể đồng bộ độ khó.');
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

  if (loading) {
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
        <div>
          <div style={{ fontWeight: 600, color: '#0f172a' }}>{name}</div>
          <div style={{ fontSize: 12, color: '#64748b' }}>
            {r.student?.student_code || r.student?.email}
          </div>
        </div>
      ),
    },
    {
      title: 'Điểm số',
      dataIndex: 'total_score',
      key: 'score',
      render: (s) =>
        s !== null && s !== undefined ? (
          <strong style={{ fontSize: 15, color: '#2563eb' }}>{Number(s).toFixed(2)}</strong>
        ) : (
          '—'
        ),
    },
    {
      title: 'Số câu đúng',
      key: 'correct',
      render: (_, r) => `${r.correct_count} / ${r.total_questions}`,
    },
    {
      title: 'Vi phạm quy chế',
      dataIndex: 'violation_count',
      key: 'violations',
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
      render: (st) => {
        const s = ATTEMPT_STATUS_META[st] || { label: st, cls: 'app-pill--slate' };
        return <span className={`app-pill ${s.cls}`}>{s.label}</span>;
      },
    },
    {
      title: 'Thời gian nộp',
      dataIndex: 'submitted_at',
      key: 'submitted_at',
      render: (t) => (t ? new Date(t).toLocaleString('vi-VN') : '—'),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 210,
      align: 'right',
      render: (_, r) => (
        <Space size={10}>
          <Button
            size="small"
            type="link"
            style={{ padding: 0, fontWeight: 600 }}
            onClick={() => handleViewAttemptDetail(r.id)}
          >
            Xem bài làm
          </Button>
          <span style={{ color: '#cbd5e1' }}>·</span>
          <Popconfirm
            title="Hủy lượt thi này để thí sinh được vào làm lại từ đầu?"
            onConfirm={() => handleResetAttempt(r.id)}
          >
            <Button size="small" type="link" danger style={{ padding: 0 }}>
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
      width: '34%',
      render: (content) => <MathContent content={content} />,
    },
    {
      title: 'Chỉ số Độ khó (p)',
      dataIndex: 'difficulty_p',
      key: 'p',
      width: 150,
      render: (p) => (
        <div>
          <strong style={{ color: '#0f172a' }}>p = {p}</strong>
          <Progress
            percent={Math.round(p * 100)}
            size="small"
            strokeColor={p > 0.85 ? '#16a34a' : p < 0.25 ? '#dc2626' : '#2563eb'}
          />
        </div>
      ),
    },
    {
      title: 'Độ phân biệt (D)',
      dataIndex: 'discrimination_d',
      key: 'd',
      width: 130,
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
      render: (_, r) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {(r.options_distribution || []).map((opt) => (
            <div key={opt.option_id} style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span
                className={`app-pill ${opt.is_correct ? 'app-pill--green' : 'app-pill--slate'}`}
                style={{ minWidth: 24, justifyContent: 'center' }}
              >
                {opt.label}
              </span>
              <span style={{ color: '#334155' }}>
                {opt.percentage}% ({opt.chosen_count} HS)
              </span>
              {opt.is_correct && <CheckCircleOutlined style={{ color: '#16a34a' }} />}
            </div>
          ))}
        </div>
      ),
    },
    {
      title: 'Khuyến nghị & Điều chỉnh',
      key: 'recs',
      width: '28%',
      render: (_, r) => (
        <div>
          <ul style={{ paddingLeft: 16, margin: '0 0 8px 0', fontSize: 12 }}>
            {(r.recommendations || []).map((rec, idx) => (
              <li key={idx} style={{ color: rec.includes('tốt') ? '#16a34a' : '#dc2626' }}>
                {rec}
              </li>
            ))}
          </ul>
          <Space size={6}>
            <span style={{ fontSize: 12, color: '#64748b' }}>Độ khó:</span>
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
    <div>
      <PageHeader
        title={`Báo cáo: ${exam?.title || ''}`}
        subtitle={`Môn: ${exam?.subject?.name || '—'} · Mã phòng: ${exam?.exam_code || '—'} · Thang điểm: ${exam?.total_score_scale || 10}`}
        backText="Quay lại danh sách kỳ thi"
        onBack={() => navigate('/teacher/exams')}
        extra={
          <Button type="primary" onClick={handleExportExcel}>
            Xuất bảng điểm Excel
          </Button>
        }
      />

      <Tabs
        className="app-tabs"
        defaultActiveKey="1"
        items={[
          {
            key: '1',
            label: 'Tổng quan & Phổ điểm',
            children: (
              <div>
                <Row gutter={[14, 14]}>
                  <Col xs={12} sm={8} lg={4}>
                    <div className="kpi-card" style={{ textAlign: 'center' }}>
                      <div className="kpi-label">Đã nộp bài</div>
                      <div className="kpi-value" style={{ color: '#0f172a', fontSize: 24 }}>
                        {stats?.completed_count || 0} / {stats?.total_assigned_students || 0}
                      </div>
                    </div>
                  </Col>
                  <Col xs={12} sm={8} lg={4}>
                    <div className="kpi-card" style={{ textAlign: 'center' }}>
                      <div className="kpi-label">Điểm trung bình</div>
                      <div className="kpi-value" style={{ color: '#2563eb', fontSize: 24 }}>
                        {Number(stats?.avg_score || 0).toFixed(2)}
                      </div>
                    </div>
                  </Col>
                  <Col xs={12} sm={8} lg={4}>
                    <div className="kpi-card" style={{ textAlign: 'center' }}>
                      <div className="kpi-label">Điểm cao nhất</div>
                      <div className="kpi-value" style={{ color: '#16a34a', fontSize: 24 }}>
                        {Number(stats?.max_score || 0).toFixed(2)}
                      </div>
                    </div>
                  </Col>
                  <Col xs={12} sm={8} lg={4}>
                    <div className="kpi-card" style={{ textAlign: 'center' }}>
                      <div className="kpi-label">Điểm thấp nhất</div>
                      <div className="kpi-value" style={{ color: '#dc2626', fontSize: 24 }}>
                        {Number(stats?.min_score || 0).toFixed(2)}
                      </div>
                    </div>
                  </Col>
                  <Col xs={12} sm={8} lg={4}>
                    <div className="kpi-card" style={{ textAlign: 'center' }}>
                      <div className="kpi-label">Điểm trung vị</div>
                      <div className="kpi-value" style={{ color: '#0f172a', fontSize: 24 }}>
                        {Number(stats?.median_score || 0).toFixed(2)}
                      </div>
                    </div>
                  </Col>
                  <Col xs={12} sm={8} lg={4}>
                    <div className="kpi-card" style={{ textAlign: 'center' }}>
                      <div className="kpi-label">Độ lệch chuẩn (SD)</div>
                      <div className="kpi-value" style={{ color: '#7c3aed', fontSize: 24 }}>
                        {Number(stats?.std_deviation || 0).toFixed(2)}
                      </div>
                    </div>
                  </Col>
                </Row>

                <Card className="app-card" variant="borderless" style={{ marginTop: 18 }}>
                  <div style={{ marginBottom: 16 }}>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#0f172a' }}>
                      Biểu đồ Phổ điểm
                    </h3>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                      Phân phối điểm số của {stats?.completed_count || 0} thí sinh đã nộp bài
                    </div>
                  </div>
                  <div style={{ height: 310, width: '100%' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={distribution}
                        margin={{ top: 22, right: 20, left: -14, bottom: 5 }}
                        barSize={42}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis
                          dataKey="range"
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
                        <Bar
                          dataKey="count"
                          fill="#2563eb"
                          name="Số thí sinh"
                          radius={[6, 6, 0, 0]}
                        >
                          <LabelList
                            dataKey="count"
                            position="top"
                            style={{ fill: '#2563eb', fontSize: 11, fontWeight: 700 }}
                          />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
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
                    <strong>Phân tích độ khó (p) &amp; độ phân biệt (D):</strong> p là tỉ lệ học sinh làm đúng (0.0 – 1.0). D là chênh lệch giữa top 27% điểm cao và 27% điểm thấp.
                  </span>
                  <Button
                    type="primary"
                    size="small"
                    icon={<ReloadOutlined />}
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
                  <Table
                    className="app-table"
                    dataSource={itemAnalysis}
                    columns={itemColumns}
                    rowKey="question_id"
                    pagination={{ pageSize: 8, style: { padding: '12px 20px', margin: 0 } }}
                  />
                </Card>
              </div>
            ),
          },
          {
            key: '3',
            label: 'Bảng điểm & Vi phạm',
            children: (
              <Card
                className="app-card"
                variant="borderless"
                title="Bảng điểm chi tiết & Nhật ký vi phạm"
                styles={{ body: { padding: 0 } }}
              >
                <Table
                  className="app-table"
                  dataSource={attempts}
                  columns={attemptColumns}
                  rowKey="id"
                  pagination={{ pageSize: 15, style: { padding: '12px 20px', margin: 0 } }}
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
                  <Button icon={<ReloadOutlined />} onClick={fetchData}>
                    Làm mới
                  </Button>
                }
                styles={{ body: { padding: 0 } }}
              >
                <Table
                  className="app-table"
                  dataSource={liveMonitor}
                  rowKey="attempt_id"
                  pagination={false}
                  locale={{ emptyText: 'Hiện không có thí sinh nào đang trong phòng thi' }}
                  columns={[
                    {
                      title: 'Học sinh',
                      dataIndex: 'full_name',
                      render: (name, r) => (
                        <div>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>{name}</div>
                          <div style={{ fontSize: 12, color: '#64748b' }}>{r.student_code}</div>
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
                            strokeColor="#2563eb"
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
                      render: (_, r) => (
                        <Space wrap size={6}>
                          <Button size="small" onClick={() => handleAddTime(r.attempt_id, 5)}>
                            +5 phút
                          </Button>
                          <Button size="small" onClick={() => handleAddTime(r.attempt_id, 10)}>
                            +10 phút
                          </Button>
                          <Popconfirm
                            title="Thu bài cưỡng chế và chấm điểm ngay cho thí sinh này?"
                            onConfirm={() => handleForceSubmit(r.attempt_id, false)}
                          >
                            <Button size="small" type="primary" ghost>
                              Thu bài
                            </Button>
                          </Popconfirm>
                          <Popconfirm
                            title="Đình chỉ bài thi do vi phạm quy chế?"
                            onConfirm={() => handleForceSubmit(r.attempt_id, true)}
                          >
                            <Button size="small" danger>
                              Đình chỉ
                            </Button>
                          </Popconfirm>
                        </Space>
                      ),
                    },
                  ]}
                />
              </Card>
            ),
          },
        ]}
      />

      {/* Modal Detailed Attempt Review */}
      <Modal
        title={
          selectedAttempt
            ? `Bài thi: ${selectedAttempt.student?.full_name}`
            : 'Chi tiết bài thi'
        }
        open={Boolean(selectedAttempt)}
        onCancel={() => setSelectedAttempt(null)}
        width={820}
        footer={null}
        loading={detailLoading}
      >
        {selectedAttempt && (
          <div>
            <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
              <Col xs={12} sm={6}>
                <div className="kpi-card">
                  <div className="kpi-label">Điểm số</div>
                  <div className="kpi-value" style={{ color: '#2563eb', fontSize: 22 }}>
                    {selectedAttempt.total_score !== null
                      ? Number(selectedAttempt.total_score).toFixed(2)
                      : '—'}
                  </div>
                </div>
              </Col>
              <Col xs={12} sm={6}>
                <div className="kpi-card">
                  <div className="kpi-label">Số câu đúng</div>
                  <div className="kpi-value" style={{ color: '#0f172a', fontSize: 22 }}>
                    {selectedAttempt.correct_count} / {selectedAttempt.total_questions}
                  </div>
                </div>
              </Col>
              <Col xs={12} sm={6}>
                <div className="kpi-card">
                  <div className="kpi-label">Vi phạm quy chế</div>
                  <div
                    className="kpi-value"
                    style={{
                      color: selectedAttempt.violation_count > 0 ? '#dc2626' : '#16a34a',
                      fontSize: 22,
                    }}
                  >
                    {selectedAttempt.violation_count}
                  </div>
                </div>
              </Col>
              <Col xs={12} sm={6}>
                <div className="kpi-card">
                  <div className="kpi-label">Trạng thái</div>
                  <div style={{ marginTop: 4 }}>
                    <span
                      className={`app-pill ${
                        (ATTEMPT_STATUS_META[selectedAttempt.status] || {}).cls || 'app-pill--slate'
                      }`}
                    >
                      {(ATTEMPT_STATUS_META[selectedAttempt.status] || {}).label ||
                        selectedAttempt.status}
                    </span>
                  </div>
                </div>
              </Col>
            </Row>

            {selectedAttempt.cheat_logs && selectedAttempt.cheat_logs.length > 0 && (
              <Alert
                type="warning"
                showIcon
                message={`Lịch sử ghi nhận vi phạm (${selectedAttempt.cheat_logs.length} lần)`}
                description={
                  <ul style={{ margin: 0, paddingLeft: 16 }}>
                    {selectedAttempt.cheat_logs.map((log) => (
                      <li key={log.id}>
                        {new Date(log.detected_at).toLocaleTimeString('vi-VN')}: Hành vi [
                        <strong>{log.violation_type}</strong>] – {log.details || 'Rời màn hình thi'}
                      </li>
                    ))}
                  </ul>
                }
                style={{ marginBottom: 16 }}
              />
            )}

            <h4 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', marginBottom: 12 }}>
              Chi tiết bài làm từng câu
            </h4>
            {(selectedAttempt.questions || []).map((q, idx) => (
              <Card
                key={q.question_id}
                size="small"
                className="app-card"
                style={{
                  marginBottom: 12,
                  borderColor: q.is_correct ? '#bbf7d0' : '#fecaca',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 8,
                  }}
                >
                  <strong style={{ color: '#0f172a' }}>
                    Câu {idx + 1} ({q.score_earned} / {q.max_score} điểm)
                  </strong>
                  <span className={`app-pill ${q.is_correct ? 'app-pill--green' : 'app-pill--red'}`}>
                    {q.is_correct ? 'Đúng' : 'Sai'}
                  </span>
                </div>

                <MathContent content={q.content} />

                <div style={{ marginTop: 10 }}>
                  {q.options.map((opt) => {
                    const isSelected = opt.id === q.selected_option_id;
                    const isAnswer = opt.is_correct;
                    return (
                      <div
                        key={opt.id}
                        style={{
                          padding: '6px 10px',
                          borderRadius: 6,
                          marginBottom: 4,
                          background:
                            isSelected && isAnswer
                              ? '#dcfce7'
                              : isSelected
                              ? '#fee2e2'
                              : isAnswer
                              ? '#f0fdf4'
                              : '#ffffff',
                          border: '1px solid #f1f5f9',
                          fontWeight: isSelected ? 600 : 400,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <div>
                          {opt.display_label}. <MathContent content={opt.content} />
                        </div>
                        <Space size={6}>
                          {isSelected && <span className="app-pill app-pill--blue">Thí sinh chọn</span>}
                          {isAnswer && <span className="app-pill app-pill--green">Đáp án đúng</span>}
                        </Space>
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: '#eff6ff',
                      fontSize: 12,
                      color: '#1e3a8a',
                    }}
                  >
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
