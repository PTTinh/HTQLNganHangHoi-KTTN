import { VisiblePassword } from '../auth/AccountSecurityFields';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Col,
  Drawer,
  Input,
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
  SendOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import { acknowledgeAnswers, buildAttemptDraft, draftKeyFor, getWriteSessionId } from '../../utils/examSession';
import { BrandMark } from '../../components/BrandLogo';
import ColorModeControl from '../../components/ColorModeControl';
import MathContent from '../../components/MathContent';
import QuestionPalette from '../../components/QuestionPalette';
import {
  exitAppFullscreen,
  getFullscreenElement,
  isFullscreenSupported,
  requestAppFullscreen,
  watchFullscreenChanges,
} from '../../utils/fullscreen';

import { createDepartureTracker, watchReducedViewport, decisionLabel } from '../../utils/examActivity';
import '../../styles/exam-privacy.css';
import { examRulesText } from '../../utils/enterExam';

function examWatermark(attemptId) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="104"><text x="12" y="74" transform="rotate(-22 12 74)" font-size="15" fill="#78889a">Lượt thi #' + Number(attemptId) + '</text></svg>';
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
}

export default function ExamRoomPage() {
  const { examId } = useParams();
  const location = useLocation();
  return location.state?.rulesExamId === examId ? <ActiveExamRoom key={examId} /> : <ExamRulesEntry key={examId} examId={examId} />;
}

function ExamRulesEntry({ examId }) {
  const navigate = useNavigate();
  const [rules, setRules] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api.get('/student/exams/' + examId + '/rules', { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) { setRules(data); setError(''); } })
      .catch((err) => { if (!controller.signal.aborted) setError(err.response?.data?.message || 'Không thể tải quy chế kỳ thi.'); });
    return () => controller.abort();
  }, [examId, retry]);
  return <Card className="app-card" title="Quy chế phòng thi">
    {error ? <p role="alert">{error}</p> : rules ? <p>{examRulesText(rules)}</p> : <Spin />}
    <Space wrap>
      <Button onClick={() => navigate('/student/exams')}>Về danh sách kỳ thi</Button>
      {error && <Button onClick={() => { setError(''); setRetry((n) => n + 1); }}>Thử lại</Button>}
      {rules && <Button type="primary" onClick={() => {
        void requestAppFullscreen();
        navigate('/student/exam-room/' + examId, { replace: true, state: { examTitle: rules.title, rulesExamId: examId } });
      }}>Đã hiểu, vào phòng thi</Button>}
    </Space>
  </Card>;
}

