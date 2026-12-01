import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button,
  Card,
  Col,
  Divider,
  Empty,
  Input,
  Modal,
  Row,
  Space,
  Spin,
  message,
} from 'antd';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  CommentOutlined,
  FileTextOutlined,
  ReloadOutlined,
  TrophyOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';
import PageHeader from '../../components/PageHeader';

export default function ExamResultPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [questionFilter, setQuestionFilter] = useState('all');

  const [feedbackModal, setFeedbackModal] = useState({ visible: false, question: null, content: '' });
  const [feedbackError, setFeedbackError] = useState('');
  const [sendingFeedback, setSendingFeedback] = useState(false);

  const fetchResult = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/student/attempts/${attemptId}/result`);
      setResult(res.data);
    } catch (err) {
      const msg = err.response?.data?.message || 'Không thể tải kết quả bài thi.';
      setError(msg);
      message.error(msg);
    } finally {
      setLoading(false);
    }
  }, [attemptId]);

  useEffect(() => {
    const load = setTimeout(() => {
      void fetchResult();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchResult]);

  const handleSendFeedback = async () => {
    if (!feedbackModal.content.trim()) {
      setFeedbackError('Vui lòng nhập nội dung thắc mắc hoặc báo lỗi câu hỏi.');
      return;
    }
    setFeedbackError('');
    setSendingFeedback(true);
    try {
      await api.post(`/student/attempts/${attemptId}/report-question`, {
        question_id: feedbackModal.question.question_id,
        content: feedbackModal.content.trim(),
      });
      message.success('Đã gửi phản hồi cho giáo viên thành công!');
      setFeedbackModal({ visible: false, question: null, content: '' });
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể gửi phản hồi.');
    } finally {
      setSendingFeedback(false);
    }
  };

  const filteredQuestions = useMemo(() => {
    const list = result?.questions || [];
    if (questionFilter === 'correct') return list.filter((q) => q.is_correct);
    if (questionFilter === 'wrong') return list.filter((q) => !q.is_correct);
    return list;
  }, [result, questionFilter]);

  if (loading) {
    return (
      <div className="app-card" style={{ textAlign: 'center', padding: '72px 24px' }}>
        <Spin size="large" />
        <div style={{ marginTop: 14, color: 'var(--text-secondary)', fontSize: 13.5 }}>
          Đang tải kết quả bài thi...
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div style={{ maxWidth: 680, margin: '40px auto', textAlign: 'center' }}>
        <Card className="app-card">
          {error ? (
            <div className="soft-banner soft-banner--red" style={{ marginBottom: 16, textAlign: 'left' }}>
              <div style={{ fontWeight: 700, marginBottom: 2 }}>Không thể tải kết quả</div>
              <div style={{ fontSize: 13 }}>{error}</div>
            </div>
          ) : (
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 14 }}>
              Không tìm thấy thông tin kết quả bài thi.
            </div>
          )}
          <Space wrap>
            <Button onClick={() => navigate('/student/exams')}>Quay về danh sách bài thi</Button>
            <Button type="primary" icon={<ReloadOutlined />} onClick={fetchResult}>
              Thử lại
            </Button>
          </Space>
        </Card>
      </div>
    );
  }

  const isViolated = result.status === 'violated';
  const isAutoSubmitted = result.status === 'auto_submitted';
  const wrongCount = Math.max(0, (result.total_questions || 0) - (result.correct_count || 0));

  return (
    <div className="student-page student-result">
      <PageHeader
        title="Kết quả bài thi"
        subtitle="Xem kết quả đã ghi nhận và ôn lại kiến thức sau mỗi kỳ thi."
        backText="Quay về danh sách bài thi"
        onBack={() => navigate('/student/exams')}
      />

      <Card
        className="app-card student-result-summary"
        styles={{ body: { padding: 0 } }}
        style={{ marginBottom: 24, overflow: 'hidden' }}
      >
        <div
          style={{
            height: 5,
            background: isViolated ? '#dc2626' : isAutoSubmitted ? '#d97706' : '#2269eb',
          }}
        />
        <div
          style={{
            padding: '28px 28px 26px',
            textAlign: 'center',
            background: isViolated
              ? 'linear-gradient(180deg, #fef2f2 0%, #ffffff 42%)'
              : 'linear-gradient(180deg, #f3f7ff 0%, #ffffff 45%)',
          }}
        >
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: 16,
              background: isViolated ? '#fee2e2' : '#eef4ff',
              color: isViolated ? '#dc2626' : '#2269eb',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 28,
              marginBottom: 12,
            }}
          >
            <TrophyOutlined />
          </div>

          <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 6px' }}>
            {result.exam_title}
          </h1>
          <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
            Mã phòng: <strong style={{ color: 'var(--text-primary)' }}>{result.exam_code}</strong> · Lượt thi #{result.attempt_number}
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

          <Divider style={{ margin: '22px 0' }} />

          {result.can_view_score ? (
            <Row gutter={[16, 16]} justify="center">
              <Col xs={24} sm={8}>
                <div
                  style={{
                    background: '#f8fafc',
                    borderRadius: 12,
                    border: '1px solid #e2e8f0',
                    padding: '16px 14px',
                  }}
                >
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 600 }}>
                    Điểm số đạt được
                  </div>
                  <div
                    style={{
                      fontSize: 32,
                      fontWeight: 800,
                      color: isViolated ? '#dc2626' : '#059669',
                      lineHeight: 1.15,
                    }}
                  >
                    {result.total_score !== null ? Number(result.total_score).toFixed(2) : '—'}
                    <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-muted)', marginLeft: 4 }}>
                      / {result.total_score_scale}
                    </span>
                  </div>
                </div>
              </Col>

              <Col xs={12} sm={8}>
                <div
                  style={{
                    background: '#f8fafc',
                    borderRadius: 12,
                    border: '1px solid #e2e8f0',
                    padding: '16px 14px',
                  }}
                >
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 600 }}>
                    Số câu trả lời đúng
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: '#2269eb', lineHeight: 1.15 }}>
                    {result.correct_count}
                    <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-muted)', marginLeft: 4 }}>
                      / {result.total_questions}
                    </span>
                  </div>
                </div>
              </Col>

              <Col xs={12} sm={8}>
                <div
                  style={{
                    background: '#f8fafc',
                    borderRadius: 12,
                    border: '1px solid #e2e8f0',
                    padding: '16px 14px',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}
                >
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 8, fontWeight: 600 }}>
                    Trạng thái bài nộp
                  </div>
                  <span
                    className={`app-pill ${
                      isViolated ? 'app-pill--red' : isAutoSubmitted ? 'app-pill--amber' : 'app-pill--green'
                    }`}
                    style={{ fontSize: 13.5, padding: '5px 14px' }}
                  >
                    <span className="app-pill-dot" />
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
        </div>
      </Card>

      {result.can_view_details ? (
        <div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              marginBottom: 16,
            }}
          >
            <div>
              <h2
                style={{
                  fontSize: 18,
                  fontWeight: 800,
                  color: 'var(--text-primary)',
                  margin: '0 0 4px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <FileTextOutlined style={{ color: '#2269eb' }} />
                Đáp án & Lời giải chi tiết
              </h2>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                {result.total_questions} câu hỏi · {result.correct_count} đúng · {wrongCount} sai
              </div>
            </div>

            <div className="filter-pills">
              {[
                { key: 'all', label: `Tất cả (${result.questions?.length || 0})` },
                { key: 'correct', label: `Câu đúng (${result.correct_count || 0})` },
                { key: 'wrong', label: `Câu sai (${wrongCount})` },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`filter-pill-btn${questionFilter === item.key ? ' is-active' : ''}`}
                  aria-pressed={questionFilter === item.key}
                  onClick={() => setQuestionFilter(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {filteredQuestions.length === 0 ? (
            <Card className="app-card">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Không có câu hỏi nào trong nhóm lọc này."
              />
            </Card>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {filteredQuestions.map((q, idx) => (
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
                    <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>
                      Câu {q.question_order || idx + 1}:{' '}
                      <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                        ({q.score_earned} / {q.max_score} điểm)
                      </span>
                    </div>

                    <Space size={8} wrap>
                      {q.is_correct ? (
                        <span className="app-pill app-pill--green">
                          <CheckCircleOutlined /> Đúng
                        </span>
                      ) : (
                        <span className="app-pill app-pill--red">
                          <CloseCircleOutlined /> Sai
                        </span>
                      )}
                      <button
                        type="button"
                        className="pill-btn pill-btn--amber"
                        onClick={() => {
                          setFeedbackError('');
                          setFeedbackModal({ visible: true, question: q, content: '' });
                        }}
                      >
                        <CommentOutlined /> Báo lỗi câu này
                      </button>
                    </Space>
                  </div>

                  <div style={{ fontSize: 15, color: 'var(--text-primary)', marginBottom: 14, lineHeight: 1.65 }}>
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
                            padding: '10px 14px',
                            borderRadius: 10,
                            background: bg,
                            border,
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                          }}
                        >
                          <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', fontSize: 14, color: 'var(--text-primary)' }}>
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
                    <div className="explanation-box" style={{ marginTop: 12 }}>
                      <div style={{ fontWeight: 700, color: '#2269eb', fontSize: 12.5, marginBottom: 2 }}>
                        Lời giải chi tiết:
                      </div>
                      <MathContent content={q.explanation} />
                    </div>
                  ) : null}
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : (
        <Card className="app-card" styles={{ body: { padding: 24, textAlign: 'center' } }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
            Đáp án chi tiết sẽ được mở sau khi ca thi chính thức kết thúc theo quy định của giáo viên.
          </div>
        </Card>
      )}

      <Modal
        title={
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)' }}>Báo lỗi câu hỏi</div>
            <div style={{ fontSize: 13, fontWeight: 400, color: 'var(--text-muted)', marginTop: 2 }}>
              {result.exam_title} · Câu {feedbackModal.question?.question_order || ''}
            </div>
          </div>
        }
        open={feedbackModal.visible}
        onCancel={() => {
          if (!sendingFeedback) {
            setFeedbackModal({ visible: false, question: null, content: '' });
            setFeedbackError('');
          }
        }}
        onOk={handleSendFeedback}
        confirmLoading={sendingFeedback}
        okText="Gửi giáo viên"
        cancelText="Hủy"
        width={560}
      >
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
          Nội dung báo lỗi / Thắc mắc <span style={{ color: '#dc2626' }}>*</span>
        </div>
        <Input.TextArea
          aria-label="Nội dung báo lỗi hoặc thắc mắc"
          rows={5}
          placeholder="Mô tả vấn đề bạn gặp hoặc câu hỏi cần giáo viên giải đáp..."
          value={feedbackModal.content}
          status={feedbackError ? 'error' : ''}
          onChange={(e) => {
            setFeedbackModal((prev) => ({ ...prev, content: e.target.value }));
            if (feedbackError) setFeedbackError('');
          }}
        />
        {feedbackError ? (
          <div style={{ color: '#dc2626', fontSize: 12, marginTop: 4 }}>{feedbackError}</div>
        ) : null}
      </Modal>
    </div>
  );
}
