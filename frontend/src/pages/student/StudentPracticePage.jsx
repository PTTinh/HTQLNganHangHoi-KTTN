import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Empty,
  Input,
  Modal,
  Popconfirm,
  Radio,
  Row,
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
  FileWordOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  SaveOutlined,
  SearchOutlined,
  ThunderboltOutlined,
  TrophyOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';
import PageHeader from '../../components/PageHeader';

export default function StudentPracticePage() {
  const [activeTab, setActiveTab] = useState('decks');

  const [decks, setDecks] = useState([]);
  const [loadingDecks, setLoadingDecks] = useState(false);
  const [decksError, setDecksError] = useState('');
  const [deckSearch, setDeckSearch] = useState('');
  const [startingDeckId, setStartingDeckId] = useState(null);
  const [deletingDeckId, setDeletingDeckId] = useState(null);

  const [parsing, setParsing] = useState(false);
  const [parsedData, setParsedData] = useState(null);
  const [deckTitle, setDeckTitle] = useState('');
  const [deckDescription, setDeckDescription] = useState('');
  const [deckTitleError, setDeckTitleError] = useState('');
  const [savingDeck, setSavingDeck] = useState(false);

  const [quizModal, setQuizModal] = useState({ visible: false, deck: null, questions: [] });
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizResult, setQuizResult] = useState(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);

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
    setParsedData(null);
    setDeckTitleError('');
    try {
      const res = await api.post('/student/practice/parse-file', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setParsedData(res.data);
      setDeckTitle(res.data.original_filename?.replace(/\.(docx|pdf)$/i, '') || 'Bộ đề tự ôn');
      message.success(`Đã bóc tách thành công ${res.data.total_parsed} câu hỏi từ file!`);
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể bóc tách file.');
    } finally {
      setParsing(false);
    }
  };

  const handleSaveDeck = async () => {
    if (!deckTitle.trim()) {
      setDeckTitleError('Vui lòng nhập tiêu đề cho bộ đề ôn tập.');
      message.warning('Vui lòng nhập tiêu đề cho bộ đề ôn tập!');
      return;
    }
    if (!parsedData || !parsedData.draft_questions?.length) {
      message.warning('Không có câu hỏi nào để lưu.');
      return;
    }

    setDeckTitleError('');
    setSavingDeck(true);
    try {
      await api.post('/student/practice/decks', {
        title: deckTitle.trim(),
        description: deckDescription.trim(),
        original_filename: parsedData.original_filename,
        questions: parsedData.draft_questions,
      });
      message.success('Đã lưu bộ đề ôn tập thành công!');
      setParsedData(null);
      setDeckTitle('');
      setDeckDescription('');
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
      message.success('Đã xóa bộ đề ôn tập.');
      void fetchDecks();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể xóa bộ đề.');
    } finally {
      setDeletingDeckId(null);
    }
  };

  const handleStartPractice = async (deck) => {
    setStartingDeckId(deck.id);
    try {
      const res = await api.get(`/student/practice/decks/${deck.id}`, { params: { shuffle: true } });
      setQuizModal({
        visible: true,
        deck: res.data.deck,
        questions: res.data.questions || [],
      });
      setQuizAnswers({});
      setQuizSubmitted(false);
      setQuizResult(null);
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể mở bài thi ôn tập.');
    } finally {
      setStartingDeckId(null);
    }
  };

  const handleStartMistakesPractice = () => {
    if (mistakes.length === 0) {
      message.info('Bạn chưa có câu hỏi sai nào trong sổ tay.');
      return;
    }

    const formattedQuestions = mistakes.map((m) => ({
      content: m.content,
      explanation: m.explanation,
      options: m.options,
    }));

    setQuizModal({
      visible: true,
      deck: { title: 'Luyện tập lại các câu hỏi đã từng làm sai' },
      questions: formattedQuestions,
    });
    setQuizAnswers({});
    setQuizSubmitted(false);
    setQuizResult(null);
  };

  const handleSubmitQuiz = async () => {
    if (quizModal.deck?.id) {
      setSubmittingQuiz(true);
      try {
        const payloadAnswers = Object.entries(quizAnswers).map(([idx, label]) => ({
          question_idx: parseInt(idx, 10),
          selected_label: label,
        }));

        const res = await api.post(`/student/practice/decks/${quizModal.deck.id}/submit`, {
          answers: payloadAnswers,
        });
        setQuizResult(res.data);
        setQuizSubmitted(true);
        void fetchDecks();
      } catch (err) {
        message.error(err.response?.data?.message || 'Lỗi khi nộp bài.');
      } finally {
        setSubmittingQuiz(false);
      }
    } else {
      const questions = quizModal.questions;
      const evaluated = questions.map((q, idx) => {
        const picked = quizAnswers[idx];
        const correctOpt = q.options?.find((o) => o.is_correct);
        const isRight = Boolean(picked && correctOpt && picked === correctOpt.label);
        return {
          question_idx: idx,
          content: q.content,
          options: q.options,
          explanation: q.explanation,
          selected_label: picked,
          correct_label: correctOpt?.label,
          is_correct: isRight,
        };
      });

      const correct = evaluated.filter((item) => item.is_correct).length;
      const score = questions.length > 0 ? Number(((correct / questions.length) * 10).toFixed(2)) : 0;
      setQuizResult({
        score,
        scale: 10.0,
        correct_count: correct,
        total_questions: questions.length,
        evaluated,
      });
      setQuizSubmitted(true);
    }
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

  const answeredQuizCount = useMemo(
    () => Object.keys(quizAnswers).filter((k) => Boolean(quizAnswers[k])).length,
    [quizAnswers],
  );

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
      width: 210,
      align: 'right',
      render: (_, r) => (
        <Space size={8}>
          <button
            type="button"
            className="pill-btn pill-btn--blue"
            disabled={startingDeckId === r.id}
            onClick={() => handleStartPractice(r)}
          >
            <PlayCircleOutlined /> {startingDeckId === r.id ? 'Đang mở...' : 'Luyện tập'}
          </button>
          <Popconfirm
            title="Xóa bộ đề ôn tập này?"
            description="Bộ đề sẽ bị xóa khỏi danh sách tự ôn tập của bạn."
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDeleteDeck(r.id)}
          >
            <button
              type="button"
              className="pill-btn pill-btn--red"
              disabled={deletingDeckId === r.id}
            >
              <DeleteOutlined /> {deletingDeckId === r.id ? 'Đang xóa' : 'Xóa'}
            </button>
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
                <Card className={`app-card student-practice-upload${parsedData ? ' is-reviewing' : ''}`} title="Tạo bộ đề ôn tập từ tài liệu">
                  {!parsedData ? (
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
                          Hệ thống tự động bóc tách câu hỏi, đáp án đúng và giải thích để bạn lưu thành bộ đề tự luyện ngay.
                        </div>
                        <Button type="primary" icon={<UploadOutlined />} loading={parsing}>
                          {parsing ? 'Đang bóc tách đề...' : 'Chọn file ôn tập của bạn'}
                        </Button>
                      </Upload.Dragger>
                    </div>
                  ) : (
                    <div>
                      <div
                        className="soft-banner soft-banner--green"
                        style={{
                          marginBottom: 16,
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 12,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 15 }}>
                            <CheckCircleOutlined style={{ marginRight: 8 }} />
                            Tài liệu đã bóc tách thành công · {parsedData.total_parsed} câu hỏi
                          </div>
                          <div style={{ fontSize: 12.5, marginTop: 2 }}>
                            Nguồn: {parsedData.original_filename}
                          </div>
                        </div>
                        <Space wrap>
                          <Button
                            disabled={savingDeck}
                            onClick={() => {
                              setParsedData(null);
                              setDeckTitleError('');
                            }}
                          >
                            Hủy bỏ
                          </Button>
                          <Button
                            type="primary"
                            icon={<SaveOutlined />}
                            loading={savingDeck}
                            onClick={handleSaveDeck}
                          >
                            Lưu thành bộ đề ôn tập
                          </Button>
                        </Space>
                      </div>

                      <Row gutter={[16, 12]} style={{ marginBottom: 16 }}>
                        <Col xs={24} md={14}>
                          <label htmlFor="practice-deck-title" className="student-field-label">
                            Tiêu đề bộ đề ôn tập <span style={{ color: '#dc2626' }}>*</span>
                          </label>
                          <Input
                            id="practice-deck-title"
                            placeholder="Nhập tiêu đề bộ đề ôn tập..."
                            value={deckTitle}
                            status={deckTitleError ? 'error' : ''}
                            onChange={(e) => {
                              setDeckTitle(e.target.value);
                              if (deckTitleError) setDeckTitleError('');
                            }}
                          />
                          {deckTitleError ? (
                            <div style={{ color: '#dc2626', fontSize: 12, marginTop: 4 }}>{deckTitleError}</div>
                          ) : null}
                        </Col>
                        <Col xs={24} md={10}>
                          <label htmlFor="practice-deck-description" className="student-field-label">
                            Ghi chú thêm (tùy chọn)
                          </label>
                          <Input
                            id="practice-deck-description"
                            placeholder="Ghi chú ngắn..."
                            value={deckDescription}
                            onChange={(e) => setDeckDescription(e.target.value)}
                          />
                        </Col>
                      </Row>

                      <div style={{ maxHeight: 420, overflowY: 'auto', paddingRight: 6, display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {parsedData.draft_questions?.map((q, idx) => (
                          <div
                            key={idx}
                            style={{
                              padding: 16,
                              background: '#f8fafc',
                              borderRadius: 12,
                              border: '1px solid #e2e8f0',
                            }}
                          >
                            <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 10 }}>
                              <span style={{ color: '#2269eb', marginRight: 6 }}>Câu {idx + 1}:</span>
                              <MathContent content={q.content} />
                            </div>
                            <div className="option-grid-2">
                              {q.options?.map((o) => (
                                <div
                                  key={o.label}
                                  className={`option-mini-box${o.is_correct ? ' is-correct' : ''}`}
                                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}
                                >
                                  <span>
                                    <strong>{o.label}.</strong> <MathContent content={o.content} />
                                  </span>
                                  {o.is_correct ? (
                                    <span style={{ color: '#059669', fontSize: 12, fontWeight: 700 }}>
                                      <CheckCircleOutlined /> Đúng
                                    </span>
                                  ) : null}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>

                {!parsedData && (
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

      <Modal
        title={
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingRight: 28 }}>
            <div>
              <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)' }}>
                {quizSubmitted ? 'Kết quả tự luyện' : 'Phòng luyện tập'}
              </div>
              <div style={{ fontSize: 13, fontWeight: 400, color: 'var(--text-muted)', marginTop: 2 }}>
                {quizModal.deck?.title} · {quizModal.questions.length} câu hỏi
              </div>
            </div>
            <span className="app-pill app-pill--blue">
              Đã chọn: {answeredQuizCount}/{quizModal.questions.length}
            </span>
          </div>
        }
        open={quizModal.visible}
        onCancel={() => {
          if (!submittingQuiz) setQuizModal({ visible: false, deck: null, questions: [] });
        }}
        width={860}
        footer={[
          <Button
            key="close"
            disabled={submittingQuiz}
            onClick={() => setQuizModal({ visible: false, deck: null, questions: [] })}
          >
            {quizSubmitted ? 'Đóng' : 'Thoát ra'}
          </Button>,
          !quizSubmitted ? (
            <Button
              key="submit"
              type="primary"
              loading={submittingQuiz}
              onClick={handleSubmitQuiz}
              icon={<CheckCircleOutlined />}
            >
              Nộp bài tự luyện
            </Button>
          ) : null,
        ]}
      >
        <div style={{ maxHeight: 560, overflowY: 'auto', paddingRight: 6 }}>
          {quizSubmitted && quizResult ? (
            <div
              className={`soft-banner ${quizResult.score >= 5 ? 'soft-banner--green' : 'soft-banner--amber'}`}
              style={{ marginBottom: 16 }}
            >
              <div style={{ fontWeight: 700, fontSize: 15 }}>
                Điểm số: {quizResult.score} / 10 ({quizResult.correct_count}/{quizResult.total_questions} câu đúng)
              </div>
              <div style={{ fontSize: 12.5, marginTop: 2 }}>
                Đáp án đúng được tô xanh; lựa chọn chưa đúng được tô đỏ kèm lời giải chi tiết.
              </div>
            </div>
          ) : (
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14 }}>
              Chọn một đáp án cho mỗi câu, sau đó bấm <strong>Nộp bài tự luyện</strong> để xem điểm và lời giải chi tiết.
            </div>
          )}

          {quizModal.questions.map((q, qIdx) => {
            const qKey = q.question_idx ?? qIdx;
            const evalItem = quizResult?.evaluated?.find((e) => e.question_idx === qKey);
            const isEvaluated = Boolean(evalItem);

            return (
              <div
                key={qIdx}
                style={{
                  padding: 16,
                  marginBottom: 14,
                  borderRadius: 12,
                  border: isEvaluated
                    ? evalItem.is_correct
                      ? '1px solid #86efac'
                      : '1px solid #fca5a5'
                    : '1px solid #e2e8f0',
                  background: isEvaluated
                    ? evalItem.is_correct
                      ? '#f0fdf4'
                      : '#fef2f2'
                    : '#ffffff',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 14 }}>
                    Câu {qIdx + 1}
                  </span>
                  {isEvaluated ? (
                    <span className={`app-pill ${evalItem.is_correct ? 'app-pill--green' : 'app-pill--red'}`}>
                      <span className="app-pill-dot" />
                      {evalItem.is_correct ? 'Đúng' : 'Sai'}
                    </span>
                  ) : null}
                </div>

                <div style={{ marginBottom: 12, fontSize: 14, color: 'var(--text-primary)', lineHeight: 1.6 }}>
                  <MathContent content={q.content} />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {q.options?.map((opt) => {
                    const isSelected = quizAnswers[qKey] === opt.label;
                    const isCorrectAnswer = isEvaluated && evalItem.correct_label === opt.label;
                    const isWrongSelected = isEvaluated && isSelected && !evalItem.is_correct;

                    return (
                      <div
                        key={opt.label || opt.id}
                        className={`exam-option${isSelected && !isEvaluated ? ' is-selected' : ''}`}
                        onClick={() => {
                          if (!quizSubmitted) {
                            setQuizAnswers((prev) => ({ ...prev, [qKey]: opt.label }));
                          }
                        }}
                        style={{
                          padding: '10px 12px',
                          cursor: quizSubmitted ? 'default' : 'pointer',
                          borderColor: isCorrectAnswer
                            ? '#16a34a'
                            : isWrongSelected
                              ? '#dc2626'
                              : undefined,
                          background: isCorrectAnswer
                            ? '#dcfce7'
                            : isWrongSelected
                              ? '#fee2e2'
                              : undefined,
                        }}
                      >
                        <Radio checked={isSelected} disabled={quizSubmitted} />
                        <span style={{ fontWeight: 700, minWidth: 20, color: 'var(--text-primary)' }}>
                          {opt.label}.
                        </span>
                        <div className="exam-option-content" style={{ flex: 1 }}>
                          <MathContent content={opt.content} />
                        </div>
                        {isCorrectAnswer ? (
                          <span className="app-pill app-pill--green">Đáp án đúng</span>
                        ) : null}
                        {isWrongSelected ? (
                          <span className="app-pill app-pill--red">Bạn đã chọn</span>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                {isEvaluated && (q.explanation || evalItem.explanation) ? (
                  <div className="explanation-box" style={{ marginTop: 12 }}>
                    <div style={{ fontWeight: 700, color: '#2269eb', fontSize: 12.5, marginBottom: 2 }}>
                      Lời giải chi tiết:
                    </div>
                    <MathContent content={q.explanation || evalItem.explanation} />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}
