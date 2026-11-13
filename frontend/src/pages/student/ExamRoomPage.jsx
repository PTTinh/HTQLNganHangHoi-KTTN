import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card,
  Row,
  Col,
  Button,
  Radio,
  Space,
  Tag,
  Modal,
  Input,
  Spin,
  Typography,
  message,
  Alert,
  Divider,
} from 'antd';
import {
  ClockCircleOutlined,
  FlagOutlined,
  SendOutlined,
  CloudSyncOutlined,
  WarningOutlined,
  LockOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';

const { Title, Text } = Typography;

export default function ExamRoomPage() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const localDraftKey = `exam_draft_${examId}`;

  const [loading, setLoading] = useState(true);
  const [paper, setPaper] = useState(null);
  const [answers, setAnswers] = useState({}); // { [question_id]: selected_option_id }
  const [flags, setFlags] = useState({}); // { [question_id]: boolean }
  const answersRef = useRef({});
  const flagsRef = useRef({});
  const [currentQIndex, setCurrentQIndex] = useState(0);

  // Password modal state
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [accessPassword, setAccessPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Timer
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  // Auto-save sync status
  const [syncStatus, setSyncStatus] = useState('synced'); // 'synced', 'saving', 'error'
  const dirtyAnswersRef = useRef(new Set());
  const debounceTimerRef = useRef(null);
  const blurTimerRef = useRef(null);
  const timeoutSubmittingRef = useRef(false);

  useEffect(() => {
    if (!paper) return;
    let active = true;
    const refresh = async () => {
      try {
        const { data } = await api.get(`/student/attempts/${paper.attempt_id}`);
        if (!active) return;
        if (data.status !== 'in_progress') {
          localStorage.removeItem(localDraftKey);
          navigate(`/student/exam-result/${paper.attempt_id}`, { replace: true });
        } else {
          setRemainingSeconds(data.remaining_seconds);
        }
      } catch { /* Keep the local draft during a connection failure. */ }
    };
    const timer = setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [paper, localDraftKey, navigate]);

  // Anti-cheat
  const [violationCount, setViolationCount] = useState(0);
  const [maxWarnings, setMaxWarnings] = useState(3);
  const [warningModalOpen, setWarningModalOpen] = useState(false);
  const [warningModalText, setWarningModalText] = useState('');
  const lastViolationTimeRef = useRef(0);

  // Submit modal
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Anti-cheat listeners
  useEffect(() => {
    if (!paper) return;

    const recordViolation = async (type, details) => {
      const now = Date.now();
      // Debounce violation logs within 2 seconds to prevent multi-fire on single tab switch
      if (now - lastViolationTimeRef.current < 2000) return;
      lastViolationTimeRef.current = now;

      try {
        const res = await api.post(`/student/attempts/${paper.attempt_id}/cheat-log`, {
          violation_type: type,
          details,
        });

        const newCount = res.data.violation_count;
        setViolationCount(newCount);

        if (res.data.force_submitted) {
          localStorage.removeItem(localDraftKey);
          Modal.error({
            title: 'Bài thi bị đình chỉ!',
            content: res.data.message,
            okText: 'Xem kết quả',
            onOk: () => navigate(`/student/exam-result/${paper.attempt_id}`),
          });
        } else {
          setWarningModalText(res.data.message);
          setWarningModalOpen(true);
        }
      } catch (err) {
        if (err.response?.status === 403 && err.response?.data?.force_submitted) {
          localStorage.removeItem(localDraftKey);
          Modal.error({
            title: 'Bài thi bị đình chỉ!',
            content: err.response.data.message,
            okText: 'Xem kết quả',
            onOk: () => navigate(`/student/exam-result/${paper.attempt_id}`),
          });
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
        recordViolation('tab_switch', 'Thí sinh chuyển sang tab hoặc cửa sổ khác');
      }
    };

    const handleWindowBlur = () => {
      // Only penalize window blur if focus stays outside the window for > 3 seconds (avoids OS popups/IME false positives)
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
      blurTimerRef.current = setTimeout(() => {
        if (!document.hidden && !document.hasFocus()) {
          recordViolation('window_blur', 'Thí sinh rời tiêu điểm màn hình thi quá 3 giây');
        }
      }, 3000);
    };

    const handleWindowFocus = () => {
      if (blurTimerRef.current) {
        clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
    };

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        recordViolation('exit_fullscreen', 'Thí sinh thoát chế độ toàn màn hình');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [paper, localDraftKey, navigate]);

  // Timer countdown

  const initExam = useCallback(async (passwordAttempt = null) => {
    setLoading(true);
    setPasswordError('');
    try {
      const payload = passwordAttempt ? { access_password: passwordAttempt } : {};
      const res = await api.post(`/student/exams/${examId}/start`, payload);
      const data = res.data;
      setPasswordModalOpen(false);
      setPaper(data);
      setRemainingSeconds(data.remaining_seconds);
      setViolationCount(data.violation_count);
      setMaxWarnings(data.max_cheat_warnings);

      // Restore previously answered from server + merge any unsynced local draft for same attempt
      const initialAnswers = {};
      const initialFlags = {};
      (data.questions || []).forEach((q) => {
        if (q.selected_option_id) initialAnswers[q.question_id] = q.selected_option_id;
        if (q.is_flagged) initialFlags[q.question_id] = true;
      });

      try {
        const rawDraft = localStorage.getItem(localDraftKey);
        if (rawDraft) {
          const parsedDraft = JSON.parse(rawDraft);
          if (parsedDraft.attempt_id === data.attempt_id) {
            Object.assign(initialAnswers, parsedDraft.answers || {});
            Object.assign(initialFlags, parsedDraft.flags || {});
          }
        }
      } catch {}

      answersRef.current = initialAnswers;
      flagsRef.current = initialFlags;
      setAnswers(initialAnswers);
      setFlags(initialFlags);

      dirtyAnswersRef.current.clear();
      for (const q of data.questions || []) {
        if ((initialAnswers[q.question_id] ?? null) !== (q.selected_option_id ?? null)
          || Boolean(initialFlags[q.question_id]) !== Boolean(q.is_flagged)) {
          dirtyAnswersRef.current.add(q.question_id);
        }
      }
      if (dirtyAnswersRef.current.size > 0) {
        const restored = [...dirtyAnswersRef.current];
        setSyncStatus('saving');
        try {
          await api.put(`/student/attempts/${data.attempt_id}/sync-answers`, {
            answers: restored.map((id) => ({
              question_id: id,
              selected_option_id: initialAnswers[id] ?? null,
              is_flagged: Boolean(initialFlags[id]),
            })),
          });
          restored.forEach((id) => dirtyAnswersRef.current.delete(id));
          setSyncStatus('synced');
        } catch {
          setSyncStatus('error');
        }
      }

      // Request fullscreen
      try {
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } catch {}
    } catch (err) {
      const errors = err.response?.data?.errors;
      if (err.response?.status === 422 && errors?.access_password) {
        setPasswordModalOpen(true);
        if (passwordAttempt !== null) {
          setPasswordError(errors.access_password[0] || 'Mật khẩu phòng thi không chính xác.');
        }
      } else {
        message.error(err.response?.data?.message || 'Không thể bắt đầu làm bài.');
        navigate('/student/exams');
      }
    } finally {
      setLoading(false);
    }
  }, [examId, localDraftKey, navigate]);

  const persistLocalDraft = (nextAnswers, nextFlags) => {
    if (!paper) return;
    try {
      localStorage.setItem(
        localDraftKey,
        JSON.stringify({
          attempt_id: paper.attempt_id,
          answers: nextAnswers,
          flags: nextFlags,
          updated_at: Date.now(),
        })
      );
    } catch {}
  };

  const handleSelectOption = (questionId, optionId) => {
    const nextAnswers = { ...answersRef.current, [questionId]: optionId };
    answersRef.current = nextAnswers;
    setAnswers(nextAnswers);
    persistLocalDraft(nextAnswers, flagsRef.current);
    dirtyAnswersRef.current.add(questionId);
    triggerAutoSave();
  };

  const handleToggleFlag = (questionId) => {
    const nextFlags = { ...flagsRef.current, [questionId]: !flagsRef.current[questionId] };
    flagsRef.current = nextFlags;
    setFlags(nextFlags);
    persistLocalDraft(answersRef.current, nextFlags);
    dirtyAnswersRef.current.add(questionId);
    triggerAutoSave();
  };

  const triggerAutoSave = useCallback(() => {
    setSyncStatus('saving');
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    debounceTimerRef.current = setTimeout(async () => {
      if (!paper || dirtyAnswersRef.current.size === 0) return;

      const currentAnswers = answersRef.current;
      const currentFlags = flagsRef.current;
      const payload = Array.from(dirtyAnswersRef.current).map((qId) => ({
        question_id: Number(qId),
        selected_option_id: currentAnswers[qId] || null,
        is_flagged: Boolean(currentFlags[qId]),
      }));

      try {
        const res = await api.put(`/student/attempts/${paper.attempt_id}/sync-answers`, { answers: payload });
        payload.forEach((item) => {
          const id = item.question_id;
          if ((answersRef.current[id] ?? null) === item.selected_option_id
            && Boolean(flagsRef.current[id]) === item.is_flagged) {
            dirtyAnswersRef.current.delete(id);
          }
        });
        setSyncStatus(dirtyAnswersRef.current.size ? 'saving' : 'synced');
        if (typeof res.data?.remaining_seconds === 'number') {
          setRemainingSeconds(res.data.remaining_seconds);
        }
      } catch {
        setSyncStatus('error');
      }
    }, 2000); // 2s debounce using up-to-date refs
  }, [paper]);

  useEffect(() => {
    if (!paper) return;
    const timer = setInterval(() => {
      if (dirtyAnswersRef.current.size > 0) triggerAutoSave();
    }, 5000);
    return () => clearInterval(timer);
  }, [paper, triggerAutoSave]);

  const handleAutoSubmitTimeOut = useCallback(async () => {
    if (!paper || timeoutSubmittingRef.current) return;
    timeoutSubmittingRef.current = true;
    try {
      const { data } = await api.get(`/student/attempts/${paper.attempt_id}`);
      if (data.status !== 'in_progress') {
        localStorage.removeItem(localDraftKey);
        navigate(`/student/exam-result/${paper.attempt_id}`, { replace: true });
        return;
      }
      if (data.remaining_seconds > 0) {
        setRemainingSeconds(data.remaining_seconds);
        return;
      }
      message.warning('Hết thời gian làm bài! Hệ thống đang tự động nộp bài...');
      const currentAnswers = answersRef.current;
      const currentFlags = flagsRef.current;
      await api.post(`/student/attempts/${paper.attempt_id}/submit`, {
        answers: Object.entries(currentAnswers).map(([qId, optId]) => ({
          question_id: Number(qId),
          selected_option_id: optId,
          is_flagged: Boolean(currentFlags[qId]),
        })),
      });
      localStorage.removeItem(localDraftKey);
      navigate(`/student/exam-result/${paper.attempt_id}`);
    } catch {
      setSyncStatus('error');
      setRemainingSeconds(1);
    } finally {
      timeoutSubmittingRef.current = false;
    }
  }, [paper, localDraftKey, navigate]);

  useEffect(() => {
    const initialLoad = setTimeout(() => { void initExam(); }, 0);

    // Prevent text selection / right click
    const handleContextMenu = (e) => e.preventDefault();
    const handleCopyPaste = (e) => e.preventDefault();

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleCopyPaste);
    document.addEventListener('cut', handleCopyPaste);
    document.addEventListener('paste', handleCopyPaste);

    return () => {
      clearTimeout(initialLoad);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleCopyPaste);
      document.removeEventListener('cut', handleCopyPaste);
      document.removeEventListener('paste', handleCopyPaste);
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, [initExam]);
  useEffect(() => {
    if (!paper || loading) return;
    if (remainingSeconds <= 0) {
      const submission = setTimeout(() => { void handleAutoSubmitTimeOut(); }, 0);
      return () => clearTimeout(submission);
    }
    const timer = setTimeout(() => setRemainingSeconds((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(timer);
  }, [remainingSeconds, paper, loading, handleAutoSubmitTimeOut]);

  const handleFinalSubmit = async () => {
    setSubmitting(true);
    try {
      const currentAnswers = answersRef.current;
      const currentFlags = flagsRef.current;
      const payload = Object.entries(currentAnswers).map(([qId, optId]) => ({
        question_id: Number(qId),
        selected_option_id: optId,
        is_flagged: Boolean(currentFlags[qId]),
      }));

      await api.post(`/student/attempts/${paper.attempt_id}/submit`, { answers: payload });
      localStorage.removeItem(localDraftKey);
      message.success('Nộp bài thi thành công!');
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      navigate(`/student/exam-result/${paper.attempt_id}`);
    } catch (err) {
      message.error(err.response?.data?.message || 'Có lỗi xảy ra khi nộp bài.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div style={{ textAlign: 'center', padding: 80 }}><Spin size="large" /></div>;
  }

  if (passwordModalOpen && !paper) {
    return (
      <Modal
        title={
          <Space>
            <LockOutlined style={{ color: '#faad14' }} />
            <span>Nhập Mật khẩu Phòng thi</span>
          </Space>
        }
        open={true}
        onOk={() => initExam(accessPassword)}
        onCancel={() => navigate('/student/exams')}
        okText="Vào phòng thi"
        cancelText="Quay lại"
      >
        <p>Kỳ thi này được bảo vệ bằng mật khẩu. Vui lòng nhập mật khẩu do giáo viên cung cấp:</p>
        {passwordError && (
          <Alert type="error" showIcon message={passwordError} style={{ marginBottom: 12 }} />
        )}
        <Input.Password
          size="large"
          placeholder="Nhập mật khẩu phòng thi..."
          value={accessPassword}
          onChange={(e) => setAccessPassword(e.target.value)}
          onPressEnter={() => initExam(accessPassword)}
        />
      </Modal>
    );
  }

  const currentQ = paper?.questions?.[currentQIndex];
  const totalQ = paper?.questions?.length || 0;
  const answeredCount = Object.keys(answers).length;
  const unansweredCount = totalQ - answeredCount;

  // Format timer HH:MM:SS
  const formatTime = (sec) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${h > 0 ? String(h).padStart(2, '0') + ':' : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f0f2f5', padding: '16px 24px' }}>
      {/* Top Header Bar */}
      <Card
        size="small"
        style={{
          marginBottom: 16,
          boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
          borderRadius: 8,
          position: 'sticky',
          top: 8,
          zIndex: 100,
        }}
      >
        <Row align="middle" justify="space-between">
          <Col xs={24} md={10}>
            <Title level={4} style={{ margin: 0 }}>
              {paper?.exam_title}
            </Title>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Lượt thi #{paper?.attempt_number} | Mã phòng: <b>{paper?.exam_code}</b>
            </Text>
          </Col>

          <Col xs={24} md={14} style={{ textAlign: 'right', marginTop: 8 }}>
            <Space size="large" wrap>
              {/* Sync status */}
              <span style={{ fontSize: 13 }}>
                {syncStatus === 'synced' && (
                  <span style={{ color: '#52c41a' }}><CloudSyncOutlined /> Đã lưu</span>
                )}
                {syncStatus === 'saving' && (
                  <span style={{ color: '#fa8c16' }}><Spin size="small" /> Đang lưu...</span>
                )}
                {syncStatus === 'error' && (
                  <span style={{ color: '#ff4d4f' }}>Lỗi kết nối</span>
                )}
              </span>

              {/* Anti-cheat badge */}
              <Tag color={violationCount > 0 ? 'red' : 'blue'}>
                Vi phạm: {violationCount}/{maxWarnings}
              </Tag>

              {/* Countdown timer */}
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  background: remainingSeconds < 300 ? '#fff1f0' : '#e6f4ff',
                  color: remainingSeconds < 300 ? '#cf1322' : '#0958d9',
                  padding: '6px 14px',
                  borderRadius: 6,
                  fontWeight: 'bold',
                  fontSize: 18,
                  border: `1px solid ${remainingSeconds < 300 ? '#ffa39e' : '#91caff'}`,
                }}
              >
                <ClockCircleOutlined style={{ marginRight: 8 }} />
                {formatTime(remainingSeconds)}
              </div>

              {/* Submit button */}
              <Button
                type="primary"
                size="large"
                icon={<SendOutlined />}
                onClick={() => setSubmitModalOpen(true)}
                style={{ background: '#52c41a' }}
              >
                Nộp bài ({answeredCount}/{totalQ})
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Main Exam Area */}
      <Row gutter={16}>
        {/* Left: Active Question Display */}
        <Col xs={24} md={18}>
          {currentQ && (
            <Card
              style={{ minHeight: 460, borderRadius: 8 }}
              title={
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Space>
                    <span style={{ fontSize: 18, fontWeight: 'bold', color: '#1677ff' }}>
                      Câu {currentQ.question_order}
                    </span>
                    <Text type="secondary">/ {totalQ}</Text>
                  </Space>
                  <Button
                    icon={<FlagOutlined />}
                    type={flags[currentQ.question_id] ? 'primary' : 'default'}
                    danger={flags[currentQ.question_id]}
                    onClick={() => handleToggleFlag(currentQ.question_id)}
                  >
                    {flags[currentQ.question_id] ? 'Bỏ cờ xem lại' : 'Đánh dấu xem lại'}
                  </Button>
                </div>
              }
            >
              {/* Question Content */}
              <div style={{ fontSize: 16, marginBottom: 24, lineHeight: 1.8 }}>
                <MathContent content={currentQ.content} />
              </div>

              {/* Options Radio List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {currentQ.options.map((opt) => {
                  const isSelected = answers[currentQ.question_id] === opt.id;
                  return (
                    <div
                      key={opt.id}
                      onClick={() => handleSelectOption(currentQ.question_id, opt.id)}
                      style={{
                        padding: '12px 16px',
                        borderRadius: 8,
                        border: isSelected ? '2px solid #1677ff' : '1px solid #d9d9d9',
                        background: isSelected ? '#e6f4ff' : '#fff',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        transition: 'all 0.2s',
                      }}
                    >
                      <Radio
                        checked={isSelected}
                        style={{ marginRight: 12 }}
                      />
                      <b style={{ fontSize: 15, marginRight: 8 }}>{opt.display_label}.</b>
                      <div style={{ fontSize: 15, flex: 1 }}>
                        <MathContent content={opt.content} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Prev / Next buttons */}
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 32 }}>
                <Button
                  disabled={currentQIndex === 0}
                  onClick={() => setCurrentQIndex(currentQIndex - 1)}
                >
                  Câu trước
                </Button>
                <Button
                  type="primary"
                  disabled={currentQIndex === totalQ - 1}
                  onClick={() => setCurrentQIndex(currentQIndex + 1)}
                >
                  Câu tiếp theo
                </Button>
              </div>
            </Card>
          )}
        </Col>

        {/* Right: Question Palette Grid */}
        <Col xs={24} md={6}>
          <Card
            title="Danh sách câu hỏi"
            size="small"
            style={{ borderRadius: 8, position: 'sticky', top: 96 }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, maxHeight: 360, overflowY: 'auto', padding: 4 }}>
              {paper?.questions?.map((q, idx) => {
                const isAnswered = Boolean(answers[q.question_id]);
                const isFlagged = Boolean(flags[q.question_id]);
                const isCurrent = idx === currentQIndex;

                let bg = '#fafafa';
                let color = '#595959';
                let border = '1px solid #d9d9d9';

                if (isAnswered) {
                  bg = '#52c41a';
                  color = '#fff';
                  border = '1px solid #52c41a';
                }
                if (isFlagged) {
                  bg = '#faad14';
                  color = '#fff';
                  border = '1px solid #faad14';
                }
                if (isCurrent) {
                  border = '2px solid #1677ff';
                }

                return (
                  <button
                    key={q.question_id}
                    onClick={() => setCurrentQIndex(idx)}
                    style={{
                      height: 38,
                      borderRadius: 6,
                      background: bg,
                      color: color,
                      border: border,
                      fontWeight: 'bold',
                      fontSize: 14,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <Divider style={{ margin: '12px 0' }} />

            <div style={{ fontSize: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span style={{ width: 14, height: 14, background: '#52c41a', borderRadius: 3, display: 'inline-block' }} />
                <span>Đã trả lời ({answeredCount})</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span style={{ width: 14, height: 14, background: '#faad14', borderRadius: 3, display: 'inline-block' }} />
                <span>Đánh dấu xem lại ({Object.values(flags).filter(Boolean).length})</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 14, height: 14, background: '#fafafa', border: '1px solid #d9d9d9', borderRadius: 3, display: 'inline-block' }} />
                <span>Chưa trả lời ({unansweredCount})</span>
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      {/* Modal Anti-Cheat Warning */}
      <Modal
        title={
          <Space>
            <WarningOutlined style={{ color: '#ff4d4f', fontSize: 22 }} />
            <span style={{ color: '#cf1322', fontWeight: 'bold' }}>CẢNH BÁO VI PHẠM QUY CHẾ THI</span>
          </Space>
        }
        open={warningModalOpen}
        onOk={() => {
          setWarningModalOpen(false);
          // Try re-requesting fullscreen
          if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(() => {});
          }
        }}
        okText="Tôi cam kết quay lại bài thi ngay"
        cancelButtonProps={{ style: { display: 'none' } }}
        closable={false}
      >
        <p style={{ fontSize: 15, lineHeight: 1.6 }}>{warningModalText}</p>
        <Alert
          type="error"
          message={`Nếu bạn vi phạm quá ${maxWarnings} lần, bài thi sẽ bị hệ thống tự động thu hồi và đình chỉ ngay lập tức!`}
        />
      </Modal>

      {/* Modal Confirm Submit */}
      <Modal
        title="Xác nhận nộp bài thi"
        open={submitModalOpen}
        onOk={handleFinalSubmit}
        onCancel={() => setSubmitModalOpen(false)}
        confirmLoading={submitting}
        okText="Xác nhận nộp bài"
        cancelText="Tiếp tục làm bài"
      >
        <p>Bạn đã hoàn thành <b>{answeredCount} / {totalQ} câu hỏi</b>.</p>
        {unansweredCount > 0 ? (
          <Alert
            type="warning"
            showIcon
            message={`Chú ý: Bạn vẫn còn ${unansweredCount} câu hỏi chưa trả lời!`}
            description="Bạn có chắc chắn muốn nộp bài thi ngay bây giờ không?"
          />
        ) : (
          <p>Bạn đã trả lời đầy đủ tất cả câu hỏi. Chúc mừng bạn đã hoàn thành bài thi!</p>
        )}
      </Modal>
    </div>
  );
}
