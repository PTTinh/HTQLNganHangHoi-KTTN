import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button,
  Card,
  Col,
  Divider,
  Input,
  Modal,
  Row,
  Space,
  Spin,
  message,
} from 'antd';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  CommentOutlined,
  FileTextOutlined,
  TrophyOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';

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
    } catch {
      message.error('Không thể tải kết quả bài thi.');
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
    return (
      <div style={{ textAlign: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!result) {
    return (
      <div style={{ maxWidth: 680, margin: '40px auto', textAlign: 'center' }}>
        <Card className="app-card">
          <div style={{ fontSize: 16, fontWeight: 600, color: '#0f172a', marginBottom: 14 }}>
            Không tìm thấy thông tin kết quả bài thi.
          </div>
          <Button onClick={() => navigate('/student/exams')}>Quay về danh sách bài thi</Button>
        </Card>
      </div>
    );
  }

  const isViolated = result.status === 'violated';
  const isAutoSubmitted = result.status === 'auto_submitted';
  const wrongCount = Math.max(0, (result.total_questions || 0) - (result.correct_count || 0));

  return (
    <div style={{ maxWidth: 880, margin: '0 auto', paddingBottom: 40 }}>
      <div style={{ marginBottom: 16 }}>
        <Button
          type="link"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/student/exams')}
          style={{ padding: 0, fontWeight: 500, color: '#475569' }}
        >
          Quay về danh sách bài thi
        </Button>
      </div>

      {/* Main Score Hero Card */}
      <Card
        className="app-card"
        styles={{ body: { padding: '28px 28px 24px', textAlign: 'center' } }}
        style={{
          marginBottom: 24,
          background: isViolated
            ? 'linear-gradient(180deg, #fef2f2 0%, #ffffff 48%)'
            : 'linear-gradient(180deg, #f0fdf4 0%, #ffffff 48%)',
        }}
      >
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            background: isViolated ? '#fee2e2' : '#fef3c7',
            color: isViolated ? '#dc2626' : '#d97706',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 28,
            marginBottom: 12,
          }}
        >
          <TrophyOutlined />
        </div>

        <h1 style={{ fontSize: 24, fontWeight: 700, color: '#0f172a', margin: '0 0 6px' }}>
          {result.exam_title}
        </h1>
        <div style={{ fontSize: 13.5, color: '#64748b' }}>
          Mã phòng: <strong style={{ color: '#0f172a' }}>{result.exam_code}</strong> · Lượt thi #{result.attempt_number}
        </div>

        {isViolated ? (
          <div className="soft-banner soft-banner--red" style={{ marginTop: 18, textAlign: 'left' }}>
            <div style={{ fontWeight: 700, marginBottom: 2 }}>
              Bài thi đã bị đình chỉ do vi phạm quy chế nhiều lần!
            </div>
            <div style={{ fontSize: 13 }}>
              Hệ thống ghi nhận thí sinh đã vi phạm chuyển tab / thoát chế độ toàn màn hình {result.violation_count} lần.
            </div>
          </div>
        ) : null}

        {isAutoSubmitted ? (
          <div className="soft-banner soft-banner--amber" style={{ marginTop: 18, textAlign: 'left' }}>
            <div style={{ fontWeight: 700, marginBottom: 2 }}>
              Hết thời gian làm bài · Hệ thống đã tự động nộp bài
            </div>
            <div style={{ fontSize: 13 }}>
              Tất cả các đáp án đã lưu của bạn đều được ghi nhận đầy đủ khi hết giờ.
            </div>
          </div>
        ) : null}

        <Divider style={{ margin: '20px 0' }} />

        {result.can_view_score ? (
          <Row gutter={[16, 16]} justify="center">
            <Col xs={24} sm={8}>
              <div style={{ fontSize: 12.5, color: '#64748b', marginBottom: 6 }}>Điểm số đạt được</div>
              <div
                style={{
                  fontSize: 34,
                  fontWeight: 700,
                  color: isViolated ? '#dc2626' : '#16a34a',
                  lineHeight: 1.15,
                }}
              >
                {result.total_score !== null ? Number(result.total_score).toFixed(2) : '—'}
                <span style={{ fontSize: 16, fontWeight: 500, color: '#64748b', marginLeft: 4 }}>
                  / {result.total_score_scale}
                </span>
              </div>
            </Col>

            <Col xs={12} sm={8}>
              <div style={{ fontSize: 12.5, color: '#64748b', marginBottom: 6 }}>Số câu trả lời đúng</div>
              <div style={{ fontSize: 30, fontWeight: 700, color: '#2563eb', lineHeight: 1.15 }}>
                {result.correct_count}
                <span style={{ fontSize: 16, fontWeight: 500, color: '#64748b', marginLeft: 4 }}>
                  / {result.total_questions}
                </span>
              </div>
            </Col>

            <Col xs={12} sm={8}>
              <div style={{ fontSize: 12.5, color: '#64748b', marginBottom: 8 }}>Trạng thái</div>
              <div>
                <span
                  className={`app-pill ${
                    isViolated ? 'app-pill--red' : isAutoSubmitted ? 'app-pill--amber' : 'app-pill--green'
                  }`}
                  style={{ fontSize: 13.5, padding: '5px 14px' }}
                >
                  {result.status === 'submitted'
                    ? 'Đã nộp bài'
                    : isAutoSubmitted
                      ? 'Hết giờ tự nộp'
                      : 'Đình chỉ vi phạm'}
                </span>
              </div>
            </Col>
          </Row>
        ) : (
          <div className="soft-banner soft-banner--blue" style={{ textAlign: 'left' }}>
            <div style={{ fontWeight: 700, marginBottom: 2 }}>Chế độ bảo mật đề thi</div>
            <div style={{ fontSize: 13.5 }}>
              Giáo viên đã cấu hình không hiển thị điểm số và đáp án ngay sau khi nộp.
            </div>
          </div>
        )}
      </Card>

      {result.can_view_details ? (
        <div>
          <div style={{ marginBottom: 14 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: '#0f172a', margin: '0 0 4px', display: 'flex', alignItems: 'center', gap: 8 }}>
              <FileTextOutlined style={{ color: '#2563eb' }} />
              Đáp án & Lời giải chi tiết
            </h2>
            <div style={{ fontSize: 13, color: '#64748b' }}>
              {result.total_questions} câu hỏi · {result.correct_count} đúng · {wrongCount} sai
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {(result.questions || []).map((q, idx) => (
              <Card
                key={q.question_id}
                className="app-card"
                styles={{ body: { padding: 20 } }}
                style={{
                  borderColor: q.is_correct ? '#bbf7d0' : '#fecaca',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 12,
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 14, color: '#0f172a' }}>
                    Câu {q.question_order || idx + 1}:{' '}
                    <span style={{ color: '#64748b', fontWeight: 500 }}>
                      ({q.score_earned} / {q.max_score} điểm)
                    </span>
                  </div>

                  <Space size={12}>
                    {q.is_correct ? (
                      <span className="app-pill app-pill--green">
                        <CheckCircleOutlined /> Đúng
                      </span>
                    ) : (
                      <span className="app-pill app-pill--red">
                        <CloseCircleOutlined /> Sai
                      </span>
                    )}
                    <Button
                      size="small"
                      type="link"
                      icon={<CommentOutlined />}
                      style={{ padding: 0 }}
                      onClick={() => setFeedbackModal({ visible: true, question: q, content: '' })}
                    >
                      Báo lỗi câu này
                    </Button>
                  </Space>
                </div>

                <div style={{ fontSize: 15, color: '#0f172a', marginBottom: 14, lineHeight: 1.65 }}>
                  <MathContent content={q.content} />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {q.options.map((opt) => {
                    const isSelected = opt.id === q.selected_option_id;
                    const isAnswer = opt.is_correct;

                    let bg = '#ffffff';
                    let border = '1px solid #e2e8f0';
                    if (isSelected && isAnswer) {
                      bg = '#dcfce7';
                      border = '1.5px solid #16a34a';
                    } else if (isSelected && !isAnswer) {
                      bg = '#fee2e2';
                      border = '1.5px solid #dc2626';
                    } else if (isAnswer) {
                      bg = '#f0fdf4';
                      border = '1px solid #86efac';
                    }

                    return (
                      <div
                        key={opt.id}
                        style={{
                          padding: '9px 12px',
                          borderRadius: 8,
                          background: bg,
                          border,
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', fontSize: 14, color: '#0f172a' }}>
                          <span style={{ fontWeight: 700 }}>{opt.display_label}.</span>
                          <MathContent content={opt.content} />
                        </div>

                        <Space size={6}>
                          {isSelected && isAnswer ? (
                            <span className="app-pill app-pill--green">Bạn đã chọn · Đáp án đúng</span>
                          ) : (
                            <>
                              {isSelected ? <span className="app-pill app-pill--red">Bạn đã chọn</span> : null}
                              {isAnswer ? <span className="app-pill app-pill--green">Đáp án đúng</span> : null}
                            </>
                          )}
                        </Space>
                      </div>
                    );
                  })}
                </div>

                {q.explanation ? (
                  <div className="soft-banner soft-banner--blue" style={{ marginTop: 12, padding: '10px 14px', fontSize: 13 }}>
                    <div style={{ fontWeight: 700, marginBottom: 2 }}>Lời giải chi tiết:</div>
                    <MathContent content={q.explanation} />
                  </div>
                ) : null}
              </Card>
            ))}
          </div>
        </div>
      ) : (
        <Card className="app-card" styles={{ body: { padding: 24, textAlign: 'center' } }}>
          <div style={{ color: '#64748b', fontSize: 14 }}>
            Đáp án chi tiết sẽ được mở sau khi ca thi chính thức kết thúc theo quy định của giáo viên.
          </div>
        </Card>
      )}

      <Modal
        title={
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, color: '#0f172a' }}>Báo lỗi câu hỏi</div>
            <div style={{ fontSize: 13, fontWeight: 400, color: '#64748b', marginTop: 2 }}>
              {result.exam_title} · Câu {feedbackModal.question?.question_order || ''}
            </div>
          </div>
        }
        open={feedbackModal.visible}
        onCancel={() => setFeedbackModal({ visible: false, question: null, content: '' })}
        onOk={handleSendFeedback}
        confirmLoading={sendingFeedback}
        okText="Gửi giáo viên"
        cancelText="Hủy"
        width={560}
      >
        <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', marginBottom: 6 }}>
          Nội dung báo lỗi / Thắc mắc
        </div>
        <Input.TextArea
          rows={5}
          placeholder="Mô tả vấn đề bạn gặp hoặc câu hỏi cần giáo viên giải đáp..."
          value={feedbackModal.content}
          onChange={(e) => setFeedbackModal((prev) => ({ ...prev, content: e.target.value }))}
        />
      </Modal>
    </div>
  );
}
