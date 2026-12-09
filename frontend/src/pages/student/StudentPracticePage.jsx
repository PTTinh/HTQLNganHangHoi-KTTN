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
  ArrowRightOutlined,
  BookOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  FileWordOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
  ThunderboltOutlined,
  TrophyOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';
import PageHeader from '../../components/PageHeader';
import PracticeDeckEditor from '../../components/practice/PracticeDeckEditor';
import { normalizeDraftQuestions } from '../../utils/practiceDeckUtils';
import { serializePracticeExam } from '../../utils/practiceExamText';

export default function StudentPracticePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState(() =>
    location.state?.activeTab === 'mistakes' ? 'mistakes' : 'decks',
  );

  const [decks, setDecks] = useState([]);
  const [loadingDecks, setLoadingDecks] = useState(false);
  const [decksError, setDecksError] = useState('');
  const [deckSearch, setDeckSearch] = useState('');
  const [loadingEditDeckId, setLoadingEditDeckId] = useState(null);
  const [deletingDeckId, setDeletingDeckId] = useState(null);

  const [parsing, setParsing] = useState(false);
  const [editorState, setEditorState] = useState(null);
  const [deckTitleError, setDeckTitleError] = useState('');
  const [savingDeck, setSavingDeck] = useState(false);
  const editorCardRef = useRef(null);

  const [mistakes, setMistakes] = useState([]);
  const [loadingMistakes, setLoadingMistakes] = useState(false);
  const [mistakesError, setMistakesError] = useState('');
  const [mistakeSearch, setMistakeSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');

  const fetchDecks = useCallback(async () => {
    setLoadingDecks(true);
    setDecksError('');
    try {
      const res = await api.get('/student/practice/decks');
      setDecks(res.data?.data || []);
    } catch (err) {
      const msg = err.response?.data?.message || 'Không thể tải danh sách bộ đề ôn tập.';
      setDecksError(msg);
      message.error(msg);
    } finally {
      setLoadingDecks(false);
    }
  }, []);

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
    const load = setTimeout(() => {
      void fetchDecks();
      void fetchMistakes();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchDecks, fetchMistakes]);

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
      requestAnimationFrame(() => {
        editorCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
        message.success('Đã cập nhật bộ đề ôn tập thành công!');
      } else {
        await api.post('/student/practice/decks', payload);
        message.success('Đã lưu bộ đề ôn tập thành công!');
      }
      setEditorState(null);
      void fetchDecks();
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
      void fetchDecks();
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

  const handleStartMistakesPractice = () => {
    if (mistakes.length === 0) {
      message.info('Bạn chưa có câu hỏi sai nào trong sổ tay.');
      return;
    }

    navigate('/student/practice-room/mistakes', {
      state: { mistakes, fromTab: 'mistakes' },
    });
  };

  const filteredDecks = useMemo(() => {
    const q = deckSearch.trim().toLowerCase();
    if (!q) return decks;
    return decks.filter(
      (d) =>
        (d.title || '').toLowerCase().includes(q)
        || (d.original_filename || '').toLowerCase().includes(q),
    );
  }, [decks, deckSearch]);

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

  const deckColumns = [
    {
      title: 'Tên bộ đề ôn tập',
      dataIndex: 'title',
      key: 'title',
      render: (t, r) => (
        <div>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 13.5 }}>{t}</div>
          {r.original_filename ? (
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Nguồn: {r.original_filename}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Số câu hỏi',
      dataIndex: 'question_count',
      key: 'question_count',
      width: 120,
      render: (c) => <span className="app-pill app-pill--blue">{c} câu</span>,
    },
    {
      title: 'Đã luyện',
      dataIndex: 'attempts_count',
      key: 'attempts_count',
      width: 110,
      render: (c) => <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{c || 0} lần</span>,
    },
    {
      title: 'Điểm cao nhất',
      dataIndex: 'best_score',
      key: 'best_score',
      width: 150,
      render: (s) => {
        if (s == null) return <span style={{ color: '#94a3b8' }}>—</span>;
        const pillClass = s >= 8 ? 'app-pill--green' : s >= 5 ? 'app-pill--blue' : 'app-pill--amber';
        return (
          <span className={`app-pill ${pillClass}`} style={{ fontWeight: 700 }}>
            <TrophyOutlined /> {Number(s).toFixed(2)} / 10
          </span>
        );
      },
    },
    {
      title: 'Lần gần nhất',
      dataIndex: 'last_score',
      key: 'last_score',
      width: 130,
      render: (s) =>
        s != null ? (
          <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{Number(s).toFixed(2)} đ</span>
        ) : (
          <span style={{ color: '#94a3b8' }}>—</span>
        ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 270,
      align: 'right',
      render: (_, r) => (
        <Space size={6}>
          <Button
            size="small"
            className="pill-btn pill-btn--blue"
            icon={<PlayCircleOutlined />}
            onClick={() => handleStartPractice(r)}
          >
            Luyện tập
          </Button>
          <Button
            size="small"
            className="pill-btn pill-btn--amber"
            icon={<EditOutlined />}
            loading={loadingEditDeckId === r.id}
            onClick={() => handleStartEditDeck(r)}
          >
            Sửa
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
              size="small"
              className="pill-btn pill-btn--red"
              icon={<DeleteOutlined />}
              loading={deletingDeckId === r.id}
            >
              Xóa
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const mistakeColumns = [
    {
      title: 'Nội dung câu hỏi & Đáp án đúng',
      dataIndex: 'content',
      key: 'content',
      render: (content, r, idx) => (
        <div style={{ padding: '4px 0', minWidth: 280 }}>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 10 }}>
            <span style={{ color: '#2269eb', fontWeight: 700, marginRight: 6 }}>Câu {idx + 1}:</span>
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
                  <span style={{ fontSize: 11.5, color: '#059669', fontWeight: 700, whiteSpace: 'nowrap' }}>
                    <CheckCircleOutlined /> Đúng
                  </span>
                ) : null}
              </div>
            ))}
          </div>

          {r.explanation ? (
            <div className="explanation-box">
              <div style={{ fontWeight: 700, color: '#2269eb', fontSize: 12.5, marginBottom: 2 }}>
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

  return (
    <div className="student-page student-practice">
      <PageHeader
        title="Trung Tâm Tự Ôn Tập & Sổ Tay Câu Sai"
        subtitle="Tải lên đề thi cá nhân để tự luyện hoặc làm lại các câu hỏi từng trả lời sai."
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
            {activeTab === 'mistakes' && mistakes.length > 0 ? (
              <Button
                type="primary"
                icon={<ThunderboltOutlined />}
                onClick={handleStartMistakesPractice}
                style={{ background: '#7c3aed', borderColor: '#7c3aed' }}
              >
                Làm lại tất cả câu sai ({mistakes.length})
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
            label: (
              <Space size={6}>
                <FileWordOutlined />
                <span>Tự tạo Đề từ File & Bộ đề của tôi ({decks.length})</span>
              </Space>
            ),
            children: (
              <div className="student-practice-decks">
                <div
                  ref={editorCardRef}
                  style={{
                    minWidth: 0,
                    gridColumn: editorState ? '1 / -1' : undefined,
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <Card
                    className={`app-card student-practice-upload${editorState ? ' is-reviewing' : ''}`}
                    style={{ flex: 1 }}
                    title={
                      editorState?.mode === 'edit'
                        ? 'Chỉnh sửa bộ đề ôn tập'
                        : 'Tạo bộ đề ôn tập từ tài liệu'
                    }
                  >
                    {!editorState ? (
                      <div className="upload-dropzone">
                        <Upload.Dragger
                          accept=".docx,.pdf"
                          disabled={parsing}
                          beforeUpload={(file) => {
                            handleUploadFile(file);
                            return false;
                          }}
                          showUploadList={false}
                          style={{ background: 'transparent', border: 'none' }}
                        >
                          <div className="upload-dropzone-icon">
                            <FileWordOutlined />
                          </div>
                          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
                            Kéo thả file đề trắc nghiệm Word (.docx) hoặc PDF (.pdf) vào đây
                          </div>
                          <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', maxWidth: 560, margin: '0 auto 18px' }}>
                            Hệ thống tự động bóc tách câu hỏi, cho phép bạn chọn hoặc chỉnh sửa đáp án đúng trước khi lưu thành bộ đề tự luyện.
                          </div>
                          <Button type="primary" icon={<UploadOutlined />} loading={parsing}>
                            {parsing ? 'Đang bóc tách đề...' : 'Chọn file ôn tập của bạn'}
                          </Button>
                        </Upload.Dragger>
                      </div>
                    ) : (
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
                    )}
                  </Card>
                </div>

                {!editorState && (
                  <Card className="app-card student-practice-notebook" title={<Space><BookOutlined /> Sổ tay câu sai</Space>}>
                    <span className="student-notebook-count">{mistakes.length}</span>
                    <h3>Câu hỏi cần ôn lại</h3>
                    <p>Xem lại lời giải và luyện tập các câu hỏi bạn từng trả lời sai để củng cố kiến thức.</p>
                    <Button block icon={<ArrowRightOutlined />} onClick={() => setActiveTab('mistakes')}>Mở sổ tay câu sai</Button>
                    <div className="student-practice-hint"><CheckCircleOutlined /> Ôn tập từng chút, tiến bộ mỗi ngày.</div>
                  </Card>
                )}

                {decksError ? (
                  <div
                    className="soft-banner soft-banner--red"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                    }}
                  >
                    <span>{decksError}</span>
                    <Button size="small" icon={<ReloadOutlined />} onClick={fetchDecks}>
                      Thử lại
                    </Button>
                  </div>
                ) : null}

                <Card
                  className="app-card student-practice-saved"
                  title="Danh sách các bộ đề ôn tập đã lưu"
                  extra={
                    <Input
                      allowClear
                      prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                      aria-label="Tìm bộ đề ôn tập"
                      placeholder="Tìm bộ đề..."
                      value={deckSearch}
                      onChange={(e) => setDeckSearch(e.target.value)}
                      style={{ width: 220, maxWidth: '100%' }}
                    />
                  }
                  styles={{ body: { padding: 0 } }}
                >
                  <Table
                    className="app-table"
                    dataSource={filteredDecks}
                    columns={deckColumns}
                    rowKey="id"
                    loading={loadingDecks}
                    scroll={{ x: 'max-content' }}
                    pagination={{ pageSize: 8, showSizeChanger: false, hideOnSinglePage: true }}
                    locale={{
                      emptyText: (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description={
                            decks.length === 0
                              ? 'Bạn chưa tạo bộ đề ôn tập nào. Hãy tải file Word/PDF lên ở phía trên.'
                              : 'Không tìm thấy bộ đề phù hợp.'
                          }
                        />
                      ),
                    }}
                  />
                </Card>
              </div>
            ),
          },
          {
            key: 'mistakes',
            label: (
              <Space size={6}>
                <BookOutlined />
                <span>Sổ tay Câu hỏi sai ({mistakes.length})</span>
              </Space>
            ),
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
                  <div style={{ padding: '14px 18px', borderBottom: '1px solid #eef2f7' }}>
                    <div className="app-toolbar" style={{ marginBottom: 0 }}>
                      <div className="app-toolbar-filters">
                        <Input
                          allowClear
                          prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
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
                      {mistakes.length > 0 ? (
                        <Button
                          type="primary"
                          icon={<ThunderboltOutlined />}
                          onClick={handleStartMistakesPractice}
                          style={{ background: '#7c3aed', borderColor: '#7c3aed' }}
                        >
                          Làm lại tất cả ({mistakes.length})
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
