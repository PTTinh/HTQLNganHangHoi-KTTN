import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Row, Col, Statistic, Tag, Button, Typography, Space, Spin, Alert, Divider } from 'antd';
import {
  TrophyOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ArrowLeftOutlined,
  FileTextOutlined,
  CommentOutlined,
} from '@ant-design/icons';
import { Modal, Input, message } from 'antd';
import api from '../../api/client';
import MathContent from '../../components/MathContent';

const { Title, Text } = Typography;

export default function ExamResultPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [feedbackModal, setFeedbackModal] = useState({ visible: false, question: null, content: '' });
  const [sendingFeedback, setSendingFeedback] = useState(false);

  const fetchResult = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/student/attempts/${attemptId}/result`);
      setResult(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [attemptId]);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchResult();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchResult]);

  const handleSendFeedback = async () => {
    if (!feedbackModal.content.trim()) {
      message.warning('Vui lòng nhập nội dung thắc mắc / báo lỗi!');
      return;
    }
    setSendingFeedback(true);
    try {
      await api.post(`/student/attempts/${attemptId}/report-question`, {
        question_id: feedbackModal.question.question_id,
        content: feedbackModal.content,
      });
      message.success('Đã gửi phản hồi cho giáo viên thành công!');
      setFeedbackModal({ visible: false, question: null, content: '' });
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể gửi phản hồi.');
    } finally {
      setSendingFeedback(false);
    }
  };

  if (loading) {
    return <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>;
  }

  if (!result) {
    return (
      <div style={{ textAlign: 'center', padding: 60 }}>
        <Title level={4}>Không tìm thấy thông tin kết quả bài thi.</Title>
        <Button onClick={() => navigate('/student/exams')}>Quay về danh sách bài thi</Button>
      </div>
    );
  }

  const isViolated = result.status === 'violated';

  return (
    <div style={{ maxWidth: 880, margin: '0 auto', paddingBottom: 40 }}>
      <Button
        icon={<ArrowLeftOutlined />}
        onClick={() => navigate('/student/exams')}
        style={{ marginBottom: 16 }}
      >
        Quay về danh sách bài thi
      </Button>

      {/* Main Score Hero Card */}
      <Card
        style={{
          textAlign: 'center',
          borderRadius: 12,
          boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
          background: isViolated
            ? 'linear-gradient(135deg, #fff1f0 0%, #fff 100%)'
            : 'linear-gradient(135deg, #f6ffed 0%, #fff 100%)',
          marginBottom: 24,
        }}
      >
        <TrophyOutlined style={{ fontSize: 52, color: isViolated ? '#ff4d4f' : '#faad14' }} />
        <Title level={2} style={{ margin: '8px 0 4px' }}>
          {result.exam_title}
        </Title>
        <Text type="secondary">Mã phòng: {result.exam_code} | Lượt thi #{result.attempt_number}</Text>

        <Divider />

        {isViolated && (
          <Alert
            type="error"
            showIcon
            message="Bài thi đã bị đình chỉ do vi phạm quy chế nhiều lần!"
            description={`Hệ thống ghi nhận thí sinh đã vi phạm chuyển tab/thoát toàn màn hình ${result.violation_count} lần.`}
            style={{ marginBottom: 20 }}
          />
        )}

        {result.can_view_score ? (
          <Row gutter={16} justify="center">
            <Col xs={12} sm={8}>
              <Statistic
                title="Điểm số đạt được"
                value={result.total_score !== null ? Number(result.total_score).toFixed(2) : '---'}
                suffix={`/ ${result.total_score_scale}`}
                valueStyle={{ color: isViolated ? '#cf1322' : '#389e0d', fontSize: 36, fontWeight: 'bold' }}
              />
            </Col>
            <Col xs={12} sm={8}>
              <Statistic
                title="Số câu trả lời đúng"
                value={result.correct_count}
                suffix={`/ ${result.total_questions}`}
                valueStyle={{ color: '#1677ff', fontSize: 32 }}
              />
            </Col>
            <Col xs={12} sm={8}>
              <Statistic
                title="Trạng thái"
                value={
                  result.status === 'submitted'
                    ? 'Đã nộp bài'
                    : result.status === 'auto_submitted'
                    ? 'Hết giờ tự nộp'
                    : 'Đình chỉ vi phạm'
                }
                valueStyle={{ fontSize: 20 }}
              />
            </Col>
          </Row>
        ) : (
          <Alert
            type="info"
            message="Chế độ bảo mật đề thi"
            description="Giáo viên đã cấu hình không hiển thị điểm số và đáp án ngay sau khi nộp."
          />
        )}
      </Card>

      {/* Detailed Review if permitted */}
      {result.can_view_details ? (
        <div>
          <Title level={4}>
            <FileTextOutlined style={{ marginRight: 8 }} />
            Đáp án & Lời giải chi tiết
          </Title>

          {(result.questions || []).map((q, idx) => (
            <Card
              key={q.question_id}
              size="small"
              style={{
                marginBottom: 16,
                borderRadius: 8,
                border: q.is_correct ? '1px solid #b7eb8f' : '1px solid #ffa39e',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <b>Câu {q.question_order || idx + 1}: ({q.score_earned} / {q.max_score} điểm)</b>
                <Space>
                  {q.is_correct ? (
                    <Tag color="success" icon={<CheckCircleOutlined />}>Đúng</Tag>
                  ) : (
                    <Tag color="error" icon={<CloseCircleOutlined />}>Sai</Tag>
                  )}
                  <Button
                    size="small"
                    type="link"
                    icon={<CommentOutlined />}
                    onClick={() => setFeedbackModal({ visible: true, question: q, content: '' })}
                  >
                    Báo lỗi câu này
                  </Button>
                </Space>
              </div>

              <div style={{ fontSize: 15, marginBottom: 12 }}>
                <MathContent content={q.content} />
              </div>

              {/* Options */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {q.options.map((opt) => {
                  const isSelected = opt.id === q.selected_option_id;
                  const isAnswer = opt.is_correct;

                  let bg = 'transparent';
                  let border = '1px solid #f0f0f0';
                  if (isSelected && isAnswer) {
                    bg = '#d9f7be';
                    border = '1px solid #73d13d';
                  } else if (isSelected && !isAnswer) {
                    bg = '#ffccc7';
                    border = '1px solid #ff7875';
                  } else if (isAnswer) {
                    bg = '#f6ffed';
                    border = '1px solid #b7eb8f';
                  }

                  return (
                    <div
                      key={opt.id}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 6,
                        background: bg,
                        border: border,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <Space>
                        <b>{opt.display_label}.</b>
                        <MathContent content={opt.content} />
                      </Space>
                      <Space>
                        {isSelected && <Tag color="blue">Bạn đã chọn</Tag>}
                        {isAnswer && <Tag color="green">Đáp án đúng</Tag>}
                      </Space>
                    </div>
                  );
                })}
              </div>

              {/* Explanation */}
              {q.explanation && (
                <div style={{ marginTop: 12, padding: 8, background: '#fafafa', borderRadius: 6, fontSize: 13 }}>
                  <b style={{ color: '#0958d9' }}>Lời giải chi tiết: </b>
                  <MathContent content={q.explanation} />
                </div>
              )}
            </Card>
          ))}
        </div>
      ) : (
        <Card style={{ textAlign: 'center', color: '#8c8c8c' }}>
          <Text type="secondary">
            Đáp án chi tiết sẽ được mở sau khi ca thi chính thức kết thúc theo quy định của giáo viên.
          </Text>
        </Card>
      )}

      {/* Modal Report / Question Feedback */}
      <Modal
        title={`Báo lỗi / Thắc mắc câu hỏi số ${feedbackModal.question?.question_order || ''}`}
        open={feedbackModal.visible}
        onCancel={() => setFeedbackModal({ visible: false, question: null, content: '' })}
        onOk={handleSendFeedback}
        confirmLoading={sendingFeedback}
        okText="Gửi cho Giáo viên"
        cancelText="Hủy"
      >
        <p>Nếu bạn phát hiện câu hỏi có sai sót về đáp án, công thức hiển thị hoặc cách chấm điểm, hãy nhập phản hồi bên dưới:</p>
        <Input.TextArea
          rows={4}
          placeholder="Mô tả chi tiết thắc mắc hoặc báo lỗi..."
          value={feedbackModal.content}
          onChange={(e) => setFeedbackModal({ ...feedbackModal, content: e.target.value })}
        />
      </Modal>
    </div>
  );
}

