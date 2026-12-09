import { VisiblePassword } from '../auth/AccountSecurityFields';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Col,
  Drawer,
  Modal,
  Radio,
  Row,
  Space,
  Spin,
  message,
} from 'antd';
import {
  AppstoreOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloudSyncOutlined,
  ExclamationCircleOutlined,
  FlagOutlined,
  FullscreenOutlined,
  SendOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import { BrandMark } from '../../components/BrandLogo';
import ColorModeControl from '../../components/ColorModeControl';
import MathContent from '../../components/MathContent';
import QuestionPalette from '../../components/QuestionPalette';
import {
  exitAppFullscreen,
  getFullscreenElement,
  isFullscreenSupported,
  requestAppFullscreen,
} from '../../utils/fullscreen';

export default function ExamRoomPage() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const localDraftKey = `exam_draft_${examId}`;

  const [loading, setLoading] = useState(true);
  const [paper, setPaper] = useState(null);
  const [answers, setAnswers] = useState({});
  const [flags, setFlags] = useState({});
  const answersRef = useRef({});
  const flagsRef = useRef({});
  const [currentQIndex, setCurrentQIndex] = useState(0);

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [accessPassword, setAccessPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);

  const [remainingSeconds, setRemainingSeconds] = useState(0);

  const [syncStatus, setSyncStatus] = useState('synced');
  const [draftConflicts, setDraftConflicts] = useState({});
  const serverVersionsRef = useRef({});
  const pendingChangesRef = useRef({});
  const draftConflictsRef = useRef({});
  const syncInFlightRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const blurTimerRef = useRef(null);
  const submissionInProgressRef = useRef(false);
  const deadlineAtRef = useRef(null);

  const syncCountdownDeadline = useCallback((seconds) => {
    const safeSeconds = Math.max(0, Number(seconds) || 0);
    deadlineAtRef.current = Date.now() + safeSeconds * 1000;
    setRemainingSeconds(safeSeconds);
  }, []);

  const [violationCount, setViolationCount] = useState(0);
  const [maxWarnings, setMaxWarnings] = useState(3);
  const [warningModalOpen, setWarningModalOpen] = useState(false);
  const [warningModalText, setWarningModalText] = useState('');
  const lastViolationTimeRef = useRef(0);

  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const paletteTrigger = useRef(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const fullscreenSupported = isFullscreenSupported();
  const [fullscreen, setFullscreen] = useState(() => Boolean(getFullscreenElement()));
  const completedRef = useRef(false);
  const wasFullscreenRef = useRef(Boolean(getFullscreenElement()));
  const fullscreenTransitionUntilRef = useRef(0);

  useEffect(() => {
    // Allow initial fullscreen request triggered on the previous page to settle without false blur warnings.
    fullscreenTransitionUntilRef.current = Date.now() + 2000;
  }, []);

  const requestFullscreen = useCallback(async ({ silent = false } = {}) => {
    if (!isFullscreenSupported()) return false;
    if (getFullscreenElement()) {
      wasFullscreenRef.current = true;
      setFullscreen(true);
      return true;
    }

    fullscreenTransitionUntilRef.current = Date.now() + 2500;
    if (blurTimerRef.current) {
      clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }

    const entered = await requestAppFullscreen();
    if (entered || getFullscreenElement()) {
      wasFullscreenRef.current = true;
      setFullscreen(true);
      fullscreenTransitionUntilRef.current = Date.now() + 1500;
      window.focus?.();
      return true;
    }

    fullscreenTransitionUntilRef.current = Date.now() + 400;
    if (!silent) {
      message.info('Trình duyệt chưa cho phép toàn màn hình. Bạn có thể thử lại bằng nút bên trên.');
    }
    return false;
  }, []);

  useEffect(() => {
    if (paper) return undefined;
    const syncFullscreen = () => {
      const active = Boolean(getFullscreenElement());
      setFullscreen(active);
      wasFullscreenRef.current = active;
      if (active) {
        fullscreenTransitionUntilRef.current = Math.max(
          fullscreenTransitionUntilRef.current,
          Date.now() + 1500,
        );
      }
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
    };
  }, [paper]);

  useEffect(() => {
    if (!paper) return;
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const { data } = await api.get(`/student/attempts/${paper.attempt_id}`, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (data.status !== 'in_progress') {
          completedRef.current = true;
          localStorage.removeItem(localDraftKey);
          void exitAppFullscreen();
          navigate(`/student/exam-result/${paper.attempt_id}`, { replace: true });
        } else {
          syncCountdownDeadline(data.remaining_seconds);
          const nextAnswers = { ...answersRef.current };
          const nextFlags = { ...flagsRef.current };
          const updatedQuestions = (data.questions || []).filter((q) => {
            const qId = q.question_id;
            const serverVer = Number(q.sync_version ?? 0);
            const knownVer = Number(serverVersionsRef.current[qId] ?? 0);
            return !pendingChangesRef.current[qId] && serverVer > knownVer;
          });

          if (updatedQuestions.length > 0) {
            updatedQuestions.forEach((q) => {
              const qId = q.question_id;
              serverVersionsRef.current[qId] = Number(q.sync_version ?? 0);
              if (q.selected_option_id) {
                nextAnswers[qId] = q.selected_option_id;
              } else {
                delete nextAnswers[qId];
              }
              nextFlags[qId] = Boolean(q.is_flagged);
            });
            answersRef.current = nextAnswers;
            flagsRef.current = nextFlags;
            setAnswers(nextAnswers);
            setFlags(nextFlags);
          }
        }
      } catch {
        // Keep the local draft during a temporary connection issue.
      }
    };
    const timer = setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [paper, localDraftKey, navigate, syncCountdownDeadline]);

  useEffect(() => {
    if (!paper) return;

    const isInFullscreenTransition = () => Date.now() < fullscreenTransitionUntilRef.current;

    const clearPendingBlur = () => {
      if (blurTimerRef.current) {
        clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
    };

    const recordViolation = async (type, details) => {
      if (completedRef.current) return;
      const now = Date.now();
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
          completedRef.current = true;
          localStorage.removeItem(localDraftKey);
          Modal.error({
            title: 'Bài thi bị đình chỉ!',
            content: res.data.message,
            okText: 'Xem kết quả',
            onOk: () => {
              void exitAppFullscreen();
              navigate(`/student/exam-result/${paper.attempt_id}`);
            },
          });
        } else {
          setWarningModalText(res.data.message);
          setWarningModalOpen(true);
        }
      } catch (err) {
        if (err.response?.status === 403 && err.response?.data?.force_submitted) {
          completedRef.current = true;
          localStorage.removeItem(localDraftKey);
          Modal.error({
            title: 'Bài thi bị đình chỉ!',
            content: err.response.data.message,
            okText: 'Xem kết quả',
            onOk: () => {
              void exitAppFullscreen();
              navigate(`/student/exam-result/${paper.attempt_id}`);
            },
          });
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        clearPendingBlur();
        recordViolation('tab_switch', 'Thí sinh chuyển sang tab hoặc cửa sổ khác');
      }
    };

    const handleWindowBlur = () => {
      clearPendingBlur();
      if (completedRef.current || isInFullscreenTransition()) return;
      blurTimerRef.current = setTimeout(() => {
        if (
          !completedRef.current &&
          !isInFullscreenTransition() &&
          !document.hidden &&
          !document.hasFocus()
        ) {
          recordViolation('window_blur', 'Thí sinh rời tiêu điểm màn hình thi quá 3 giây');
        }
      }, 3000);
    };

    const handleFullscreenChange = () => {
      const active = Boolean(getFullscreenElement());
      setFullscreen(active);

      if (active) {
        wasFullscreenRef.current = true;
        fullscreenTransitionUntilRef.current = Math.max(
          fullscreenTransitionUntilRef.current,
          Date.now() + 1500,
        );
        clearPendingBlur();
        window.focus?.();
        return;
      }

      if (wasFullscreenRef.current && !isInFullscreenTransition() && !completedRef.current) {
        wasFullscreenRef.current = false;
        recordViolation('exit_fullscreen', 'Thí sinh thoát chế độ toàn màn hình');
      } else {
        wasFullscreenRef.current = false;
      }
    };

    const isEditableTarget = (target) =>
      target instanceof Element
      && Boolean(target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]'));

    const handleContextMenu = (e) => {
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
    };

    const handleCopyPaste = (e) => {
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
      recordViolation('copy_paste', 'Thí sinh thực hiện sao chép hoặc dán nội dung trong phòng thi');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', clearPendingBlur);
    document.addEventListener('pointerdown', clearPendingBlur, { passive: true });
    document.addEventListener('touchstart', clearPendingBlur, { passive: true });
    window.addEventListener('keydown', clearPendingBlur, { passive: true });
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleCopyPaste);
    document.addEventListener('cut', handleCopyPaste);
    document.addEventListener('paste', handleCopyPaste);

    return () => {
      clearPendingBlur();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', clearPendingBlur);
      document.removeEventListener('pointerdown', clearPendingBlur);
      document.removeEventListener('touchstart', clearPendingBlur);
      window.removeEventListener('keydown', clearPendingBlur);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleCopyPaste);
      document.removeEventListener('cut', handleCopyPaste);
      document.removeEventListener('paste', handleCopyPaste);
    };
  }, [paper, localDraftKey, navigate]);

  const initExam = useCallback(async (passwordAttempt = null) => {
    const isPasswordRetry = passwordAttempt !== null;
    if (isPasswordRetry) {
      setPasswordSubmitting(true);
    } else {
      setLoading(true);
    }
    setPasswordError('');

    try {
      const payload = passwordAttempt ? { access_password: passwordAttempt } : {};
      const res = await api.post(`/student/exams/${examId}/start`, payload);
      const data = res.data;

      setPasswordModalOpen(false);
      syncCountdownDeadline(data.remaining_seconds);
      setPaper(data);
      setViolationCount(data.violation_count);
      setMaxWarnings(data.max_cheat_warnings);

      const initialAnswers = {};
      const initialFlags = {};
      const initialVersions = {};
      (data.questions || []).forEach((q) => {
        const qId = q.question_id;
        const optId = q.selected_option_id ?? null;
        const isFlagged = Boolean(q.is_flagged);
        const version = Number(q.sync_version ?? 0);

        if (optId) initialAnswers[qId] = optId;
        if (isFlagged) initialFlags[qId] = true;
        initialVersions[qId] = version;
      });

      const restoredPending = {};
      const restoredConflicts = {};
      try {
        const draft = JSON.parse(localStorage.getItem(localDraftKey));
        if (draft?.attempt_id === data.attempt_id) {
          for (const q of data.questions || []) {
            const id = q.question_id;
            const savedOption = q.selected_option_id ?? null;
            const savedFlag = Boolean(q.is_flagged);
            const version = initialVersions[id];
            const legacy = !draft.pending;
            const change = legacy ? (draft.review?.[id] ?? {
              selected_option_id: draft.answers?.[id] ?? savedOption,
              is_flagged: draft.flags?.[id] ?? savedFlag,
            }) : (draft.pending[id] ?? draft.review?.[id]);
            if (!change) continue;

            const option = change.selected_option_id ?? null;
            const flagged = Boolean(change.is_flagged);
            if (option === savedOption && flagged === savedFlag) continue;
            if (option !== null && !q.options.some((item) => item.id === option)) continue;
            const matchesServer = legacy
              ? !q.has_saved_answer && savedOption === null && !savedFlag && version === 0
              : change.base_version === version;
            if (draft.review?.[id] || !matchesServer) {
              restoredConflicts[id] = { selected_option_id: option, is_flagged: flagged };
              continue;
            }

            if (option === null) delete initialAnswers[id];
            else initialAnswers[id] = option;
            initialFlags[id] = flagged;
            restoredPending[id] = { selected_option_id: option, is_flagged: flagged, base_version: version };
          }
        }
      } catch {
        // Ignore malformed localStorage drafts.
      }

      serverVersionsRef.current = initialVersions;
      pendingChangesRef.current = restoredPending;
      draftConflictsRef.current = restoredConflicts;
      setDraftConflicts(restoredConflicts);
      answersRef.current = initialAnswers;
      flagsRef.current = initialFlags;
      setAnswers(initialAnswers);
      setFlags(initialFlags);

      try {
        if (Object.keys(restoredPending).length || Object.keys(restoredConflicts).length) {
          localStorage.setItem(
            localDraftKey,
            JSON.stringify({ attempt_id: data.attempt_id, pending: restoredPending, review: restoredConflicts }),
          );
        } else {
          localStorage.removeItem(localDraftKey);
        }
      } catch {
        // Ignore storage errors.
      }

      setSyncStatus(Object.keys(restoredPending).length ? 'saving' : 'synced');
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
      setPasswordSubmitting(false);
    }
  }, [examId, localDraftKey, navigate, syncCountdownDeadline]);

  const persistLocalDraft = useCallback(() => {
    const attemptId = paper?.attempt_id;
    if (!attemptId) return;
    try {
      const pending = pendingChangesRef.current;
      const review = draftConflictsRef.current;
      if (Object.keys(pending).length || Object.keys(review).length) {
        localStorage.setItem(
          localDraftKey,
          JSON.stringify({
            attempt_id: attemptId,
            pending,
            review,
            updated_at: Date.now(),
          }),
        );
      } else {
        localStorage.removeItem(localDraftKey);
      }
    } catch {
      // Ignore quota errors.
    }
  }, [paper, localDraftKey]);

  const getPendingAnswers = useCallback(() => (
    Object.entries(pendingChangesRef.current).map(([id, change]) => ({ question_id: Number(id), ...change }))
  ), []);

  const applyAnswerConflicts = useCallback((conflicts) => {
    if (!conflicts.length) return;
    const nextAnswers = { ...answersRef.current };
    const nextFlags = { ...flagsRef.current };
    const nextConflicts = { ...draftConflictsRef.current };
    for (const conflict of conflicts) {
      const id = Number(conflict.question_id);
      const pending = pendingChangesRef.current[id];
      if (pending) nextConflicts[id] = pending;
      serverVersionsRef.current[id] = Number(conflict.sync_version);
      if (conflict.selected_option_id === null) delete nextAnswers[id];
      else nextAnswers[id] = conflict.selected_option_id;
      nextFlags[id] = Boolean(conflict.is_flagged);
      delete pendingChangesRef.current[id];
    }
    answersRef.current = nextAnswers;
    flagsRef.current = nextFlags;
    setAnswers(nextAnswers);
    setFlags(nextFlags);
    draftConflictsRef.current = nextConflicts;
    setDraftConflicts(nextConflicts);
    persistLocalDraft();
  }, [persistLocalDraft]);

  const triggerAutoSave = useCallback(() => {
    if (!paper || loading || submissionInProgressRef.current || completedRef.current) return;
    setSyncStatus('saving');
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    debounceTimerRef.current = setTimeout(() => {
      if (syncInFlightRef.current || submissionInProgressRef.current || completedRef.current) return;
      const payload = getPendingAnswers();
      if (!payload.length) return;

      syncInFlightRef.current = api.put(`/student/attempts/${paper.attempt_id}/sync-answers`, { answers: payload })
        .then(({ data }) => {
          if (completedRef.current) return true;
          for (const item of payload) {
            const id = item.question_id;
            const version = data.versions?.[id];
            if (typeof version !== 'number') continue;

            serverVersionsRef.current[id] = version;
            const pending = pendingChangesRef.current[id];
            if (!pending) continue;
            if (pending.selected_option_id === item.selected_option_id && pending.is_flagged === item.is_flagged) {
              delete pendingChangesRef.current[id];
            } else {
              pending.base_version = version;
            }
          }

          if (data.conflicts?.length) {
            applyAnswerConflicts(data.conflicts);
            message.warning('Một số đáp án đã thay đổi trên máy chủ. Vui lòng kiểm tra lại trước khi nộp.');
          }
          persistLocalDraft();
          setSyncStatus(Object.keys(pendingChangesRef.current).length ? 'saving' : 'synced');
          if (typeof data.remaining_seconds === 'number') syncCountdownDeadline(data.remaining_seconds);
          return !data.conflicts?.length;
        })
        .catch(() => {
          setSyncStatus('error');
          return true;
        })
        .finally(() => { syncInFlightRef.current = null; });
    }, 2000);
  }, [paper, loading, getPendingAnswers, applyAnswerConflicts, persistLocalDraft, syncCountdownDeadline]);

  const dismissDraftConflict = useCallback((questionId) => {
    if (!draftConflictsRef.current[questionId]) return;
    const review = { ...draftConflictsRef.current };
    delete review[questionId];
    draftConflictsRef.current = review;
    setDraftConflicts(review);
    persistLocalDraft();
  }, [persistLocalDraft]);

  const updateAnswer = useCallback((questionId, optionId, flagged) => {
    if (submissionInProgressRef.current || completedRef.current) return;
    const nextAnswers = { ...answersRef.current };
    if (optionId === null) delete nextAnswers[questionId];
    else nextAnswers[questionId] = optionId;
    const nextFlags = { ...flagsRef.current, [questionId]: flagged };
    answersRef.current = nextAnswers;
    flagsRef.current = nextFlags;
    setAnswers(nextAnswers);
    setFlags(nextFlags);
    pendingChangesRef.current[questionId] = {
      selected_option_id: optionId ?? null,
      is_flagged: flagged,
      base_version: pendingChangesRef.current[questionId]?.base_version ?? serverVersionsRef.current[questionId] ?? 0,
    };
    dismissDraftConflict(questionId);
    persistLocalDraft();
    triggerAutoSave();
  }, [dismissDraftConflict, persistLocalDraft, triggerAutoSave]);

  const handleSelectOption = useCallback((questionId, optionId) => {
    updateAnswer(questionId, optionId, Boolean(flagsRef.current[questionId]));
  }, [updateAnswer]);

  const handleToggleFlag = useCallback((questionId) => {
    updateAnswer(questionId, answersRef.current[questionId] ?? null, !flagsRef.current[questionId]);
  }, [updateAnswer]);

  useEffect(() => {
    if (!paper || loading || submitting || warningModalOpen || submitModalOpen || paletteOpen) return;
    const handleKeyDown = (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.repeat) return;
      if (
        event.target instanceof Element
        && event.target.closest('input:not([type="radio"]), textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"], [aria-haspopup="menu"]')
      ) {
        return;
      }
      const question = paper.questions[currentQIndex];
      if (!question) return;
      const key = event.key.toLowerCase();
      const optionCount = question.options?.length || 0;
      if (key === 'arrowleft' || key === 'arrowright') {
        if (event.target instanceof HTMLInputElement && event.target.type === 'radio') return;
        event.preventDefault();
        setCurrentQIndex((index) =>
          Math.max(0, Math.min(paper.questions.length - 1, index + (key === 'arrowright' ? 1 : -1))),
        );
      } else if (key === 'g' || (key === 'f' && optionCount < 6)) {
        event.preventDefault();
        handleToggleFlag(question.question_id);
      } else {
        const optionIndex = /^[1-6]$/.test(key)
          ? Number(key) - 1
          : ['a', 'b', 'c', 'd', 'e', 'f'].indexOf(key);
        const option = question.options[optionIndex];
        if (option) {
          event.preventDefault();
          handleSelectOption(question.question_id, option.id);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [paper, loading, submitting, warningModalOpen, submitModalOpen, paletteOpen, currentQIndex, handleSelectOption, handleToggleFlag]);

  useEffect(() => {
    if (!paper || loading) return;
    const savePending = () => {
      if (Object.keys(pendingChangesRef.current).length) triggerAutoSave();
    };
    const initialSave = setTimeout(savePending, 0);
    const timer = setInterval(() => {
      savePending();
    }, 5000);
    return () => {
      clearTimeout(initialSave);
      clearInterval(timer);
    };
  }, [paper, loading, triggerAutoSave]);

  const handleAutoSubmitTimeOut = useCallback(async () => {
    if (!paper || submissionInProgressRef.current || completedRef.current) return;
    submissionInProgressRef.current = true;
    clearTimeout(debounceTimerRef.current);
    try {
      const { data } = await api.get(`/student/attempts/${paper.attempt_id}`);
      if (data.status !== 'in_progress') {
        completedRef.current = true;
        localStorage.removeItem(localDraftKey);
        void exitAppFullscreen();
        navigate(`/student/exam-result/${paper.attempt_id}`, { replace: true });
        return;
      }
      if (data.remaining_seconds > 0) {
        syncCountdownDeadline(data.remaining_seconds);
        return;
      }
      message.warning('Hết thời gian làm bài! Hệ thống đang tự động nộp bài...');
      await syncInFlightRef.current;
      await api.post(`/student/attempts/${paper.attempt_id}/submit`, {
        answers: getPendingAnswers(),
      });
      completedRef.current = true;
      localStorage.removeItem(localDraftKey);
      void exitAppFullscreen();
      navigate(`/student/exam-result/${paper.attempt_id}`);
    } catch (error) {
      applyAnswerConflicts(error.response?.data?.conflicts ?? []);
      setSyncStatus('error');
      syncCountdownDeadline(1);
    } finally {
      submissionInProgressRef.current = false;
    }
  }, [paper, localDraftKey, navigate, getPendingAnswers, applyAnswerConflicts, syncCountdownDeadline]);

  useEffect(() => {
    const initialLoad = setTimeout(() => {
      void initExam();
    }, 0);

    return () => {
      clearTimeout(initialLoad);
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, [initExam]);

  useEffect(() => {
    if (!paper || loading) return undefined;
    const tick = () => {
      if (deadlineAtRef.current === null || completedRef.current) return;
      const nextSeconds = Math.max(0, Math.ceil((deadlineAtRef.current - Date.now()) / 1000));
      setRemainingSeconds(nextSeconds);
      if (nextSeconds <= 0) {
        void handleAutoSubmitTimeOut();
      }
    };
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [paper, loading, handleAutoSubmitTimeOut]);

  const handleFinalSubmit = async () => {
    if (!paper || submissionInProgressRef.current || completedRef.current) return;
    submissionInProgressRef.current = true;
    clearTimeout(debounceTimerRef.current);
    setSubmitting(true);
    try {
      if ((await syncInFlightRef.current) === false) {
        setSubmitModalOpen(false);
        return;
      }
      await api.post(`/student/attempts/${paper.attempt_id}/submit`, { answers: getPendingAnswers() });
      completedRef.current = true;
      localStorage.removeItem(localDraftKey);
      message.success('Nộp bài thi thành công!');
      await exitAppFullscreen();
      navigate(`/student/exam-result/${paper.attempt_id}`);
    } catch (err) {
      if (err.response?.status === 409) {
        applyAnswerConflicts(err.response.data?.conflicts ?? []);
        setSyncStatus(Object.keys(pendingChangesRef.current).length ? 'saving' : 'synced');
        setSubmitModalOpen(false);
      }
      message.error(err.response?.data?.message || 'Có lỗi xảy ra khi nộp bài.');
    } finally {
      submissionInProgressRef.current = false;
      if (!completedRef.current && (deadlineAtRef.current === null || deadlineAtRef.current <= Date.now())) {
        syncCountdownDeadline(1);
      }
      setSubmitting(false);
    }
  };

  if (loading && !passwordModalOpen) {
    return (
      <div
        className="exam-room"
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
        }}
      >
        <Spin size="large" />
        <div style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
          Đang khởi tạo phòng thi...
        </div>
      </div>
    );
  }

  if (passwordModalOpen && !paper) {
    return (
      <div className="exam-room" style={{ minHeight: '100vh' }}>
        <Modal
          centered
          className="kttn-exam-password"
          title="Nhập mật khẩu kỳ thi"
          open={true}
          onOk={() => {
            if (accessPassword.trim()) {
              void requestFullscreen({ silent: true });
            }
            void initExam(accessPassword);
          }}
          onCancel={() => navigate('/student/exams')}
          confirmLoading={passwordSubmitting}
          okText="Vào phòng thi"
          cancelText="Hủy"
          width={520}
        >
          <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 14 }}>
            {location.state?.examTitle ? `Kỳ thi “${location.state.examTitle}”` : 'Kỳ thi này'} được bảo vệ bằng mật khẩu. Vui lòng nhập mật khẩu do giáo viên cung cấp.
          </div>
          {passwordError ? (
            <div role="alert" id="exam-password-error" className="soft-banner soft-banner--red" style={{ marginBottom: 12, padding: '8px 12px', fontSize: 13 }}>
              {passwordError}
            </div>
          ) : null}
          <label htmlFor="exam-password">Mật khẩu</label>
          <VisiblePassword id="exam-password" aria-describedby={passwordError ? "exam-password-error" : undefined}
            size="large"
            value={accessPassword}
            onChange={(e) => {
              setAccessPassword(e.target.value);
              if (passwordError) setPasswordError('');
            }}
            onPressEnter={() => {
              if (accessPassword.trim()) {
                void requestFullscreen({ silent: true });
              }
              void initExam(accessPassword);
            }}
          />
        </Modal>
      </div>
    );
  }

  const currentQ = paper?.questions?.[currentQIndex];
  const needsReview = Object.keys(draftConflicts).length > 0 && syncStatus === 'synced';
  const currentDraftConflict = draftConflicts[currentQ?.question_id];
  const firstDraftConflictIndex = paper?.questions?.findIndex((q) => draftConflicts[q.question_id]) ?? -1;
  const totalQ = paper?.questions?.length || 0;
  const answeredCount = Object.keys(answers).filter((k) => Boolean(answers[k])).length;
  const flaggedCount = Object.keys(flags).filter((k) => Boolean(flags[k])).length;
  const unansweredCount = totalQ - answeredCount;
  const isCriticalTime = remainingSeconds < 300;

  const formatTime = (sec) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${h > 0 ? `${String(h).padStart(2, '0')}:` : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="exam-room student-exam-room">
      <Card
        className="app-card exam-topbar"
        styles={{ body: { padding: '14px 20px' } }}
        style={{
          marginBottom: 18,
          position: 'sticky',
          top: 0,
          zIndex: 100,
          boxShadow: '0 6px 20px rgba(16, 34, 61, 0.08)',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <BrandMark size={36} />
            <div style={{ minWidth: 0 }}>
              <div
                className="exam-title"
                title={paper?.exam_title}
                style={{ fontSize: 17.5, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}
              >
                {paper?.exam_title}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                Lượt thi #{paper?.attempt_number} · Mã phòng:{' '}
                <strong style={{ color: 'var(--text-primary)' }}>{paper?.exam_code}</strong>
              </div>
            </div>
          </div>

          <Space className="exam-topbar-actions" size={10} wrap>
            <ColorModeControl />
            <span
              role="status"
              className={`app-pill ${
                needsReview ? 'app-pill--amber' : syncStatus === 'synced'
                  ? 'app-pill--green'
                  : syncStatus === 'saving'
                    ? 'app-pill--amber'
                    : 'app-pill--red'
              }`}
            >
              {needsReview ? <><ExclamationCircleOutlined /> Cần đối chiếu đáp án</> : syncStatus === 'synced' ? (
                <>
                  <CheckCircleOutlined /> Đã lưu
                </>
              ) : syncStatus === 'saving' ? (
                <>
                  <CloudSyncOutlined spin /> Đang lưu...
                </>
              ) : (
                <>
                  <ExclamationCircleOutlined /> Lỗi kết nối
                </>
              )}
            </span>

            <span className={`app-pill ${violationCount > 0 ? 'app-pill--red' : 'app-pill--slate'}`}>
              <span className="app-pill-dot" />
              Vi phạm: {violationCount}/{maxWarnings}
            </span>

            <div
              role="timer"
              aria-label="Thời gian làm bài còn lại"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: isCriticalTime ? 'var(--danger-soft)' : 'var(--brand-soft)',
                color: isCriticalTime ? 'var(--danger)' : 'var(--brand-primary)',
                padding: '6px 14px',
                borderRadius: 10,
                fontWeight: 800,
                fontSize: 18,
                fontVariantNumeric: 'tabular-nums',
                border: `1px solid ${isCriticalTime ? 'var(--danger-border)' : 'var(--brand-border)'}`,
              }}
            >
              <ClockCircleOutlined />
              {formatTime(remainingSeconds)}
            </div>

            <Button
              type="primary"
              size="large"
              icon={<SendOutlined />}
              onClick={() => setSubmitModalOpen(true)}
              className="student-exam-submit"
            >
              Nộp bài <span className="exam-submit-count">({answeredCount}/{totalQ})</span>
            </Button>
          </Space>
        </div>
      </Card>

      {!fullscreen && fullscreenSupported ? (
        <div
          className="soft-banner soft-banner--blue"
          style={{
            marginBottom: 16,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <span>Bật chế độ toàn màn hình để tập trung làm bài thi và tránh ghi nhận thoát màn hình.</span>
          <Button
            aria-label="Bật toàn màn hình"
            icon={<FullscreenOutlined />}
            onClick={() => void requestFullscreen()}
          >
            Bật toàn màn hình
          </Button>
        </div>
      ) : !fullscreenSupported ? (
        <div className="soft-banner soft-banner--blue" style={{ marginBottom: 16, fontSize: 13 }}>
          <span>Thiết bị này không hỗ trợ toàn màn hình trình duyệt. Vui lòng giữ nguyên tab làm bài và không chuyển sang ứng dụng khác.</span>
        </div>
      ) : null}

      {firstDraftConflictIndex >= 0 && (
        <Alert
          type="warning"
          showIcon
          title="Một số lựa chọn trong bản nháp khác với đáp án đã lưu."
          action={<Button onClick={() => setCurrentQIndex(firstDraftConflictIndex)}>Xem câu cần kiểm tra</Button>}
          style={{ marginBottom: 16 }}
        />
      )}

      <Row gutter={[20, 20]}>
        <Col xs={24} lg={16}>
          {currentQ ? (
            <Card className="app-card exam-question-card" styles={{ body: { padding: 24 } }}>
              <div
                className="exam-question-heading"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  paddingBottom: 16,
                  borderBottom: '1px solid var(--border-subtle)',
                  marginBottom: 20,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    className="app-pill app-pill--blue"
                    style={{ fontSize: 14, fontWeight: 700, padding: '4px 12px' }}
                  >
                    Câu {currentQ.question_order} / {totalQ}
                  </span>
                </div>

                <Button
                  icon={<FlagOutlined />}
                  aria-pressed={Boolean(flags[currentQ.question_id])}
                  type={flags[currentQ.question_id] ? 'primary' : 'default'}
                  style={
                    flags[currentQ.question_id]
                      ? { background: 'var(--warning-soft)', borderColor: 'var(--warning)', color: 'var(--warning)', fontWeight: 600 }
                      : { fontWeight: 600 }
                  }
                  onClick={() => handleToggleFlag(currentQ.question_id)}
                >
                  {flags[currentQ.question_id] ? 'Đang cắm cờ xem lại' : 'Đánh dấu xem lại'}
                </Button>
              </div>

              <div style={{ fontSize: 16, color: 'var(--text-primary)', lineHeight: 1.75, marginBottom: 24 }}>
                <MathContent content={currentQ.content} />
              </div>

              {currentDraftConflict && (
                <Alert
                  type="warning"
                  title={`Bản nháp: ${currentQ.options.find((option) => option.id === currentDraftConflict.selected_option_id)?.display_label ?? 'Chưa chọn đáp án'}${currentDraftConflict.is_flagged ? ', có đánh dấu xem lại' : ''}`}
                  action={(
                    <Space wrap>
                      <Button onClick={() => updateAnswer(currentQ.question_id, currentDraftConflict.selected_option_id, currentDraftConflict.is_flagged)}>
                        Dùng bản nháp
                      </Button>
                      <Button onClick={() => dismissDraftConflict(currentQ.question_id)}>Giữ đáp án đã lưu</Button>
                    </Space>
                  )}
                  style={{ marginBottom: 16 }}
                />
              )}

              <div role="radiogroup" aria-label={`Đáp án câu ${currentQ.question_order}`} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {currentQ.options.map((opt) => {
                  const isSelected = answers[currentQ.question_id] === opt.id;
                  return (
                    <div
                      key={opt.id}
                      className={`exam-option${isSelected ? ' is-selected' : ''}`}
                      onClick={event => {
                        if (!event.target.closest('label, input')) handleSelectOption(currentQ.question_id, opt.id);
                      }}
                    >
                      <Radio
                        name={`question-${currentQ.question_id}`}
                        checked={isSelected}
                        aria-labelledby={`option-label-${opt.id} option-content-${opt.id}`}
                        onChange={() => handleSelectOption(currentQ.question_id, opt.id)}
                      />
                      <span id={`option-label-${opt.id}`} style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-primary)', minWidth: 22 }}>
                        {opt.display_label}.
                      </span>
                      <div id={`option-content-${opt.id}`} className="exam-option-content">
                        <MathContent content={opt.content} />
                      </div>
                      {isSelected ? <span className="app-pill app-pill--blue">Đã chọn</span> : null}
                    </div>
                  );
                })}
              </div>

              <div
                className="exam-question-navigation"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: 28,
                  paddingTop: 18,
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <Button
                  icon={<ArrowLeftOutlined />}
                  disabled={currentQIndex === 0}
                  onClick={() => setCurrentQIndex((i) => i - 1)}
                >
                  Câu trước
                </Button>
                <Button
                  type="primary"
                  icon={<ArrowRightOutlined />}
                  iconPlacement="end"
                  disabled={currentQIndex === totalQ - 1}
                  onClick={() => setCurrentQIndex((i) => i + 1)}
                >
                  Câu tiếp theo
                </Button>
              </div>
            </Card>
          ) : null}

          <div
            className="soft-banner soft-banner--blue"
            style={{ marginTop: 14, fontSize: 12.5, lineHeight: 1.6 }}
          >
            <div>
              <strong>Lưu ý làm bài:</strong> Đáp án được tự động đồng bộ lên máy chủ. Vui lòng không chuyển tab hoặc thoát chế độ toàn màn hình.
            </div>
            <div>Phím tắt: Mũi tên trái/phải để chuyển câu · Phím A–F hoặc 1–6 để chọn đáp án · Phím F (hoặc G với câu 6 phương án) để đánh dấu xem lại.</div>
          </div>
        </Col>

        <Col xs={24} lg={8} className="exam-palette-desktop">
          <Card
            className="app-card student-exam-palette"
            title="Danh sách câu hỏi"
            extra={
              <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
                {answeredCount}/{totalQ} câu
              </span>
            }
            style={{ position: 'sticky', top: 108 }}
          >
            {flaggedCount > 0 ? (
              <div style={{ fontSize: 12, color: 'var(--warning)', marginBottom: 10, fontWeight: 600 }}>
                Đang cắm cờ xem lại: {flaggedCount} câu
              </div>
            ) : null}
            <QuestionPalette
              questions={paper?.questions || []}
              answers={answers}
              flags={flags}
              currentIndex={currentQIndex}
              onSelect={setCurrentQIndex}
            />
          </Card>
        </Col>
      </Row>

      <div className="exam-palette-bar">
        <span>
          Đã làm <strong>{answeredCount}/{totalQ}</strong> câu
        </span>
        <Button ref={paletteTrigger} icon={<AppstoreOutlined />} onClick={() => setPaletteOpen(true)}>
          Danh sách câu hỏi
        </Button>
      </div>

      <Drawer
        title="Danh sách câu hỏi"
        placement="bottom"
        size="min(70dvh, 560px)"
        open={paletteOpen}
        afterOpenChange={open => { if (!open) paletteTrigger.current?.focus(); }}
        onClose={() => setPaletteOpen(false)}
      >
        <QuestionPalette
          questions={paper?.questions || []}
          answers={answers}
          flags={flags}
          currentIndex={currentQIndex}
          onSelect={(index) => {
            setCurrentQIndex(index);
            setPaletteOpen(false);
          }}
        />
      </Drawer>

      <Modal
        title={
          <Space>
            <WarningOutlined style={{ color: 'var(--danger)', fontSize: 20 }} />
            <span style={{ color: 'var(--danger)', fontWeight: 700 }}>CẢNH BÁO VI PHẠM QUY CHẾ THI</span>
          </Space>
        }
        open={warningModalOpen}
        onOk={() => {
          setWarningModalOpen(false);
          void requestFullscreen({ silent: true });
        }}
        okText="Tôi cam kết quay lại bài thi ngay"
        cancelButtonProps={{ style: { display: 'none' } }}
        closable={false}
        width={620}
      >
        <div style={{ fontSize: 15, color: 'var(--text-primary)', lineHeight: 1.6, marginBottom: 14 }}>
          {warningModalText}
        </div>
        <div className="soft-banner soft-banner--red" style={{ fontSize: 13.5 }}>
          Nếu bạn vi phạm quá <strong>{maxWarnings}</strong> lần, bài thi sẽ bị hệ thống tự động thu hồi và đình chỉ ngay lập tức!
        </div>
      </Modal>

      <Modal
        title="Xác nhận nộp bài thi"
        open={submitModalOpen}
        onOk={handleFinalSubmit}
        onCancel={() => {
          if (!submitting) setSubmitModalOpen(false);
        }}
        confirmLoading={submitting}
        okText="Xác nhận nộp bài"
        cancelText="Tiếp tục làm bài"
        width={560}
      >
        <div style={{ fontSize: 15, color: 'var(--text-primary)', marginBottom: 14 }}>
          Bạn đã hoàn thành <strong>{answeredCount} / {totalQ} câu hỏi</strong>.
        </div>
        {firstDraftConflictIndex >= 0 && (
          <Alert
            type="warning"
            title="Các lựa chọn trong bản nháp chưa được xác nhận sẽ giữ theo đáp án đã lưu."
            style={{ marginBottom: 14 }}
          />
        )}
        {unansweredCount > 0 ? (
          <div className="soft-banner soft-banner--amber">
            <div style={{ fontWeight: 700, marginBottom: 4 }}>
              Chú ý: Bạn vẫn còn {unansweredCount} câu hỏi chưa trả lời!
            </div>
            <div style={{ fontSize: 13.5 }}>
              Bạn có chắc chắn muốn nộp bài thi ngay bây giờ không? Sau khi nộp sẽ không thể chỉnh sửa lại.
            </div>
          </div>
        ) : (
          <div className="soft-banner soft-banner--green">
            Bạn đã trả lời đầy đủ tất cả câu hỏi. Bạn có chắc chắn muốn nộp bài thi ngay bây giờ?
          </div>
        )}
      </Modal>
    </div>
  );
}
