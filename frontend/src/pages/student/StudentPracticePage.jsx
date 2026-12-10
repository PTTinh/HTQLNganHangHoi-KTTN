import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Button,
  Card,
  Empty,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Tabs,
  Upload,
  message,
} from 'antd';
import {
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
  ThunderboltOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';
import { useAuthStore } from '../../stores/authStore';
import { practiceDraftKey } from '../../utils/practiceRoomUtils';
import PageHeader from '../../components/PageHeader';
import PracticeDeckBrowser from '../../components/practice/PracticeDeckBrowser';
import PracticeDeckEditor from '../../components/practice/PracticeDeckEditor';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { normalizeDraftQuestions } from '../../utils/practiceDeckUtils';
import { serializePracticeExam } from '../../utils/practiceExamText';

const DECK_PAGE_SIZE = 8;

export default function StudentPracticePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const userId = useAuthStore(state => state.user?.id);
  const [activeTab, setActiveTab] = useState(() =>
    location.state?.activeTab === 'mistakes' ? 'mistakes' : 'decks',
  );

  const [decks, setDecks] = useState([]);
  const [loadingDecks, setLoadingDecks] = useState(true);
  const [decksError, setDecksError] = useState('');
  const [deckSearch, setDeckSearch] = useState('');
  const normalizedDeckSearch = deckSearch.trim();
  const debouncedDeckSearch = useDebouncedValue(normalizedDeckSearch, 300);
  const [deckPage, setDeckPage] = useState(1);
  const [deckTotal, setDeckTotal] = useState(0);
  const [selectedDeckId, setSelectedDeckId] = useState(null);
  const deckRequestRef = useRef(0);
  const [loadingEditDeckId, setLoadingEditDeckId] = useState(null);
  const [deletingDeckId, setDeletingDeckId] = useState(null);

  const [parsing, setParsing] = useState(false);
  const [editorState, setEditorState] = useState(null);
  const [deckTitleError, setDeckTitleError] = useState('');
  const [savingDeck, setSavingDeck] = useState(false);
  const editorCardRef = useRef(null);
  const editorSessionKey = activeTab === 'decks' ? editorState?.sessionKey : undefined;

  useEffect(() => {
    if (editorSessionKey) editorCardRef.current?.scrollIntoView({ block: 'start' });
  }, [editorSessionKey]);

  const [mistakes, setMistakes] = useState([]);
  const [loadingMistakes, setLoadingMistakes] = useState(false);
  const [mistakesError, setMistakesError] = useState('');
  const [mistakeSearch, setMistakeSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');

  const fetchDecks = useCallback(async (signal) => {
    const requestId = ++deckRequestRef.current;
    setLoadingDecks(true);
    setDecksError('');
    try {
      const { data } = await api.get('/student/practice/decks', {
        params: { page: deckPage, per_page: DECK_PAGE_SIZE, search: debouncedDeckSearch || undefined },
        signal,
      });
      if (signal?.aborted || requestId !== deckRequestRef.current) return;
      setDecks(data?.data || []);
      setDeckTotal(data?.total ?? 0);
      if (data?.last_page && deckPage > data.last_page) setDeckPage(data.last_page);
    } catch (err) {
      if (signal?.aborted || requestId !== deckRequestRef.current) return;
      const msg = err.response?.data?.message || 'Không thể tải danh sách bộ đề ôn tập.';
      setDecksError(msg);
      message.error(msg);
    } finally {
      if (!signal?.aborted && requestId === deckRequestRef.current) setLoadingDecks(false);
    }
  }, [deckPage, debouncedDeckSearch]);

  const fetchMistakes = useCallback(async () => {
    setLoadingMistakes(true);
    setMistakesError('');
    try {
      const res = await api.get('/student/practice/mistakes');
      setMistakes(res.data?.mistakes || []);
    } catch (err) {
      const msg = err.response?.data?.message || 'Không thể tải sổ tay câu hỏi sai.';
      setMistakesError(msg);
      message.error(msg);
    } finally {
      setLoadingMistakes(false);
    }
  }, []);

  useEffect(() => {
    if (normalizedDeckSearch !== debouncedDeckSearch) return;
    const controller = new AbortController();
    const load = setTimeout(() => void fetchDecks(controller.signal), 0);
    return () => {
      clearTimeout(load);
      controller.abort();
    };
  }, [fetchDecks, normalizedDeckSearch, debouncedDeckSearch]);

  useEffect(() => {
    const load = setTimeout(fetchMistakes, 0);
    return () => clearTimeout(load);
  }, [fetchMistakes]);

  const handleUploadFile = async (file) => {
    const formData = new FormData();
    formData.append('file', file);

    setParsing(true);
    setEditorState(null);
    setDeckTitleError('');
    try {
      const res = await api.post('/student/practice/parse-file', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const normalized = normalizeDraftQuestions(res.data.draft_questions || []);
      setEditorState({
        sessionKey: Date.now(),
        mode: 'create',
        deckId: null,
        originalFilename: res.data.original_filename || '',
        title: res.data.original_filename?.replace(/\.(docx|pdf)$/i, '') || 'Bộ đề tự ôn',
        description: '',
        questions: normalized,
        draftText: serializePracticeExam(normalized),
      });
      message.success(`Đã bóc tách thành công ${res.data.total_parsed} câu hỏi từ file!`);
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể bóc tách file.');
    } finally {
      setParsing(false);
    }
  };

  const handleStartEditDeck = async (deck) => {
    setLoadingEditDeckId(deck.id);
    setDeckTitleError('');
    try {
      const res = await api.get(`/student/practice/decks/${deck.id}`);
      const questions = normalizeDraftQuestions(res.data.questions || []);
      setEditorState({
        sessionKey: `edit-${deck.id}-${Date.now()}`,
        mode: 'edit',
        deckId: deck.id,
        originalFilename: res.data.deck?.original_filename || '',
        title: res.data.deck?.title || deck.title,
        description: res.data.deck?.description || '',
        questions,
        draftText: serializePracticeExam(questions),
      });
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể tải dữ liệu bộ đề.');
    } finally {
      setLoadingEditDeckId(null);
    }
  };

  const handleSaveDeck = async () => {
    if (!editorState) return;
    if (editorState.draftText.error) {
      message.warning(editorState.draftText.error);
      return;
    }
    if (!editorState.title.trim()) {
      setDeckTitleError('Vui lòng nhập tiêu đề cho bộ đề ôn tập.');
      message.warning('Vui lòng nhập tiêu đề cho bộ đề ôn tập!');
      return;
    }
    if (!editorState.questions?.length) {
      message.warning('Không có câu hỏi nào để lưu.');
      return;
    }

    const payload = {
      title: editorState.title.trim(),
      description: editorState.description.trim(),
      original_filename: editorState.originalFilename || null,
      questions: editorState.questions.map((q) => ({
        content: q.content,
        explanation: q.explanation || null,
        options: (q.options || []).map((opt) => ({
          label: opt.label,
          content: opt.content,
          is_correct: Boolean(opt.is_correct),
        })),
      })),
    };

    setDeckTitleError('');
    setSavingDeck(true);
    try {
      if (editorState.mode === 'edit' && editorState.deckId) {
        await api.put(`/student/practice/decks/${editorState.deckId}`, payload);
        void fetchDecks();
        message.success('Đã cập nhật bộ đề ôn tập thành công!');
      } else {
        const { data } = await api.post('/student/practice/decks', payload);
        setSelectedDeckId(data.deck?.id ?? null);
        setDeckSearch('');
        setDeckPage(1);
        if (deckPage === 1 && !debouncedDeckSearch) void fetchDecks();
        message.success('Đã lưu bộ đề ôn tập thành công!');
      }
      setEditorState(null);
    } catch (err) {
      message.error(err.response?.data?.message || 'Lỗi khi lưu bộ đề.');
    } finally {
      setSavingDeck(false);
    }
  };

  const handleDeleteDeck = async (id) => {
    setDeletingDeckId(id);
    try {
      await api.delete(`/student/practice/decks/${id}`);
      if (editorState?.deckId === id) {
        setEditorState(null);
      }
      message.success('Đã xóa bộ đề ôn tập.');
      setSelectedDeckId((current) => current === id ? null : current);
      await fetchDecks();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể xóa bộ đề.');
    } finally {
      setDeletingDeckId(null);
    }
  };

  const handleStartPractice = (deck) => {
    navigate(`/student/practice-room/${deck.id}`, {
      state: { deckTitle: deck.title, fromTab: 'decks' },
    });
  };

  const subjectOptions = useMemo(() => {
    const names = Array.from(new Set(mistakes.map((m) => m.subject || 'Chung')));
    return [
      { value: 'all', label: 'Tất cả môn học' },
      ...names.map((name) => ({ value: name, label: name })),
    ];
  }, [mistakes]);

  const filteredMistakes = useMemo(() => {
    const q = mistakeSearch.trim().toLowerCase();
    return mistakes.filter((m) => {
      const subj = m.subject || 'Chung';
      if (subjectFilter !== 'all' && subj !== subjectFilter) return false;
      if (!q) return true;
      return (m.content || '').toLowerCase().includes(q);
    });
  }, [mistakes, mistakeSearch, subjectFilter]);

  const filteredPractice = subjectFilter !== 'all' || Boolean(mistakeSearch.trim());
  const handleStartMistakesPractice = () => {
    if (!filteredMistakes.length) return;
    navigate('/student/practice-room/mistakes', {
      state: { fromTab: 'mistakes', mistakeIds: filteredPractice ? filteredMistakes.map(q => q.question_id) : [] },
    });
  };

  const renderDeckActions = (r) => {
    let continuing = false;
    try {
      const draft = JSON.parse(sessionStorage.getItem(practiceDraftKey(userId, r.id)));
      continuing = Boolean(draft && (draft.currentIndex > 0 || Object.keys(draft.answers || {}).length || Object.keys(draft.flags || {}).length));
    } catch {
      // The room validates drafts again against the current question set.
    }
    return (
      <div className="practice-deck-detail-actions">
        <Button
          type="primary"
          block
          icon={<PlayCircleOutlined aria-hidden="true" />}
          disabled={!r.question_count || deletingDeckId === r.id}
          onClick={() => handleStartPractice(r)}
        >
          {continuing ? 'Tiếp tục luyện tập' : 'Luyện tập'}
        </Button>
        <div>
          <Button
            type="text"
            icon={<EditOutlined aria-hidden="true" />}
            loading={loadingEditDeckId === r.id}
            disabled={deletingDeckId === r.id || (loadingEditDeckId !== null && loadingEditDeckId !== r.id)}
            onClick={() => handleStartEditDeck(r)}
          >
            Sửa bộ đề
          </Button>
          <Popconfirm
            title="Xóa bộ đề ôn tập này?"
            description="Bộ đề sẽ bị xóa khỏi danh sách tự ôn tập của bạn."
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDeleteDeck(r.id)}
          >
            <Button
              type="text"
              danger
              icon={<DeleteOutlined aria-hidden="true" />}
              loading={deletingDeckId === r.id}
              disabled={loadingEditDeckId === r.id || (deletingDeckId !== null && deletingDeckId !== r.id)}
            >
              Xóa bộ đề
            </Button>
          </Popconfirm>
        </div>
      </div>
    );
  };

  const mistakeColumns = [
    {
      title: 'Nội dung câu hỏi & Đáp án đúng',
      dataIndex: 'content',
      key: 'content',
      render: (content, r, idx) => (
        <div style={{ padding: '4px 0', minWidth: 280 }}>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 10 }}>
            <span style={{ color: 'var(--brand-primary)', fontWeight: 700, marginRight: 6 }}>Câu {idx + 1}:</span>
            <MathContent content={content} />
          </div>

          <div className="option-grid-2" style={{ marginBottom: r.explanation ? 10 : 0 }}>
            {r.options?.map((o) => (
              <div
                key={o.id || o.label}
                className={`option-mini-box${o.is_correct ? ' is-correct' : ''}`}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}
              >
                <div style={{ display: 'flex', gap: 6, alignItems: 'baseline' }}>
                  <strong>{o.label}.</strong>
                  <MathContent content={o.content} />
                </div>
                {o.is_correct ? (
                  <span style={{ fontSize: 11.5, color: 'var(--success)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                    <CheckCircleOutlined /> Đúng
                  </span>
                ) : null}
              </div>
            ))}
          </div>

          {r.explanation ? (
            <div className="explanation-box">
              <div style={{ fontWeight: 700, color: 'var(--brand-primary)', fontSize: 12.5, marginBottom: 2 }}>
                Lời giải chi tiết:
              </div>
              <MathContent content={r.explanation} />
            </div>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Môn học',
      dataIndex: 'subject',
      key: 'subject',
      width: 170,
      render: (s) => <span className="app-pill app-pill--purple">{s || 'Chung'}</span>,
    },
    {
      title: 'Số lần sai',
      dataIndex: 'fail_count',
      key: 'fail_count',
      width: 120,
      render: (cnt) => <span className="app-pill app-pill--red">{cnt} lần</span>,
    },
  ];

  if (editorState && activeTab === 'decks') {
    return (
      <div ref={editorCardRef} className="student-page student-practice practice-deck-review">
        <PracticeDeckEditor
          key={editorState.sessionKey}
          mode={editorState.mode}
          title={editorState.title}
          description={editorState.description}
          originalFilename={editorState.originalFilename}
          questions={editorState.questions}
          draftText={editorState.draftText}
          titleError={deckTitleError}
          saving={savingDeck}
          onTitleChange={(value) => {
            setEditorState((prev) => (prev ? { ...prev, title: value } : prev));
            if (deckTitleError) setDeckTitleError('');
          }}
          onDescriptionChange={(value) => {
            setEditorState((prev) => (prev ? { ...prev, description: value } : prev));
          }}
          onQuestionsChange={(updater) => {
            setEditorState((prev) => {
              if (!prev || prev.draftText.error) return prev;
              const nextQuestions =
                typeof updater === 'function' ? updater(prev.questions) : updater;
              return { ...prev, questions: nextQuestions, draftText: serializePracticeExam(nextQuestions) };
            });
          }}
          onTextChange={({ questions, ...draftText }) => {
            setEditorState((prev) => prev ? {
              ...prev,
              questions: questions ?? prev.questions,
              draftText,
            } : prev);
          }}
          onCancel={() => {
            setEditorState(null);
            setDeckTitleError('');
          }}
          onSave={handleSaveDeck}
        />
      </div>
    );
  }

  return (
    <div className="student-page student-practice">
      <PageHeader
        title="Tự ôn tập & Sổ tay câu sai"
        extra={
          <Space wrap>
            <Button
              icon={<ReloadOutlined />}
              loading={loadingDecks || loadingMistakes}
              onClick={() => {
                void fetchDecks();
                void fetchMistakes();
              }}
            >
              Làm mới
            </Button>
            {activeTab === 'mistakes' && filteredMistakes.length > 0 ? (
              <Button
                type="primary"
                icon={<ThunderboltOutlined />}
                onClick={handleStartMistakesPractice}
                style={{ background: 'var(--purple)', borderColor: 'var(--purple)', color: 'var(--on-accent)' }}
              >
                {filteredPractice ? 'Luyện các câu đang lọc' : 'Làm lại tất cả câu sai'} ({filteredMistakes.length})
              </Button>
            ) : null}
          </Space>
        }
      />

      <Tabs
        className="app-tabs"
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'decks',
            label: 'Bộ đề của tôi',
            children: (
              <PracticeDeckBrowser
                decks={decks}
                selectedId={selectedDeckId}
                onSelect={setSelectedDeckId}
                search={deckSearch}
                onSearch={(value) => { setDeckSearch(value); setDeckPage(1); }}
                pagination={{ current: deckPage, total: deckTotal, pageSize: DECK_PAGE_SIZE, onChange: setDeckPage }}
                loading={loadingDecks}
                error={decksError}
                onRetry={() => void fetchDecks()}
                renderActions={renderDeckActions}
                upload={
                  <Upload.Dragger
                    className="practice-deck-upload"
                    accept=".docx,.pdf"
                    disabled={parsing}
                    beforeUpload={(file) => { void handleUploadFile(file); return false; }}
                    showUploadList={false}
                  >
                    <UploadOutlined aria-hidden="true" /> {parsing ? 'Đang bóc tách đề...' : 'Tạo từ file'}
                  </Upload.Dragger>
                }
              />
            ),
          },
          {
            key: 'mistakes',
            label: 'Sổ tay câu sai',
            children: (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="soft-banner soft-banner--blue">
                  <div style={{ fontWeight: 700, marginBottom: 2 }}>
                    Hệ thống tự động thu thập các câu hỏi bạn từng chọn sai
                  </div>
                  <div style={{ fontSize: 13 }}>
                    Các câu hỏi bạn làm sai trong kỳ thi được tổng hợp tại đây để bạn xem lời giải và làm lại, tránh lặp lại lỗi sai.
                  </div>
                </div>

                {mistakesError ? (
                  <div
                    className="soft-banner soft-banner--red"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                    }}
                  >
                    <span>{mistakesError}</span>
                    <Button size="small" icon={<ReloadOutlined />} onClick={fetchMistakes}>
                      Thử lại
                    </Button>
                  </div>
                ) : null}

                <Card className="app-card" styles={{ body: { padding: 0 } }}>
                  <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)' }}>
                    <div className="app-toolbar" style={{ marginBottom: 0 }}>
                      <div className="app-toolbar-filters">
                        <Input
                          allowClear
                          prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
                          aria-label="Tìm câu hỏi sai"
                          placeholder="Tìm nội dung câu hỏi..."
                          value={mistakeSearch}
                          onChange={(e) => setMistakeSearch(e.target.value)}
                          style={{ width: 250 }}
                        />
                        <Select
                          aria-label="Lọc môn học"
                          value={subjectFilter}
                          onChange={setSubjectFilter}
                          options={subjectOptions}
                          style={{ width: 200 }}
                        />
                      </div>
                      {filteredMistakes.length > 0 ? (
                        <Button
                          type="primary"
                          icon={<ThunderboltOutlined />}
                          onClick={handleStartMistakesPractice}
                          style={{ background: 'var(--purple)', borderColor: 'var(--purple)', color: 'var(--on-accent)' }}
                        >
                          {filteredPractice ? 'Luyện các câu đang lọc' : 'Làm lại tất cả'} ({filteredMistakes.length})
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  <Table
                    className="app-table"
                    dataSource={filteredMistakes}
                    columns={mistakeColumns}
                    rowKey="question_id"
                    loading={loadingMistakes}
                    scroll={{ x: 'max-content' }}
                    pagination={{ pageSize: 8, showSizeChanger: false, hideOnSinglePage: true }}
                    locale={{
                      emptyText: (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description={
                            mistakes.length === 0
                              ? 'Tuyệt vời! Bạn chưa có câu hỏi nào bị sai trong sổ tay.'
                              : 'Không tìm thấy câu hỏi phù hợp với bộ lọc hiện tại.'
                          }
                        />
                      ),
                    }}
                  />
                </Card>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
