import { useEffect, useState } from 'react';
import { Alert, Button, Col, Modal, Row, Space, Spin, Tooltip, message } from 'antd';
import api from '../api/client';
import MathContent from './MathContent';

let configRequest;
const fieldLabel = (field) => ({ content: 'Nội dung câu', explanation: 'Lời giải', difficulty: 'Mức Bloom' }[field] || `Phương án ${Number(field.slice(7)) + 1}`);
const fieldValue = (question, field) => field.startsWith('option_') ? question.options?.[Number(field.slice(7))]?.content ?? '' : question[field] ?? '';

export default function AiQuestionReview({ getQuestion, onApply }) {
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [review, setReview] = useState(null);
  const [original, setOriginal] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState([]);

  useEffect(() => {
    let active = true;
    configRequest ??= api.get('/teacher/ai-reviews/config').catch(() => ({ data: { enabled: false } }));
    void configRequest.then(({ data }) => { if (active) setEnabled(data.enabled); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!open || !review?.id || !['queued', 'processing'].includes(review.status)) return;
    const controller = new AbortController();
    const timer = { id: null };
    const poll = async () => {
      try {
        const { data } = await api.get(`/teacher/ai-reviews/${review.id}`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setReview(data);
        setError('');
        if (['queued', 'processing'].includes(data.status)) timer.id = setTimeout(poll, 3000);
      } catch {
        if (!controller.signal.aborted) {
          setError('Chưa nhận được kết quả AI. Bạn có thể đóng hộp thoại và tiếp tục sửa đề.');
          timer.id = setTimeout(poll, 5000);
        }
      }
    };
    timer.id = setTimeout(poll, 1000);
    return () => { controller.abort(); clearTimeout(timer.id); };
  }, [open, review?.id, review?.status]);

  const start = async () => {
    setOpen(true);
    setBusy(true);
    setError('');
    setReview(null);
    setAccepted([]);
    const selected = getQuestion();
    // Explicit allowlist: no original file, classroom, student, category, author or account metadata.
    const question = {
      content: selected.content || '', explanation: selected.explanation || '', difficulty: selected.difficulty || 'remember',
      options: (selected.options || []).map((option) => ({ label: option.label, content: option.content, is_correct: Boolean(option.is_correct) })),
    };
    setOriginal(structuredClone(question));
    try {
      const { data } = await api.post('/teacher/ai-reviews', { question });
      setReview(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể yêu cầu AI góp ý. Bạn vẫn có thể sửa và lưu thủ công.');
    } finally { setBusy(false); }
  };

  return <span onClick={(event) => event.stopPropagation()}>
    <Tooltip title={enabled ? 'Chỉ gửi câu này và các phương án dạng văn bản tới dịch vụ AI; không gửi ảnh hay tệp gốc.' : 'Trợ lý AI đang tắt; quản trị viên bật sau khi nghiệm thu ca tải.'}>
      <Button size="small" disabled={!enabled} onClick={() => { if (review) setOpen(true); else void start(); }}>Nhờ AI góp ý</Button>
    </Tooltip>
    <Modal title="AI góp ý câu đang chọn" open={open} width={960} onCancel={() => setOpen(false)} footer={<Space>
      <Button onClick={() => setOpen(false)}>Đóng, tiếp tục sửa đề</Button>
      <Button disabled={busy || ['queued', 'processing'].includes(review?.status)} onClick={() => void start()}>Rà lại câu hiện tại</Button>
    </Space>}>
      <Alert type="info" showIcon title="Giáo viên đối chiếu và chấp nhận từng sửa đổi. Các thay đổi được đưa vào bản nháp; hãy lưu đề sau khi kiểm tra." />
      {error && <Alert type="warning" title={error} style={{ marginTop: 12 }} />}
      {(busy || ['queued', 'processing'].includes(review?.status)) && <p role="status"><Spin size="small" /> Đang chờ trợ lý rà câu hỏi. Hàng đợi xử lý lần lượt từng câu.</p>}
      {review?.status === 'failed' && <Alert style={{ marginTop: 12 }} type="warning" title="AI chưa trả được kết quả hợp lệ. Bạn vẫn sửa và lưu đề thủ công; có thể yêu cầu rà lại." />}
      {review?.status === 'completed' && <>
        <p>Chi phí theo cấu hình: {(Number(review.actual_microusd || 0) / 1000000).toFixed(6)} USD · Thời gian xử lý và chờ: {Math.max(0, Math.round((new Date(review.completed_at) - new Date(review.created_at)) / 1000))} giây</p>
        <ul>{review.result.issues.map((issue, index) => <li key={index}>{issue}</li>)}</ul>
        {review.result.suggestions.map((suggestion) => <div key={suggestion.field} style={{ borderTop: '1px solid var(--border-color)', padding: '16px 0' }}>
          <strong>{fieldLabel(suggestion.field)}</strong><p>{suggestion.reason}</p>
          <Row gutter={[16, 12]}>
            <Col xs={24} md={12}><strong>Bản gốc</strong><MathContent content={fieldValue(original, suggestion.field)} /></Col>
            <Col xs={24} md={12}><strong>Đề xuất</strong><MathContent content={suggestion.value} /></Col>
          </Row>
          <Button style={{ marginTop: 8 }} disabled={accepted.includes(suggestion.field)} onClick={async () => {
            if (fieldValue(getQuestion(), suggestion.field) !== fieldValue(original, suggestion.field)) {
              message.warning('Trường này đã được sửa sau khi gửi AI. Hãy rà lại câu hiện tại để đối chiếu.');
              return;
            }
            if (onApply(suggestion.field, suggestion.value) === false) return;
            setAccepted((fields) => [...fields, suggestion.field]);
            try { await api.post(`/teacher/ai-reviews/${review.id}/feedback`, { field: suggestion.field }); }
            catch { message.info('Đã áp dụng vào bản nháp; chưa ghi nhận được số liệu chấp nhận gợi ý.'); }
          }}>{accepted.includes(suggestion.field) ? 'Đã áp dụng vào bản nháp' : 'Chấp nhận sửa đổi này'}</Button>
        </div>)}
        {!review.result.suggestions.length && <p>Không có sửa đổi được đề xuất. Giáo viên vẫn cần kiểm tra nội dung và đáp án.</p>}
      </>}
    </Modal>
  </span>;
}
