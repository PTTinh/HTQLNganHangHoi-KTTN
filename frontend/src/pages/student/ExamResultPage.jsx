import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button,
  Card,
  Empty,
  Input,
  Modal,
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
} from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';
import PageHeader from '../../components/PageHeader';
import { useAuthStore } from '../../stores/authStore';
import { draftKeyFor } from '../../utils/examSession';
import { enterExamWithRules } from '../../utils/enterExam';
import { activityLabel, decisionLabel } from '../../utils/examActivity';

export default function ExamResultPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const userId = useAuthStore((state) => state.user?.id);
  const retainedDraft = useMemo(() => {
    try { return JSON.parse(localStorage.getItem(draftKeyFor(userId, attemptId))); }
    catch { return null; }
  }, [userId, attemptId]);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [missing, setMissing] = useState(false);
  const [questionFilter, setQuestionFilter] = useState('all');

  const [feedbackModal, setFeedbackModal] = useState({ visible: false, question: null, content: '' });
  const [feedbackError, setFeedbackError] = useState('');
  const [sendingFeedback, setSendingFeedback] = useState(false);

  const fetchResult = useCallback(async () => {
    setLoading(true);
    setError('');
    setMissing(false);
    setResult(null);
    try {
      const res = await api.get(`/student/attempts/${attemptId}/result`);
      setResult(res.data);
    } catch (err) {
      const notFound = err.response?.status === 404;
      setMissing(notFound);
      setError(notFound ? 'Không tìm thấy lượt thi này.' : 'Không thể tải kết quả bài thi. Vui lòng thử lại.');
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
              <div role="alert" style={{ fontWeight: 700 }}>{error}</div>
            </div>
          ) : (
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 14 }}>
              Không tìm thấy thông tin kết quả bài thi.
            </div>
          )}
          <Space wrap>
            <Button onClick={() => navigate('/student/exams')}>Quay về danh sách bài thi</Button>
            {!missing && <Button type="primary" icon={<ReloadOutlined />} onClick={fetchResult}>
              Thử lại
            </Button>}
          </Space>
        </Card>
      </div>
    );
  }

  const pendingQuestions = Object.keys({ ...retainedDraft?.pending, ...retainedDraft?.review });
  const receipt = <>
    {pendingQuestions.length > 0 && <div role="alert" className="soft-banner soft-banner--amber">
      <div>Còn {pendingQuestions.length} câu trên thiết bị chưa được xác nhận. Bản nháp được giữ để đối chiếu với giám thị.
        <details><summary>Xem các câu cần đối chiếu</summary>
          {pendingQuestions.map((id) => retainedDraft.order?.[id] ? 'Câu ' + retainedDraft.order[id] : 'Mã câu #' + id).join(', ')}
        </details>
      </div>
    </div>}
    {(result.intervention || result.violation_events?.length > 0) && <Card className="app-card" style={{ marginBottom: 16 }}
      title={result.intervention ? decisionLabel(result.intervention.action) : 'Nhật ký hoạt động phòng thi'}>
      {result.intervention && <>
        <p>Giám thị xử lý lúc {new Date(result.intervention.handled_at).toLocaleString('vi-VN')}.</p>
        <p>{result.intervention.reason || 'Lượt này chưa có lý do công khai được lưu.'}</p>
      </>}
      <p>Số cảnh báo được tính <strong>{result.violation_count}</strong></p>
      {result.violation_events?.length > 0 && <details><summary>Xem {result.violation_events.length} hoạt động gần nhất</summary>
        <ul>{result.violation_events.map((event, index) => <li key={index}>
          {new Date(event.detected_at).toLocaleString('vi-VN')} · {activityLabel(event.violation_type)} · {event.counted ? 'Tính cảnh báo' : 'Tham khảo'}
        </li>)}</ul></details>}
    </Card>}
  </>;

  if (result.status === 'cancelled') {
    return (
      <div className="student-page student-result">
        <PageHeader title={result.exam_title} subtitle={`Lượt ${result.attempt_number} · Đã hủy`} />
        {receipt}
        <Card className="app-card">
          <p role="status">Giáo viên đã hủy lượt thi này lúc {new Date(result.cancelled_at).toLocaleString('vi-VN')}. Lượt này được giữ trong lịch sử và không tính điểm.</p>
          {!result.can_take && !result.can_resume && <p>Chỉ có thể vào lượt mới khi kỳ thi còn mở, tài khoản còn quyền dự thi và còn lượt hợp lệ.</p>}
          <Space wrap>
            <Button onClick={() => navigate('/student/exams')}>Về danh sách kỳ thi</Button>
            {(result.can_take || result.can_resume) && <Button type="primary" onClick={() => enterExamWithRules({ ...result, id: result.exam_id, title: result.exam_title }, navigate)}>
              {result.can_resume ? 'Tiếp tục lượt đang làm' : 'Vào thi lại'}
            </Button>}
          </Space>
        </Card>
      </div>
    );
  }

  const isViolated = result.status === 'violated';
  const isAutoSubmitted = result.status === 'auto_submitted';
  const blankCount = result.questions?.filter(q => q.selected_option_id == null).length;
  const wrongCount = Math.max(0, (result.total_questions || 0) - (result.correct_count || 0) - (blankCount || 0));

  return (
    <div className="student-page student-result">
      <PageHeader
        title={result.exam_title || "Kết quả bài thi"}
        subtitle={[result.intervention ? decisionLabel(result.intervention.action) : isViolated ? "Đình chỉ" : "Đã nộp", "Lượt " + result.attempt_number, result.exam_code].filter(Boolean).join(" · ")}
        backText="Về danh sách kỳ thi"
        onBack={() => navigate('/student/exams')}
      />

      <div role="status" className="soft-banner soft-banner--green" style={{ marginBottom: 16 }}>
        <span>Mã lượt thi <strong>#{result.attempt_id}</strong> · Máy chủ xác nhận lúc {result.submitted_at ? new Date(result.submitted_at).toLocaleString('vi-VN') : 'đang xử lý'}</span>
      </div>
      {receipt}

      <Card
        className="app-card student-result-summary kttn-result"
        styles={{ body: { padding: 0 } }}
        style={{ marginBottom: 24, overflow: 'hidden' }}
      >
        <div className="kttn-result-body">
          {isViolated && !result.intervention ? (
            <div className="soft-banner soft-banner--red" style={{ marginTop: 18, textAlign: 'left' }}>
              <div style={{ fontWeight: 700, marginBottom: 2 }}>
                Bài thi đã được thu theo quyết định hoặc chính sách của kỳ thi.
              </div>
              <div style={{ fontSize: 13 }}>
                Hệ thống ghi nhận {result.violation_count} cảnh báo được tính theo quy chế của đề.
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

          {result.can_view_score ? (
            <dl className="kttn-result-stats">
              <div className="kttn-result-score">
                <dt>Điểm</dt><dd>{result.total_score != null ? Number(result.total_score).toLocaleString('vi-VN', { minimumFractionDigits: 2 }) : '—'}</dd>
                <span>Thang {result.total_score_scale}</span>
              </div>
              {result.can_view_details && <>
                <div><dt>Câu đúng</dt><dd className="kttn-text-success">{result.correct_count}</dd></div>
                <div><dt>Câu sai</dt><dd className="kttn-text-danger">{wrongCount}</dd></div>
                <div><dt>Bỏ trống</dt><dd>{blankCount ?? '—'}</dd></div>
              </>}
            </dl>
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
                <FileTextOutlined style={{ color: 'var(--brand-primary)' }} />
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
                    borderColor: q.is_correct ? 'var(--success-border)' : 'var(--danger-border)',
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

                      let bg = 'var(--bg-surface)';
                      let border = '1px solid var(--border-color)';
                      if (isSelected && isAnswer) {
                        bg = 'var(--success-soft)';
                        border = '1.5px solid var(--success)';
                      } else if (isSelected && !isAnswer) {
                        bg = 'var(--danger-soft)';
                        border = '1.5px solid var(--danger)';
                      } else if (isAnswer) {
                        bg = 'var(--success-soft)';
                        border = '1px solid var(--success-border)';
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
                      <div style={{ fontWeight: 700, color: 'var(--brand-primary)', fontSize: 12.5, marginBottom: 2 }}>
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
            {result.review_mode === 'after_closed'
              ? 'Bạn có thể xem đáp án khi kỳ thi kết thúc.'
              : result.can_view_score ? 'Kỳ thi này chỉ cho phép xem điểm.' : 'Kết quả bài thi được ẩn theo cài đặt của kỳ thi.'}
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
          Nội dung báo lỗi / Thắc mắc <span style={{ color: 'var(--danger)' }}>*</span>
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
          <div style={{ color: 'var(--danger)', fontSize: 12, marginTop: 4 }}>{feedbackError}</div>
        ) : null}
      </Modal>
    </div>
  );
}
