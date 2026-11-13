import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Tabs,
  Card,
  Row,
  Col,
  Statistic,
  Table,
  Button,
  Tag,
  Space,
  Progress,
  Modal,
  Badge,
  Select,
  Popconfirm,
  message,
  Typography,
  Alert,
  Spin,
} from 'antd';
import {
  FileExcelOutlined,
  EyeOutlined,
  ClockCircleOutlined,
  ArrowLeftOutlined,
  CheckCircleOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import api from '../../api/client';
import MathContent from '../../components/MathContent';

const { Title, Text } = Typography;

export default function ExamReportPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [distribution, setDistribution] = useState([]);
  const [itemAnalysis, setItemAnalysis] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [liveMonitor, setLiveMonitor] = useState([]);

  // Attempt detail modal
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
      const res = await api.post(`/teacher/exams/${id}/attempts/${attemptId}/add-time`, { minutes });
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
    return <div style={{ textAlign: 'center', padding: 60 }}><Spin size="large" /></div>;
  }

  const exam = overview?.exam;
  const stats = overview?.overview;

  const attemptColumns = [
    {
      title: 'Học sinh',
      dataIndex: ['student', 'full_name'],
      key: 'name',
      render: (name, r) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 600 }}>{name}</span>
          <span style={{ fontSize: 12, color: '#8c8c8c' }}>{r.student?.student_code || r.student?.email}</span>
        </Space>
      ),
    },
    {
      title: 'Điểm số',
      dataIndex: 'total_score',
      key: 'score',
      render: (s) => (s !== null ? <b style={{ fontSize: 16, color: '#1677ff' }}>{Number(s).toFixed(2)}</b> : '---'),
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
        <Tag color={count > 0 ? 'red' : 'green'}>
          {count} lần
        </Tag>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (st) => {
        const map = {
          submitted: { label: 'Đã nộp bài', color: 'success' },
          auto_submitted: { label: 'Hết giờ tự nộp', color: 'warning' },
          violated: { label: 'Đình chỉ vi phạm', color: 'error' },
          in_progress: { label: 'Đang làm bài', color: 'processing' },
        };
        const s = map[st] || { label: st, color: 'default' };
        return <Tag color={s.color}>{s.label}</Tag>;
      },
    },
    {
      title: 'Thời gian nộp',
      dataIndex: 'submitted_at',
      key: 'submitted_at',
      render: (t) => (t ? new Date(t).toLocaleString('vi-VN') : '---'),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 220,
      render: (_, r) => (
        <Space>
          <Button size="small" icon={<EyeOutlined />} onClick={() => handleViewAttemptDetail(r.id)}>
            Xem bài làm
          </Button>
          <Popconfirm
            title="Hủy lượt thi này để thí sinh được vào làm lại từ đầu?"
            onConfirm={() => handleResetAttempt(r.id)}
          >
            <Button size="small" danger>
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
      width: '35%',
      render: (content) => <MathContent content={content} />,
    },
    {
      title: 'Chỉ số Độ khó (p)',
      dataIndex: 'difficulty_p',
      key: 'p',
      width: 140,
      render: (p) => (
        <div>
          <b>p = {p}</b>
          <Progress
            percent={Math.round(p * 100)}
            size="small"
            status={p > 0.85 ? 'success' : p < 0.25 ? 'exception' : 'normal'}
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
        <Tag color={d >= 0.3 ? 'green' : d >= 0.2 ? 'blue' : 'orange'}>
          D = {d}
        </Tag>
      ),
    },
    {
      title: 'Tỉ lệ chọn từng phương án A, B, C, D',
      key: 'options_dist',
      render: (_, r) => (
        <Space direction="vertical" style={{ width: '100%' }}>
          {(r.options_distribution || []).map((opt) => (
            <div key={opt.option_id} style={{ fontSize: 12 }}>
              <Space>
                <Tag color={opt.is_correct ? 'green' : 'default'} style={{ minWidth: 24, textAlign: 'center' }}>
                  {opt.label}
                </Tag>
                <span>{opt.percentage}% ({opt.chosen_count} HS)</span>
                {opt.is_correct && <CheckCircleOutlined style={{ color: '#52c41a' }} />}
              </Space>
            </div>
          ))}
        </Space>
      ),
    },
    {
      title: 'Khuyến nghị sư phạm & Điều chỉnh',
      key: 'recs',
      width: '28%',
      render: (_, r) => (
        <div>
          <ul style={{ paddingLeft: 16, margin: '0 0 8px 0', fontSize: 12 }}>
            {(r.recommendations || []).map((rec, idx) => (
              <li key={idx} style={{ color: rec.includes('tốt') ? '#389e0d' : '#d4380d' }}>
                {rec}
              </li>
            ))}
          </ul>
          <Space size="small">
            <span style={{ fontSize: 12, color: '#8c8c8c' }}>Độ khó Ngân hàng:</span>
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
      <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/teacher/exams')} style={{ marginBottom: 16 }}>
        Quay lại danh sách đề thi
      </Button>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>Báo cáo Thống kê: {exam?.title}</Title>
          <Text type="secondary">
            Môn: {exam?.subject?.name} | Mã phòng: <b>{exam?.exam_code}</b> | Thang điểm: {exam?.total_score_scale}
          </Text>
        </div>
        <Button type="primary" icon={<FileExcelOutlined />} onClick={handleExportExcel} style={{ background: '#389e0d' }}>
          Xuất bảng điểm Excel
        </Button>
      </div>

      <Tabs
        defaultActiveKey="1"
        items={[
          {
            key: '1',
            label: 'Tổng quan & Phổ điểm',
            children: (
              <div>
                <Row gutter={[16, 16]}>
                  <Col xs={12} sm={8} md={4}>
                    <Card size="small" style={{ textAlign: 'center' }}>
                      <Statistic title="Đã nộp bài" value={stats?.completed_count || 0} suffix={`/ ${stats?.total_assigned_students || 0}`} />
                    </Card>
                  </Col>
                  <Col xs={12} sm={8} md={4}>
                    <Card size="small" style={{ textAlign: 'center' }}>
                      <Statistic title="Điểm trung bình" value={stats?.avg_score || 0} precision={2} valueStyle={{ color: '#1677ff' }} />
                    </Card>
                  </Col>
                  <Col xs={12} sm={8} md={4}>
                    <Card size="small" style={{ textAlign: 'center' }}>
                      <Statistic title="Điểm cao nhất" value={stats?.max_score || 0} precision={2} valueStyle={{ color: '#52c41a' }} />
                    </Card>
                  </Col>
                  <Col xs={12} sm={8} md={4}>
                    <Card size="small" style={{ textAlign: 'center' }}>
                      <Statistic title="Điểm thấp nhất" value={stats?.min_score || 0} precision={2} valueStyle={{ color: '#ff4d4f' }} />
                    </Card>
                  </Col>
                  <Col xs={12} sm={8} md={4}>
                    <Card size="small" style={{ textAlign: 'center' }}>
                      <Statistic title="Điểm trung vị" value={stats?.median_score || 0} precision={2} />
                    </Card>
                  </Col>
                  <Col xs={12} sm={8} md={4}>
                    <Card size="small" style={{ textAlign: 'center' }}>
                      <Statistic title="Độ lệch chuẩn (SD)" value={stats?.std_deviation || 0} precision={2} />
                    </Card>
                  </Col>
                </Row>

                <Card title="Biểu đồ Phổ điểm (Histogram Score Distribution)" style={{ marginTop: 24 }}>
                  <div style={{ height: 320, width: '100%' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={distribution} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="range" label={{ value: 'Khoảng điểm', position: 'insideBottom', offset: -5 }} />
                        <YAxis allowDecimals={false} label={{ value: 'Số lượng thí sinh', angle: -90, position: 'insideLeft' }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#1677ff" name="Số thí sinh" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>
            ),
          },
          {
            key: '2',
            label: 'Phân tích chất lượng câu hỏi (Item Analysis)',
            children: (
              <div>
                <Alert
                  type="info"
                  showIcon
                  message="Phương pháp phân tích độ khó (p) và độ phân biệt (D)"
                  description="p: Tỉ lệ học sinh làm đúng (0.0 - 1.0). D: Chênh lệch tỉ lệ đúng giữa top 27% điểm cao và 27% điểm thấp. Các phương án nhiễu có dưới 5% lượt chọn cần được xem xét lại."
                  style={{ marginBottom: 16 }}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
                  <Button
                    type="primary"
                    icon={<ReloadOutlined />}
                    onClick={handleSyncAllDifficulty}
                  >
                    Đồng bộ độ khó thực tế (p) vào Ngân hàng câu hỏi
                  </Button>
                </div>
                <Table
                  dataSource={itemAnalysis}
                  columns={itemColumns}
                  rowKey="question_id"
                  pagination={{ pageSize: 8 }}
                />
              </div>
            ),
          },
          {
            key: '3',
            label: 'Bảng điểm chi tiết & Nhật ký vi phạm',
            children: (
              <Table
                dataSource={attempts}
                columns={attemptColumns}
                rowKey="id"
                pagination={{ pageSize: 15 }}
              />
            ),
          },
          {
            key: '4',
            label: (
              <Space>
                <span>Giám sát trực tiếp</span>
                <Badge count={liveMonitor.length} style={{ backgroundColor: '#1677ff' }} />
              </Space>
            ),
            children: (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                  <Text>Hiện có <b>{liveMonitor.length} thí sinh</b> đang làm bài thi.</Text>
                  <Button icon={<ReloadOutlined />} onClick={fetchData}>Làm mới</Button>
                </div>
                <Table
                  dataSource={liveMonitor}
                  rowKey="attempt_id"
                  columns={[
                    {
                      title: 'Học sinh',
                      dataIndex: 'full_name',
                      render: (name, r) => (
                        <Space direction="vertical" size={0}>
                          <b>{name}</b>
                          <span style={{ fontSize: 12, color: '#8c8c8c' }}>{r.student_code}</span>
                        </Space>
                      ),
                    },
                    {
                      title: 'Tiến độ làm bài',
                      render: (_, r) => (
                        <Space direction="vertical" style={{ width: 140 }}>
                          <span>{r.answered_count} / {r.total_questions} câu</span>
                          <Progress percent={Math.round((r.answered_count / r.total_questions) * 100)} size="small" />
                        </Space>
                      ),
                    },
                    {
                      title: 'Thời gian còn lại',
                      dataIndex: 'remaining_seconds',
                      render: (sec) => (
                        <Tag icon={<ClockCircleOutlined />} color={sec < 300 ? 'red' : 'blue'}>
                          {Math.floor(sec / 60)} phút {sec % 60}s
                        </Tag>
                      ),
                    },
                    {
                      title: 'Số lần vi phạm (chuyển tab)',
                      dataIndex: 'violation_count',
                      render: (c) => (
                        <Tag color={c > 0 ? 'red' : 'green'}>{c} lần</Tag>
                      ),
                    },
                    {
                      title: 'Can thiệp phòng thi',
                      key: 'proctor_actions',
                      render: (_, r) => (
                        <Space wrap>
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
                  pagination={false}
                />
              </div>
            ),
          },
        ]}
      />

      {/* Modal Detailed Attempt Review with Cheat Logs */}
      <Modal
        title={selectedAttempt ? `Bài thi: ${selectedAttempt.student?.full_name}` : 'Chi tiết bài thi'}
        open={Boolean(selectedAttempt)}
        onCancel={() => setSelectedAttempt(null)}
        width={800}
        footer={null}
        loading={detailLoading}
      >
        {selectedAttempt && (
          <div>
            <Card size="small" style={{ marginBottom: 16, background: '#fafafa' }}>
              <Row gutter={16}>
                <Col span={6}>
                  <Statistic title="Điểm số" value={selectedAttempt.total_score} precision={2} valueStyle={{ color: '#1677ff' }} />
                </Col>
                <Col span={6}>
                  <Statistic title="Số câu đúng" value={selectedAttempt.correct_count} suffix={`/ ${selectedAttempt.total_questions}`} />
                </Col>
                <Col span={6}>
                  <Statistic title="Vi phạm quy chế" value={selectedAttempt.violation_count} valueStyle={{ color: selectedAttempt.violation_count > 0 ? '#ff4d4f' : '#52c41a' }} />
                </Col>
                <Col span={6}>
                  <Statistic title="Trạng thái" value={selectedAttempt.status} />
                </Col>
              </Row>
            </Card>

            {selectedAttempt.cheat_logs && selectedAttempt.cheat_logs.length > 0 && (
              <Alert
                type="warning"
                showIcon
                message={`Lịch sử ghi nhận vi phạm (${selectedAttempt.cheat_logs.length} lần)`}
                description={
                  <ul style={{ margin: 0, paddingLeft: 16 }}>
                    {selectedAttempt.cheat_logs.map((log) => (
                      <li key={log.id}>
                        {new Date(log.detected_at).toLocaleTimeString('vi-VN')}: Hành vi [<b>{log.violation_type}</b>] - {log.details || 'Rời màn hình thi'}
                      </li>
                    ))}
                  </ul>
                }
                style={{ marginBottom: 16 }}
              />
            )}

            <Title level={5}>Chi tiết bài làm từng câu</Title>
            {(selectedAttempt.questions || []).map((q, idx) => (
              <Card
                key={q.question_id}
                size="small"
                style={{
                  marginBottom: 12,
                  borderColor: q.is_correct ? '#b7eb8f' : '#ffa39e',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <b>Câu {idx + 1}: ({q.score_earned} / {q.max_score} điểm)</b>
                  {q.is_correct ? (
                    <Tag color="success">Đúng</Tag>
                  ) : (
                    <Tag color="error">Sai</Tag>
                  )}
                </div>

                <MathContent content={q.content} />

                <div style={{ marginTop: 8 }}>
                  {q.options.map((opt) => {
                    const isSelected = opt.id === q.selected_option_id;
                    const isAnswer = opt.is_correct;
                    return (
                      <div
                        key={opt.id}
                        style={{
                          padding: '4px 8px',
                          borderRadius: 4,
                          marginBottom: 4,
                          background: isSelected && isAnswer ? '#d9f7be' : isSelected ? '#ffccc7' : isAnswer ? '#f6ffed' : 'transparent',
                          fontWeight: isSelected ? 'bold' : 'normal',
                        }}
                      >
                        <Space>
                          <div>{opt.display_label}. <MathContent content={opt.content} /></div>
                          {isSelected && <Tag color="blue">Thí sinh chọn</Tag>}
                          {isAnswer && <Tag color="green">Đáp án đúng</Tag>}
                        </Space>
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <div style={{ marginTop: 8, fontSize: 13, color: '#595959', fontStyle: 'italic' }}>
                    <b>Lời giải: </b> <MathContent content={q.explanation} />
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