function ActiveExamRoom() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const userId = useAuthStore((state) => state.user?.id);
  const draftKeyRef = useRef(null);
  const [writeSessionId] = useState(() => {
    try { return getWriteSessionId(localStorage, userId); }
    catch { return crypto.randomUUID(); }
  });
  const revisionRef = useRef(0);
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [initError, setInitError] = useState('');
  const [transferAttemptId, setTransferAttemptId] = useState(null);
  const [sessionBlocked, setSessionBlocked] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const eventQueueRef = useRef([]);
  const eventInFlightRef = useRef(false);
  const [notices, setNotices] = useState([]);
  const acknowledgedNotices = useRef(new Set());
  const [readingNotice, setReadingNotice] = useState(false);
  const [away, setAway] = useState(() => document.hidden || !document.hasFocus());
  const [explanation, setExplanation] = useState('');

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

  const finishDraft = useCallback((acceptedFinalAnswers) => {
    // A forced/expired submission can ignore pending answers; retain them for reconciliation.
    try {
      if (acceptedFinalAnswers || (!Object.keys(pendingChangesRef.current).length && !Object.keys(draftConflictsRef.current).length)) localStorage.removeItem(draftKeyRef.current);
    } catch { setStorageError(true); }
  }, []);

  const syncCountdownDeadline = useCallback((seconds) => {
    const safeSeconds = Math.max(0, Number(seconds) || 0);
    deadlineAtRef.current = Date.now() + safeSeconds * 1000;
    setRemainingSeconds(safeSeconds);
  }, []);

  const [violationCount, setViolationCount] = useState(0);
  const [maxWarnings, setMaxWarnings] = useState(3);
  const [proctorReviewPending, setProctorReviewPending] = useState(false);
  const [warningModalOpen, setWarningModalOpen] = useState(false);
  const [warningModalText, setWarningModalText] = useState('');


  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const paletteTrigger = useRef(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const fullscreenSupported = isFullscreenSupported();
  const [fullscreen, setFullscreen] = useState(() => Boolean(getFullscreenElement()));
  const completedRef = useRef(false);
  const wasFullscreenRef = useRef(Boolean(getFullscreenElement()));
  const fullscreenTransitionUntilRef = useRef(0);
  const [requestingFullscreen, setRequestingFullscreen] = useState(false);
  const fullscreenRequired = Boolean(paper && fullscreenSupported && !fullscreen);
  const paperCovered = away || fullscreenRequired || sessionBlocked;

  const leaveForResult = useCallback((attemptId, acceptedFinalAnswers = false) => {
    if (completedRef.current) return;
    completedRef.current = true;
    clearTimeout(debounceTimerRef.current);
    if (draftKeyRef.current) finishDraft(acceptedFinalAnswers);
    void exitAppFullscreen();
    navigate(`/student/exam-result/${attemptId}`, { replace: true });
  }, [finishDraft, navigate]);

  const handleUnavailableAttempt = useCallback((error, attemptId) => {
    if (error.response?.data?.code === 'ATTEMPT_CANCELLED' || error.response?.status === 404) {
      leaveForResult(attemptId);
      return true;
    }
    return false;
  }, [leaveForResult]);

  useEffect(() => {
    // Allow initial fullscreen request triggered on the previous page to settle without false blur warnings.
    fullscreenTransitionUntilRef.current = Date.now() + 2000;
  }, []);

  const acknowledgeWarning = async () => {
    if (!fullscreenSupported || getFullscreenElement()) {
      setWarningModalOpen(false);
      setWarningModalText('');
      return;
    }

    fullscreenTransitionUntilRef.current = Date.now() + 2500;
    if (blurTimerRef.current) {
      clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }

    setRequestingFullscreen(true);
    await requestAppFullscreen();
    setRequestingFullscreen(false);
    if (completedRef.current) {
      void exitAppFullscreen();
      return;
    }
    if (getFullscreenElement()) {
      fullscreenTransitionUntilRef.current = Date.now() + 1500;
      setWarningModalOpen(false);
      setWarningModalText('');
      window.focus?.();
    } else {
      message.info('Trình duyệt chưa cho phép toàn màn hình. Vui lòng bấm nút bật toàn màn hình để thử lại.');
    }
  };

  const flushEvents = useCallback(async () => {
    if (!paper || eventInFlightRef.current || sessionBlocked || completedRef.current) return;
    eventInFlightRef.current = true;
    try {
      while (!completedRef.current && eventQueueRef.current.length) {
        const event = eventQueueRef.current[0];
        let data;
        try {
          ({ data } = await api.post(`/student/attempts/${paper.attempt_id}/cheat-log`, { ...event, write_session_id: writeSessionId }, { timeout: 8000 }));
        } catch (error) {
          if (!error.response?.data?.force_submitted) throw error;
          data = error.response.data;
        }
        eventQueueRef.current = eventQueueRef.current.filter((item) => item.event_id !== event.event_id);
        try { localStorage.setItem(`${draftKeyRef.current}_events`, JSON.stringify(eventQueueRef.current)); }
        catch { setStorageError(true); }
        setViolationCount(data.violation_count);
        setProctorReviewPending(Boolean(data.needs_review));
        if (data.force_submitted) {
          leaveForResult(paper.attempt_id);
          break;
        }
        if (!data.duplicate && data.counted !== false && event.violation_type !== 'exit_fullscreen') {
          setWarningModalText(data.message);
          setWarningModalOpen(true);
        }
      }
    } catch (error) {
      if (handleUnavailableAttempt(error, paper.attempt_id)) return;
      if (error.response?.data?.code === 'WRITE_SESSION_CONFLICT') setSessionBlocked(true);
    } finally {
      eventInFlightRef.current = false;
    }
  }, [paper, writeSessionId, sessionBlocked, leaveForResult, handleUnavailableAttempt]);

  useEffect(() => {
    const retry = setInterval(() => void flushEvents(), 10000);
    window.addEventListener('online', flushEvents);
    return () => {
      clearInterval(retry);
      window.removeEventListener('online', flushEvents);
    };
  }, [flushEvents]);

  useEffect(() => {
    if (!paper) return;
    const controller = new AbortController();
    const flight = { running: false };
    const refresh = async () => {
      if (flight.running || completedRef.current || submissionInProgressRef.current || syncInFlightRef.current || sessionBlocked) return;
      flight.running = true;
      try {
        const { data } = await api.post(`/student/attempts/${paper.attempt_id}/heartbeat`, {
          answers_revision: revisionRef.current, write_session_id: writeSessionId,
        }, {
          signal: controller.signal, timeout: 8000,
        });
        if (controller.signal.aborted || completedRef.current || submissionInProgressRef.current) return;
        if (data.status !== 'in_progress') {
          leaveForResult(paper.attempt_id);
        } else {
          setProctorReviewPending(data.needs_review);
          setNotices((data.notices || []).filter((notice) => !acknowledgedNotices.current.has(notice.id)));
          syncCountdownDeadline(data.remaining_seconds);
          revisionRef.current = data.answers_revision;
          const nextAnswers = { ...answersRef.current };
          const nextFlags = { ...flagsRef.current };
          const updatedQuestions = (data.answers || []).filter((q) => {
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
      } catch (error) {
        if (controller.signal.aborted || handleUnavailableAttempt(error, paper.attempt_id)) return;
        if (error.response?.data?.code === 'WRITE_SESSION_CONFLICT') setSessionBlocked(true);
      } finally {
        flight.running = false;
      }
    };
    const timer = setInterval(refresh, 12500 + Math.random() * 5000);
    const onVisible = () => { if (!document.hidden) void refresh(); };
    void refresh();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [paper, syncCountdownDeadline, writeSessionId, sessionBlocked, leaveForResult, handleUnavailableAttempt]);

  useEffect(() => {
    const isInFullscreenTransition = () => Date.now() < fullscreenTransitionUntilRef.current;

    const clearPendingBlur = () => {
      if (blurTimerRef.current) {
        clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
    };

    const departures = createDepartureTracker();
    const onReturn = () => {
      clearPendingBlur();
      const visible = !document.hidden && document.hasFocus();
      setAway(!visible);
      departures.returned(visible && (!isFullscreenSupported() || Boolean(getFullscreenElement())));
    };
    const recordViolation = (type, details) => {
      if (completedRef.current || sessionBlocked) return;
      if (['exit_fullscreen', 'tab_switch'].includes(type) && !departures.leave()) return;
      eventQueueRef.current.push({ event_id: crypto.randomUUID(), client_detected_at: new Date().toISOString(), violation_type: type, details });
      try { localStorage.setItem(`${draftKeyRef.current}_events`, JSON.stringify(eventQueueRef.current)); }
      catch { setStorageError(true); }
      void flushEvents();
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        clearPendingBlur();
        setAway(true);
        recordViolation('tab_switch', 'Trang làm bài chuyển sang nền');
      } else onReturn();
    };

    const handleWindowBlur = () => {
      setAway(true);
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

    const stopWatchingFullscreen = watchFullscreenChanges((active) => {
      wasFullscreenRef.current = active;
      setFullscreen(active);

      if (active) {
        fullscreenTransitionUntilRef.current = Math.max(
          fullscreenTransitionUntilRef.current,
          Date.now() + 1500,
        );
        clearPendingBlur();
        window.focus?.();
        onReturn();
        return;
      }

      if (paper && !completedRef.current && !sessionBlocked) {
        setSubmitModalOpen(false);
        setPaletteOpen(false);
        setWarningModalText('Bạn vừa thoát chế độ toàn màn hình. Bật lại để tiếp tục làm bài.');
        recordViolation('exit_fullscreen', 'Thí sinh thoát chế độ toàn màn hình');
      }
    }, wasFullscreenRef.current);

    if (!paper) return stopWatchingFullscreen;

    const isEditableTarget = (target) =>
      target instanceof Element
      && Boolean(target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]'));

    const handleContextMenu = (e) => {
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
    };

    const handleCopyPaste = (e) => {
      const selection = document.getSelection()?.anchorNode;
      const selectedElement = selection?.nodeType === Node.ELEMENT_NODE ? selection : selection?.parentElement;
      const inQuestion = e.target.closest?.('.exam-question-card') || selectedElement?.closest('.exam-question-card');
      if (!inQuestion || isEditableTarget(e.target)) return;
      e.preventDefault();
      const label = { copy: 'Sao chép', cut: 'Cắt', paste: 'Dán' }[e.type];
      recordViolation('copy_paste', label + ' trong vùng đề');
    };

    onReturn();
    const stopResize = watchReducedViewport(() => recordViolation('viewport_reduced', 'Vùng hiển thị thu nhỏ kéo dài'));
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', onReturn);
    document.addEventListener('pointerdown', clearPendingBlur, { passive: true });
    document.addEventListener('touchstart', clearPendingBlur, { passive: true });
    window.addEventListener('keydown', clearPendingBlur, { passive: true });
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleCopyPaste);
    document.addEventListener('cut', handleCopyPaste);
    document.addEventListener('paste', handleCopyPaste);

    return () => {
      clearPendingBlur();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', onReturn);
      stopResize();
      document.removeEventListener('pointerdown', clearPendingBlur);
      document.removeEventListener('touchstart', clearPendingBlur);
      window.removeEventListener('keydown', clearPendingBlur);
      stopWatchingFullscreen();
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleCopyPaste);
      document.removeEventListener('cut', handleCopyPaste);
      document.removeEventListener('paste', handleCopyPaste);
    };
  }, [paper, navigate, sessionBlocked, flushEvents]);

  const initExam = useCallback(async (passwordAttempt = null) => {
    const isPasswordRetry = passwordAttempt !== null;
    if (isPasswordRetry) {
      setPasswordSubmitting(true);
    } else {
      setLoading(true);
    }
    setPasswordError('');

    try {
      const payload = { write_session_id: writeSessionId, ...(passwordAttempt ? { access_password: passwordAttempt } : {}) };
      const res = await api.post(`/student/exams/${examId}/start`, payload, { timeout: 20000 });
      const data = res.data;
      draftKeyRef.current = draftKeyFor(userId, data.attempt_id);
      revisionRef.current = data.answers_revision ?? 0;
      setLastSavedAt(data.last_saved_at);
      setInitError('');
      setTransferAttemptId(null);
      setSessionBlocked(false);
      try {
        const cachedEvents = JSON.parse(localStorage.getItem(`${draftKeyRef.current}_events`));
        eventQueueRef.current = Array.isArray(cachedEvents) ? cachedEvents : [];
      }
      catch { eventQueueRef.current = []; }

      setPasswordModalOpen(false);
      syncCountdownDeadline(data.remaining_seconds);
      setPaper(data);
      setViolationCount(data.violation_count);
      setProctorReviewPending(Boolean(data.needs_review));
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
      let migratingLegacy = false;
      try {
        const currentDraft = localStorage.getItem(draftKeyRef.current);
        const draft = JSON.parse(currentDraft || localStorage.getItem(`exam_draft_${examId}`));
        if (draft?.attempt_id === data.attempt_id) {
          migratingLegacy = !currentDraft;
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
            draftKeyRef.current,
            JSON.stringify(buildAttemptDraft(data, restoredPending, restoredConflicts)),
          );
        } else {
          localStorage.removeItem(draftKeyRef.current);
        }
        if (migratingLegacy) localStorage.removeItem(`exam_draft_${examId}`);
      } catch {
        setStorageError(true);
      }

      setPendingCount(Object.keys(restoredPending).length);
      setSyncStatus(Object.keys(restoredPending).length ? 'saving' : 'synced');
    } catch (err) {
      const errors = err.response?.data?.errors;
      if (err.response?.data?.code === 'ATTEMPT_CANCELLED') {
        leaveForResult(err.response.data.attempt_id);
      } else if (err.response?.status === 422 && errors?.access_password) {
        setPasswordModalOpen(true);
        if (passwordAttempt !== null) {
          setPasswordError(errors.access_password[0] || 'Mật khẩu phòng thi không chính xác.');
        }
      } else if (err.response?.data?.code === 'WRITE_SESSION_CONFLICT') {
        setTransferAttemptId(err.response.data.attempt_id);
        setInitError(err.response.data.message);
      } else {
        setInitError(err.response?.data?.message || err.message);
        message.error(err.response?.data?.message || 'Không thể bắt đầu làm bài.');
      }
    } finally {
      setLoading(false);
      setPasswordSubmitting(false);
    }
  }, [examId, syncCountdownDeadline, userId, writeSessionId, leaveForResult]);

  const persistLocalDraft = useCallback(() => {
    const attemptId = paper?.attempt_id;
    if (!attemptId) return;
    try {
      const pending = pendingChangesRef.current;
      setPendingCount(Object.keys(pending).length);
      const review = draftConflictsRef.current;
      if (Object.keys(pending).length || Object.keys(review).length) {
        localStorage.setItem(
          draftKeyRef.current,
          JSON.stringify(buildAttemptDraft(paper, pending, review)),
        );
      } else {
        localStorage.removeItem(draftKeyRef.current);
      }
    } catch {
      setStorageError(true);
    }
  }, [paper]);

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
    if (!paper || loading || submissionInProgressRef.current || completedRef.current || sessionBlocked) return;
    setSyncStatus('saving');
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    debounceTimerRef.current = setTimeout(() => {
      if (syncInFlightRef.current || submissionInProgressRef.current || completedRef.current || sessionBlocked) return;
      const payload = getPendingAnswers();
      if (!payload.length) return;

      syncInFlightRef.current = api.put(`/student/attempts/${paper.attempt_id}/sync-answers`, { answers: payload, write_session_id: writeSessionId }, { timeout: 10000 })
        .then(({ data }) => {
          if (completedRef.current) return true;
          pendingChangesRef.current = acknowledgeAnswers(pendingChangesRef.current, data.versions, payload);
          for (const [id, version] of Object.entries(data.versions || {})) serverVersionsRef.current[id] = version;
          if (data.saved_at) setLastSavedAt(data.saved_at);

          if (data.conflicts?.length) {
            applyAnswerConflicts(data.conflicts);
            message.warning('Một số đáp án đã thay đổi trên máy chủ. Vui lòng kiểm tra lại trước khi nộp.');
          }
          persistLocalDraft();
          setSyncStatus(Object.keys(pendingChangesRef.current).length ? 'saving' : 'synced');
          if (typeof data.remaining_seconds === 'number') syncCountdownDeadline(data.remaining_seconds);
          return !data.conflicts?.length;
        })
        .catch((error) => {
          if (handleUnavailableAttempt(error, paper.attempt_id)) return false;
          if (error.response?.data?.code === 'WRITE_SESSION_CONFLICT') setSessionBlocked(true);
          setSyncStatus('error');
          return true;
        })
        .finally(() => { syncInFlightRef.current = null; });
    }, 2000);
  }, [paper, loading, getPendingAnswers, applyAnswerConflicts, persistLocalDraft, syncCountdownDeadline, writeSessionId, sessionBlocked, handleUnavailableAttempt]);

  const dismissDraftConflict = useCallback((questionId) => {
    if (!draftConflictsRef.current[questionId]) return;
    const review = { ...draftConflictsRef.current };
    delete review[questionId];
    draftConflictsRef.current = review;
    setDraftConflicts(review);
    persistLocalDraft();
  }, [persistLocalDraft]);

  const updateAnswer = useCallback((questionId, optionId, flagged) => {
    if (submissionInProgressRef.current || completedRef.current || sessionBlocked) return;
    if (fullscreenSupported && !getFullscreenElement()) return;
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
  }, [dismissDraftConflict, persistLocalDraft, triggerAutoSave, sessionBlocked, fullscreenSupported]);

  const handleSelectOption = useCallback((questionId, optionId) => {
    updateAnswer(questionId, optionId, Boolean(flagsRef.current[questionId]));
  }, [updateAnswer]);

  const handleToggleFlag = useCallback((questionId) => {
    updateAnswer(questionId, answersRef.current[questionId] ?? null, !flagsRef.current[questionId]);
  }, [updateAnswer]);

  useEffect(() => {
    if (!paper || loading || submitting || away || warningModalOpen || fullscreenRequired || submitModalOpen || paletteOpen) return;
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
  }, [paper, loading, submitting, away, warningModalOpen, fullscreenRequired, submitModalOpen, paletteOpen, currentQIndex, handleSelectOption, handleToggleFlag]);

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
    if (!paper || submissionInProgressRef.current || completedRef.current || sessionBlocked) return;
    submissionInProgressRef.current = true;
    clearTimeout(debounceTimerRef.current);
    try {
      const { data } = await api.post(`/student/attempts/${paper.attempt_id}/heartbeat`, { write_session_id: writeSessionId, answers_revision: revisionRef.current }, { timeout: 8000 });
      if (data.status !== 'in_progress') {
        leaveForResult(paper.attempt_id);
        return;
      }
      if (data.remaining_seconds > 0) {
        syncCountdownDeadline(data.remaining_seconds);
        return;
      }
      message.warning('Hết thời gian làm bài! Hệ thống đang tự động nộp bài...');
      await syncInFlightRef.current;
      if (completedRef.current) return;
      const submitted = await api.post(`/student/attempts/${paper.attempt_id}/submit`, {
        answers: getPendingAnswers(), write_session_id: writeSessionId,
      }, { timeout: 15000 });
      leaveForResult(paper.attempt_id, submitted.data.accepted_final_answers === true);
    } catch (error) {
      if (handleUnavailableAttempt(error, paper.attempt_id)) return;
      applyAnswerConflicts(error.response?.data?.conflicts ?? []);
      setSyncStatus('error');
      syncCountdownDeadline(1);
    } finally {
      submissionInProgressRef.current = false;
    }
  }, [paper, getPendingAnswers, applyAnswerConflicts, syncCountdownDeadline, writeSessionId, sessionBlocked, leaveForResult, handleUnavailableAttempt]);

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
    if (!paper || submissionInProgressRef.current || completedRef.current || sessionBlocked) return;
    if (fullscreenSupported && !getFullscreenElement()) return;
    submissionInProgressRef.current = true;
    clearTimeout(debounceTimerRef.current);
    setSubmitting(true);
    try {
      if ((await syncInFlightRef.current) === false) {
        setSubmitModalOpen(false);
        return;
      }
      const submitted = await api.post(`/student/attempts/${paper.attempt_id}/submit`, { answers: getPendingAnswers(), write_session_id: writeSessionId }, { timeout: 15000 });
      if (completedRef.current) return;
      if (submitted.data.accepted_final_answers) message.success('Nộp bài thi thành công!');
      leaveForResult(paper.attempt_id, submitted.data.accepted_final_answers === true);
    } catch (err) {
      if (handleUnavailableAttempt(err, paper.attempt_id)) return;
      if (err.response?.status === 409) {
        if (err.response.data?.code === 'WRITE_SESSION_CONFLICT') setSessionBlocked(true);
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

  if (initError && !paper) {
    return (
      <Card className="app-card">
        <Alert type="warning" showIcon title={initError} description="Bản nháp đang chờ gửi vẫn được giữ trên thiết bị. Kết nối lại rồi thử vào phòng thi." />
        <Space wrap style={{ marginTop: 16 }}>
          <Button type="primary" onClick={() => void initExam()}>Thử lại</Button>
          {transferAttemptId && <Button onClick={async () => {
            try {
              const { data } = await api.post(`/student/attempts/${transferAttemptId}/request-transfer`, { write_session_id: writeSessionId });
              message.info(data.message);
            } catch (error) { message.error(error.response?.data?.message || 'Không thể gửi yêu cầu chuyển máy.'); }
          }}>Yêu cầu giám thị chuyển máy</Button>}
          <Button onClick={() => navigate('/student/exams')}>Về danh sách kỳ thi</Button>
        </Space>
      </Card>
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
              void requestAppFullscreen();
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
                void requestAppFullscreen();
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
    <div className="exam-room student-exam-room exam-room-private">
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
                  <CheckCircleOutlined /> {lastSavedAt ? `Máy chủ đã lưu lúc ${new Date(lastSavedAt).toLocaleTimeString('vi-VN')}` : 'Chưa có thay đổi cần lưu'}
                </>
              ) : syncStatus === 'saving' ? (
                <>
                  <CloudSyncOutlined spin /> Còn {pendingCount} câu trên thiết bị, đang gửi...
                </>
              ) : (
                <>
                  <ExclamationCircleOutlined /> Còn {pendingCount} câu trên thiết bị, đang chờ gửi
                </>
              )}
            </span>

            <span className={`app-pill ${violationCount > 0 ? 'app-pill--red' : 'app-pill--slate'}`}>
              <span className="app-pill-dot" />
              Vi phạm: {violationCount}/{maxWarnings}
            </span>
            {proctorReviewPending && <>
              <span role="status" className="app-pill app-pill--amber">Chờ giám thị xem xét</span>
              <Button size="small" onClick={() => { setWarningModalText('Bạn có thể gửi giải trình cho giám thị.'); setWarningModalOpen(true); }}>Giải trình</Button>
            </>}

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
              disabled={sessionBlocked || fullscreenRequired}
              onClick={() => setSubmitModalOpen(true)}
              className="student-exam-submit"
            >
              Nộp bài <span className="exam-submit-count">({answeredCount}/{totalQ})</span>
            </Button>
          </Space>
        </div>
      </Card>

      {notices.length > 0 && !sessionBlocked && <Alert type="info" showIcon role="status" style={{ marginBottom: 16 }}
        title={decisionLabel(notices[0].type)} description={notices[0].public_message}
        action={<Button loading={readingNotice} onClick={async () => {
          const event = notices[0];
          setReadingNotice(true);
          try {
            await api.post(`/student/attempts/${paper.attempt_id}/notices/${event.id}/read`, { write_session_id: writeSessionId });
            acknowledgedNotices.current.add(event.id);
            setNotices((items) => items.filter((item) => item.id !== event.id));
          } catch { message.error('Chưa gửi được xác nhận đã đọc. Vui lòng thử lại.'); }
          finally { setReadingNotice(false); }
        }}>Đã đọc</Button>} />}
      {sessionBlocked && <Alert style={{ marginBottom: 16 }} type="error" showIcon title="Thiết bị này đã mất quyền ghi bài sau khi chuyển máy." description="Bản nháp được giữ lại để đối chiếu. Tiếp tục thi trên thiết bị được giám thị duyệt." />}
      {storageError && <Alert style={{ marginBottom: 16 }} type="error" showIcon title="Trình duyệt không lưu được bản nháp trên thiết bị." description="Giữ trang đang mở, kiểm tra trạng thái máy chủ đã lưu và báo giám thị trước khi tải lại." />}

      {!fullscreenSupported && (
        <div className="soft-banner soft-banner--blue" style={{ marginBottom: 16, fontSize: 13 }}>
          <span>Thiết bị này không hỗ trợ toàn màn hình trình duyệt. Vui lòng giữ nguyên tab làm bài và không chuyển sang ứng dụng khác.</span>
        </div>
      )}

      {firstDraftConflictIndex >= 0 && (
        <Alert
          type="warning"
          showIcon
          title="Một số lựa chọn trong bản nháp khác với đáp án đã lưu."
          action={<Button onClick={() => setCurrentQIndex(firstDraftConflictIndex)}>Xem câu cần kiểm tra</Button>}
          style={{ marginBottom: 16 }}
        />
      )}

      <div className={'exam-protected-content' + (paperCovered ? ' exam-shielded' : '')}>
      <Row gutter={[20, 20]} inert={paperCovered}>
        <Col xs={24} lg={16}>
          {currentQ ? (
            <Card className="app-card exam-question-card" styles={{ body: { padding: 24 } }}>
              <div aria-hidden="true" className="exam-watermark" style={{ '--exam-mark': examWatermark(paper.attempt_id) }} />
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
                        disabled={sessionBlocked}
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
      {paperCovered && <div className="exam-privacy-notice">{sessionBlocked ? 'Quyền làm bài đã chuyển sang thiết bị khác.' : 'Đề đang được che. Quay lại phòng thi để tiếp tục.'}</div>}
      </div>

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
        title={fullscreenRequired && !warningModalText ? 'Bật toàn màn hình để làm bài' : 'Cảnh báo vi phạm quy chế thi'}
        open={!sessionBlocked && (warningModalOpen || fullscreenRequired)}
        onOk={acknowledgeWarning}
        okText={fullscreenRequired ? 'Bật toàn màn hình' : 'Tiếp tục làm bài'}
        confirmLoading={requestingFullscreen}
        cancelButtonProps={{ style: { display: 'none' } }}
        closable={false}
        keyboard={false}
        mask={{ closable: false }}
        width={620}
      >
        <div style={{ fontSize: 15, color: 'var(--text-primary)', lineHeight: 1.6, marginBottom: 14 }}>
          {warningModalText || 'Đồng hồ vẫn chạy trong lúc chờ bật toàn màn hình.'}
        </div>
        <div className="soft-banner soft-banner--red" style={{ fontSize: 13.5 }}>
          {paper?.violation_policy === 'proctor_review'
            ? `Từ ${maxWarnings} cảnh báo, giám thị sẽ xem xét và quyết định. Bạn tiếp tục làm bài trong lúc chờ.`
            : `Đạt ${maxWarnings} cảnh báo, hệ thống tự động thu bài theo chính sách của kỳ thi này.`}
        </div>
        {warningModalText && <>
        <label htmlFor="attempt-explanation">Giải trình với giám thị</label>
        <Input.TextArea id="attempt-explanation" maxLength={2000} value={explanation} onChange={(event) => setExplanation(event.target.value)} />
        <Button style={{ marginTop: 8 }} disabled={!explanation.trim()} onClick={async () => {
          try {
            const { data } = await api.post(`/student/attempts/${paper.attempt_id}/explanation`, { details: explanation });
            message.success(data.message);
            setExplanation('');
          } catch (error) {
            if (!handleUnavailableAttempt(error, paper.attempt_id)) {
              message.error(error.response?.data?.message || 'Không thể gửi giải trình.');
            }
          }
        }}>Gửi giải trình</Button>
        </>}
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
