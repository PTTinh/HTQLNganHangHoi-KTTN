import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Drawer, Empty, Modal, Space, Spin, message } from 'antd';
import {
  AppstoreOutlined,
  ArrowLeftOutlined,
  ArrowUpOutlined,
  CheckCircleOutlined,
  ColumnHeightOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
  OrderedListOutlined,
  ReloadOutlined,
  TrophyOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../../stores/authStore';
import api from '../../api/client';
import ColorModeControl from '../../components/ColorModeControl';
import PracticeQuestionCard from '../../components/practice/PracticeQuestionCard';
import PracticeQuestionPalette from '../../components/practice/PracticeQuestionPalette';
import {
  exitAppFullscreen,
  getFullscreenElement,
  isFullscreenSupported,
  requestAppFullscreen,
} from '../../utils/fullscreen';
import {
  VIEW_MODE_STORAGE_KEY,
  clearPracticeDraft,
  practiceDraftKey,
  practiceSignature,
  restorePracticeDraft,
  savePracticeDraft,
  buildDeckSubmissionAnswers,
  evaluateMistakesPractice,
  finishPracticeSession,
  filterPracticeEntries,
  findOptionByShortcutKey,
  normalizePracticeQuestions,
  shufflePracticeQuestions,
} from '../../utils/practiceRoomUtils';

function readStoredViewMode() {
  try {
    return localStorage.getItem(VIEW_MODE_STORAGE_KEY) === 'all' ? 'all' : 'single';
  } catch {
    return 'single';
  }
}

export default function PracticeRoomPage() {
  const { deckId } = useParams();
  const location = useLocation();
  const userId = useAuthStore(state => state.user?.id);
  const mistakeIds = useMemo(() => location.state?.mistakeIds || [], [location.state]);
  const draftKey = practiceDraftKey(userId, deckId, mistakeIds);
  return <PracticeSession key={draftKey} {...{ deckId, location, mistakeIds, draftKey }} />;
}

function PracticeSession({ deckId, location, mistakeIds, draftKey }) {
  const navigate = useNavigate();
  const [signature, setSignature] = useState('');
  const [draftStatus, setDraftStatus] = useState('');
  const activeRequest = useRef(0);
  const paletteTrigger = useRef(null);

  const isMistakesMode = !deckId;
  const returnTab = location.state?.fromTab || (isMistakesMode ? 'mistakes' : 'decks');
  const initialDeckTitle = location.state?.deckTitle || '';

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [deck, setDeck] = useState(null);
  const [questions, setQuestions] = useState([]);

  const [viewMode, setViewMode] = useState(() => isMistakesMode ? 'single' : readStoredViewMode());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [flags, setFlags] = useState({});

  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [resultFilter, setResultFilter] = useState('all');

  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const fullscreenSupported = isFullscreenSupported();
  const [fullscreen, setFullscreen] = useState(() => Boolean(getFullscreenElement()));

  const cardRefs = useRef({});

  const navigateBack = useCallback(() => {
    void exitAppFullscreen();
    navigate('/student/practice', { state: { activeTab: returnTab } });
  }, [navigate, returnTab]);

  const loadSession = useCallback(
    async ({ signal } = {}) => {
      const request = ++activeRequest.current;
      setLoading(true);
      setLoadError('');
      setSubmitted(false);
      setResult(null);
      setResultFilter('all');
      setAnswers({});
      setFlags({});
      setCurrentIndex(0);

      try {
        let items;
        if (isMistakesMode) {
          const { data } = await api.get('/student/practice/mistakes', { signal });
          if (signal?.aborted || request !== activeRequest.current) return;
          const raw = (data.mistakes || []).filter(q => !mistakeIds.length || mistakeIds.includes(q.question_id));
          items = shufflePracticeQuestions(normalizePracticeQuestions(raw, { mode: 'mistakes' }));
          setDeck({ title: 'Luyện câu sai', isMistakes: true });
        } else {
          if (!/^\d+$/.test(deckId)) throw new Error('Mã bộ đề không hợp lệ.');
          const { data } = await api.get(`/student/practice/decks/${deckId}`, { params: { shuffle: true }, signal });
          if (signal?.aborted || request !== activeRequest.current) return;
          items = normalizePracticeQuestions(data.questions);
          setDeck(data.deck || { id: Number(deckId), title: initialDeckTitle || 'Bộ đề ôn tập' });
        }
        const nextSignature = practiceSignature(items);
        let raw;
        try { raw = sessionStorage.getItem(draftKey); } catch { /* Practice remains available in memory. */ }
        const restored = restorePracticeDraft(raw, items, nextSignature);
        if (raw && !restored) {
          message.info('Dữ liệu bài ôn đã thay đổi hoặc bản nháp không còn phù hợp. Đã mở lượt luyện mới.');
          try { clearPracticeDraft(sessionStorage, draftKey); } catch { /* Storage unavailable. */ }
        }
        setQuestions(restored?.questions || items);
        setAnswers(restored?.answers || {});
        setFlags(restored?.flags || {});
        setCurrentIndex(restored?.currentIndex || 0);
        setSignature(nextSignature);
      } catch (err) {
        if (signal?.aborted || request !== activeRequest.current) return;
        const msg = err.response?.data?.message || 'Không thể tải dữ liệu phòng luyện tập.';
        setLoadError(msg);
        message.error(msg);
      } finally {
        if (!signal?.aborted && request === activeRequest.current) setLoading(false);
      }
    },
    [deckId, initialDeckTitle, isMistakesMode, draftKey, mistakeIds],
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void loadSession({ signal: controller.signal });
    }, 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [loadSession]);

  useEffect(() => {
    const syncFullscreen = () => {
      setFullscreen(Boolean(getFullscreenElement()));
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
    };
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    if (!fullscreenSupported) return;
    if (getFullscreenElement()) {
      await exitAppFullscreen();
      setFullscreen(false);
      return;
    }
    const entered = await requestAppFullscreen();
    setFullscreen(entered || Boolean(getFullscreenElement()));
    if (!entered && !getFullscreenElement()) {
      message.info('Trình duyệt chưa cho phép bật chế độ toàn màn hình.');
    }
  }, [fullscreenSupported]);

  const handleChangeViewMode = useCallback(
    (nextMode) => {
      setViewMode(nextMode);
      try {
        localStorage.setItem(VIEW_MODE_STORAGE_KEY, nextMode);
      } catch {
        // Ignore storage errors
      }
      if (nextMode === 'all') {
        requestAnimationFrame(() => {
          cardRefs.current[currentIndex]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [currentIndex],
  );

  useEffect(() => {
    if (loading || loadError || submitted || !questions.length || !signature) return;
    let status;
    try {
      savePracticeDraft(sessionStorage, draftKey, signature, questions, answers, flags, currentIndex);
      status = 'Đã lưu trong phiên này';
    } catch {
      status = 'Không thể lưu tiến độ trong trình duyệt';
    }
    let active = true;
    queueMicrotask(() => { if (active) setDraftStatus(status); });
    return () => { active = false; };
  }, [loading, loadError, submitted, draftKey, signature, questions, answers, flags, currentIndex]);

  const discardDraft = () => {
    try { clearPracticeDraft(sessionStorage, draftKey); } catch { /* Storage unavailable. */ }
  };

  const handleSelectOption = useCallback(
    (questionIdx, label) => {
      if (submitted) return;
      setAnswers((prev) => ({ ...prev, [questionIdx]: label }));
    },
    [submitted],
  );

  const handleToggleFlag = useCallback(
    (questionIdx) => {
      if (submitted) return;
      setFlags((prev) => ({ ...prev, [questionIdx]: !prev[questionIdx] }));
    },
    [submitted],
  );

  const evaluationMap = useMemo(() => {
    const map = {};
    (result?.evaluated || []).forEach((item) => {
      map[item.question_idx] = item;
    });
    return map;
  }, [result]);

  const visibleEntries = useMemo(
    () => filterPracticeEntries(questions, evaluationMap, submitted ? resultFilter : 'all'),
    [questions, evaluationMap, submitted, resultFilter],
  );

  const activeSingleEntry = useMemo(() => {
    if (visibleEntries.length === 0) return null;
    return visibleEntries.find((entry) => entry.originalIndex === currentIndex) || visibleEntries[0];
  }, [visibleEntries, currentIndex]);

  const activeSinglePos = useMemo(() => {
    if (!activeSingleEntry) return -1;
    return visibleEntries.findIndex(
      (entry) => entry.originalIndex === activeSingleEntry.originalIndex,
    );
  }, [visibleEntries, activeSingleEntry]);

  const answeredCount = useMemo(
    () => questions.filter((q) => Boolean(answers[q.question_idx])).length,
    [questions, answers],
  );
  const flaggedCount = useMemo(
    () => questions.filter((q) => Boolean(flags[q.question_idx])).length,
    [questions, flags],
  );
  const totalQ = questions.length;
  const unansweredCount = Math.max(0, totalQ - answeredCount);

  const handleSelectQuestion = useCallback(
    (targetIndex) => {
      if (targetIndex < 0 || targetIndex >= questions.length) return;
      const targetQuestion = questions[targetIndex];
      const targetEval = evaluationMap[targetQuestion.question_idx];

      if (submitted && resultFilter !== 'all') {
        const matchesFilter =
          resultFilter === 'correct'
            ? Boolean(targetEval?.is_correct)
            : Boolean(targetEval && !targetEval.is_correct);
        if (!matchesFilter) {
          setResultFilter('all');
        }
      }

      setCurrentIndex(targetIndex);
      setPaletteOpen(false);

      if (viewMode === 'all') {
        requestAnimationFrame(() => {
          cardRefs.current[targetIndex]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [questions, evaluationMap, submitted, resultFilter, viewMode],
  );

  const handleSubmitQuiz = async () => {
    if (submitting || submitted || questions.length === 0) return;

    setSubmitting(true);
    try {
      const result = await finishPracticeSession(async () => {
        if (isMistakesMode) return evaluateMistakesPractice(questions, answers);
        const { data } = await api.post(`/student/practice/decks/${deck.id}/submit`, {
          answers: buildDeckSubmissionAnswers(questions, answers),
        });
        return data;
      }, discardDraft);
      setResult(result);
      setSubmitted(true);
      setResultFilter('all');
      setSubmitModalOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      message.error(err.response?.data?.message || 'Lỗi khi nộp bài tự luyện.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetry = () => {
    discardDraft();
    void loadSession();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRequestExit = () => {
    if (!submitted && answeredCount > 0) {
      setExitModalOpen(true);
      return;
    }
    navigateBack();
  };

  useEffect(() => {
    if (
      viewMode !== 'single'
      || loading
      || submitted
      || submitModalOpen
      || exitModalOpen
      || paletteOpen
      || questions.length === 0
    ) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.repeat) return;
      if (
        event.target instanceof Element
        && event.target.closest('input:not([type="radio"]), textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"], [aria-haspopup="menu"]')
      ) {
        return;
      }

      const currentQ = questions[currentIndex];
      if (!currentQ) return;

      const key = event.key.toLowerCase();
      const optionCount = currentQ.options?.length || 0;

      if (key === 'arrowleft' || key === 'arrowright') {
        if (event.target instanceof HTMLInputElement && event.target.type === 'radio') return;
        event.preventDefault();
        setCurrentIndex((idx) =>
          Math.max(0, Math.min(questions.length - 1, idx + (key === 'arrowright' ? 1 : -1))),
        );
      } else if (key === 'g' || (key === 'f' && optionCount < 6)) {
        event.preventDefault();
        handleToggleFlag(currentQ.question_idx);
      } else {
        const matchedOption = findOptionByShortcutKey(currentQ.options, key);
        if (matchedOption) {
          event.preventDefault();
          handleSelectOption(currentQ.question_idx, matchedOption.label);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    viewMode,
    loading,
    submitted,
    submitModalOpen,
    exitModalOpen,
    paletteOpen,
    questions,
    currentIndex,
    handleSelectOption,
    handleToggleFlag,
  ]);

  if (loading) {
    return (
      <div className="practice-room practice-room--centered">
        <Spin size="large" />
        <div style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
          Đang khởi tạo phòng luyện tập...
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="practice-room practice-room--centered">
        <Card className="app-card" style={{ maxWidth: 520, width: '100%' }}>
          <div className="soft-banner soft-banner--red" style={{ marginBottom: 16 }}>
            <div>
              <div style={{ fontWeight: 700, marginBottom: 2 }}>Không thể mở phòng luyện tập</div>
              <div style={{ fontSize: 13 }}>{loadError}</div>
            </div>
          </div>
          <Space wrap>
            <Button icon={<ArrowLeftOutlined />} onClick={navigateBack}>
              Quay lại trang tự ôn tập
            </Button>
            <Button
              type="primary"
              icon={<ReloadOutlined />}
              onClick={() => void loadSession()}
            >
              Thử lại
            </Button>
          </Space>
        </Card>
      </div>
    );
  }

  if (totalQ === 0) {
    return (
      <div className="practice-room practice-room--centered">
        <Card className="app-card" style={{ maxWidth: 520, width: '100%', textAlign: 'center' }}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              isMistakesMode
                ? 'Bạn hiện chưa có câu hỏi sai nào trong sổ tay để luyện tập.'
                : 'Bộ đề ôn tập này chưa có câu hỏi nào.'
            }
          />
          <Button type="primary" icon={<ArrowLeftOutlined />} onClick={navigateBack} style={{ marginTop: 12 }}>
            Quay lại trang tự ôn tập
          </Button>
        </Card>
      </div>
    );
  }

  const correctCount = result?.correct_count || 0;
  const wrongCount = Math.max(0, (result?.total_questions ?? totalQ) - correctCount);
  const progressPercent = totalQ > 0 ? Math.round((answeredCount / totalQ) * 100) : 0;

  return (
    <div className="practice-room">
      <header className="practice-topbar">
        <div className="practice-topbar-inner">
          <div className="practice-topbar-left">
            <div style={{ minWidth: 0 }}>
              <div className="practice-topbar-title" title={deck?.title}>
                {deck?.title || initialDeckTitle || 'Phòng luyện tập'}
              </div>
              <div className="practice-topbar-sub">
                {totalQ} câu · {submitted ? 'Kết quả tự luyện' : isMistakesMode ? 'Từ sổ tay câu sai' : 'Luyện tập không tính giờ'}
              </div>
            </div>
          </div>

          <div className="practice-topbar-actions">
            <ColorModeControl />
            <span className="kttn-practice-progress">Tiến độ {answeredCount}/{totalQ}</span>
            {!submitted && <span className="practice-save-status" role="status">{draftStatus}</span>}
            {!isMistakesMode && <div className="practice-view-toggle" role="group" aria-label="Chế độ hiển thị câu hỏi">
              <button
                type="button"
                className={`practice-view-toggle-btn${viewMode === 'single' ? ' is-active' : ''}`}
                aria-pressed={viewMode === 'single'}
                onClick={() => handleChangeViewMode('single')}
              >
                <ColumnHeightOutlined />
                <span>Từng câu</span>
              </button>
              <button
                type="button"
                className={`practice-view-toggle-btn${viewMode === 'all' ? ' is-active' : ''}`}
                aria-pressed={viewMode === 'all'}
                onClick={() => handleChangeViewMode('all')}
              >
                <OrderedListOutlined />
                <span>Tất cả câu</span>
              </button>
            </div>}

            <Button
              icon={<ArrowLeftOutlined />}
              onClick={handleRequestExit}
              className="practice-exit-btn"
            >
              Thoát
            </Button>
            {submitted && result ? (
              <span className={`app-pill ${result.score >= 5 ? 'app-pill--green' : 'app-pill--amber'}`}>
                <TrophyOutlined />
                Điểm: {result.score} / 10
              </span>
            ) : (
              <span className="app-pill app-pill--blue">
                Đã chọn: {answeredCount}/{totalQ}
              </span>
            )}

            {fullscreenSupported ? (
              <Button
                icon={fullscreen ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
                aria-label={fullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
                onClick={() => void handleToggleFullscreen()}
              >
                <span className="practice-fullscreen-label">
                  {fullscreen ? 'Thu gọn' : 'Toàn màn hình'}
                </span>
              </Button>
            ) : null}

            {!submitted ? (
              <Button
                type="primary"
                icon={<CheckCircleOutlined />}
                loading={submitting}
                onClick={() => setSubmitModalOpen(true)}
                className="practice-submit-btn"
              >
                Nộp bài tự luyện
              </Button>
            ) : (
              <Button
                type="primary"
                icon={<ReloadOutlined />}
                onClick={handleRetry}
                className="practice-submit-btn"
              >
                Làm lại đề này
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="practice-room-body">
        <div className="practice-room-grid">
          <div className="practice-main">
            {submitted && result ? (
              <Card className="app-card practice-result-summary" styles={{ body: { padding: 20 } }}>
                <div className="practice-result-summary-top">
                  <div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)' }}>
                      Kết quả tự luyện
                    </div>
                    <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                      Đáp án đúng được tô xanh lá; lựa chọn chưa đúng được tô đỏ kèm lời giải chi tiết.
                    </div>
                  </div>
                  <div className="practice-result-metrics">
                    <div className="practice-result-metric">
                      <span>Điểm số</span>
                      <strong style={{ color: result.score >= 5 ? 'var(--success)' : 'var(--warning)' }}>
                        {result.score} / 10
                      </strong>
                    </div>
                    <div className="practice-result-metric">
                      <span>Trả lời đúng</span>
                      <strong style={{ color: 'var(--brand-primary)' }}>
                        {correctCount} / {result.total_questions}
                      </strong>
                    </div>
                    {!isMistakesMode && result.best_score != null ? (
                      <div className="practice-result-metric">
                        <span>Điểm cao nhất</span>
                        <strong style={{ color: 'var(--purple)' }}>
                          {Number(result.best_score).toFixed(2)} / 10
                        </strong>
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="practice-result-summary-filters">
                  <div className="filter-pills">
                    {[
                      { key: 'all', label: `Tất cả (${totalQ})` },
                      { key: 'correct', label: `Câu đúng (${correctCount})` },
                      { key: 'wrong', label: `Câu sai (${wrongCount})` },
                    ].map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        className={`filter-pill-btn${resultFilter === item.key ? ' is-active' : ''}`}
                        aria-pressed={resultFilter === item.key}
                        onClick={() => setResultFilter(item.key)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </Card>
            ) : null}

            {viewMode === 'single' ? (
              activeSingleEntry ? (
                <>
                  <PracticeQuestionCard
                    question={activeSingleEntry.question}
                    displayNumber={activeSingleEntry.originalIndex + 1}
                    totalQuestions={totalQ}
                    selectedLabel={answers[activeSingleEntry.question.question_idx] ?? null}
                    isFlagged={Boolean(flags[activeSingleEntry.question.question_idx])}
                    evalItem={activeSingleEntry.evalItem}
                    submitted={submitted}
                    mode="single"
                    isActive={true}
                    onSelectOption={(label) =>
                      handleSelectOption(activeSingleEntry.question.question_idx, label)
                    }
                    onToggleFlag={() =>
                      handleToggleFlag(activeSingleEntry.question.question_idx)
                    }
                    canPrev={activeSinglePos > 0}
                    canNext={activeSinglePos >= 0 && activeSinglePos < visibleEntries.length - 1}
                    onPrev={() => {
                      if (activeSinglePos > 0) {
                        setCurrentIndex(visibleEntries[activeSinglePos - 1].originalIndex);
                      }
                    }}
                    onNext={() => {
                      if (activeSinglePos >= 0 && activeSinglePos < visibleEntries.length - 1) {
                        setCurrentIndex(visibleEntries[activeSinglePos + 1].originalIndex);
                      }
                    }}
                  />

                  {!submitted ? (
                    <div className="soft-banner soft-banner--blue practice-shortcuts-hint">
                      <span>
                        <strong>Phím tắt nhanh:</strong> Mũi tên trái/phải để chuyển câu · Phím A–F hoặc 1–6 để chọn đáp án · Phím F (hoặc G với câu 6 phương án) để đánh dấu xem lại.
                      </span>
                    </div>
                  ) : null}
                </>
              ) : (
                <Card className="app-card">
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="Không có câu hỏi nào trong nhóm lọc hiện tại."
                  />
                </Card>
              )
            ) : visibleEntries.length === 0 ? (
              <Card className="app-card">
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Không có câu hỏi nào trong nhóm lọc hiện tại."
                />
              </Card>
            ) : (
              <div className="practice-question-list">
                {visibleEntries.map(({ question, originalIndex, evalItem }) => (
                  <PracticeQuestionCard
                    key={question.question_idx}
                    cardRef={(el) => {
                      cardRefs.current[originalIndex] = el;
                    }}
                    question={question}
                    displayNumber={originalIndex + 1}
                    totalQuestions={totalQ}
                    selectedLabel={answers[question.question_idx] ?? null}
                    isFlagged={Boolean(flags[question.question_idx])}
                    evalItem={evalItem}
                    submitted={submitted}
                    mode="all"
                    isActive={originalIndex === currentIndex}
                    onFocusQuestion={() => setCurrentIndex(originalIndex)}
                    onSelectOption={(label) => handleSelectOption(question.question_idx, label)}
                    onToggleFlag={() => handleToggleFlag(question.question_idx)}
                  />
                ))}

                <div className="practice-list-footer">
                  <Button
                    icon={<ArrowUpOutlined />}
                    onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  >
                    Lên đầu trang
                  </Button>
                  {!submitted ? (
                    <Button
                      type="primary"
                      icon={<CheckCircleOutlined />}
                      loading={submitting}
                      onClick={() => setSubmitModalOpen(true)}
                    >
                      Nộp bài tự luyện ({answeredCount}/{totalQ})
                    </Button>
                  ) : (
                    <Button type="primary" icon={<ReloadOutlined />} onClick={handleRetry}>
                      Làm lại đề này
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>

          <aside className="practice-sidebar" aria-label="Danh sách câu hỏi">
            <Card
              className="app-card"
              title="Danh sách câu hỏi"
              extra={
                <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
                  {submitted ? `${correctCount}/${totalQ} đúng` : `${answeredCount}/${totalQ} câu`}
                </span>
              }
            >
              {!submitted ? (
                <div style={{ marginBottom: 14 }}>
                  <div className="practice-progress-meta">
                    <span>Tiến độ làm bài</span>
                    <strong>{progressPercent}%</strong>
                  </div>
                  <div className="practice-progress-bar" aria-hidden="true">
                    <div
                      className="practice-progress-fill"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  {flaggedCount > 0 ? (
                    <div style={{ fontSize: 12, color: 'var(--warning)', marginTop: 8, fontWeight: 600 }}>
                      Đang cắm cờ xem lại: {flaggedCount} câu
                    </div>
                  ) : null}
                </div>
              ) : null}

              <PracticeQuestionPalette
                questions={questions}
                answers={answers}
                flags={flags}
                evaluationMap={evaluationMap}
                submitted={submitted}
                currentIndex={currentIndex}
                onSelect={handleSelectQuestion}
              />

              <div className="practice-sidebar-actions">
                {submitted && (
                  <>
                    <Button block type="primary" icon={<ReloadOutlined />} onClick={handleRetry}>
                      Làm lại đề này
                    </Button>
                    <Button block icon={<ArrowLeftOutlined />} onClick={navigateBack}>
                      Quay lại trang ôn tập
                    </Button>
                  </>
                )}
              </div>
            </Card>
          </aside>
        </div>
      </main>

      <div className="exam-palette-bar">
        <span>
          {submitted ? (
            <>
              Đúng <strong>{correctCount}/{totalQ}</strong> câu
            </>
          ) : (
            <>
              Đã làm <strong>{answeredCount}/{totalQ}</strong> câu
            </>
          )}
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
        <PracticeQuestionPalette
          questions={questions}
          answers={answers}
          flags={flags}
          evaluationMap={evaluationMap}
          submitted={submitted}
          currentIndex={currentIndex}
          onSelect={handleSelectQuestion}
        />
      </Drawer>

      <Modal
        title="Xác nhận nộp bài tự luyện"
        open={submitModalOpen}
        onOk={handleSubmitQuiz}
        onCancel={() => {
          if (!submitting) setSubmitModalOpen(false);
        }}
        confirmLoading={submitting}
        okText="Xác nhận nộp bài"
        cancelText="Tiếp tục luyện tập"
        width={520}
      >
        <div style={{ fontSize: 15, color: 'var(--text-primary)', marginBottom: 14 }}>
          Bạn đã chọn đáp án cho <strong>{answeredCount} / {totalQ} câu hỏi</strong>.
        </div>
        {unansweredCount > 0 ? (
          <div className="soft-banner soft-banner--amber">
            <div>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>
                Chú ý: Còn {unansweredCount} câu hỏi chưa chọn đáp án!
              </div>
              <div style={{ fontSize: 13.5 }}>
                Các câu chưa chọn sẽ được tính là chưa trả lời khi chấm điểm. Bạn có muốn nộp bài ngay không?
              </div>
            </div>
          </div>
        ) : (
          <div className="soft-banner soft-banner--green">
            Bạn đã chọn đầy đủ đáp án cho tất cả câu hỏi. Sẵn sàng xem điểm và lời giải chi tiết!
          </div>
        )}
      </Modal>

      <Modal
        title="Thoát phòng luyện tập?"
        open={exitModalOpen}
        onOk={navigateBack}
        onCancel={() => setExitModalOpen(false)}
        okText="Thoát phòng luyện"
        cancelText="Ở lại làm tiếp"
        okButtonProps={{ danger: true }}
        width={480}
      >
        <div style={{ fontSize: 14.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          Bạn đã chọn <strong>{answeredCount}/{totalQ}</strong> câu nhưng chưa nộp bài. {draftStatus === 'Đã lưu trong phiên này' ? 'Bạn có thể tiếp tục trong cùng phiên trình duyệt.' : draftStatus}
        </div>
      </Modal>
    </div>
  );
}
