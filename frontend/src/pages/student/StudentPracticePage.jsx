import { useCallback, useEffect, useState } from 'react';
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
  Space,
  Table,
  Tabs,
  Upload,
  message,
} from 'antd';
import {
  BookOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  FileWordOutlined,
  PlayCircleOutlined,
  SaveOutlined,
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

  const [parsing, setParsing] = useState(false);
  const [parsedData, setParsedData] = useState(null);
  const [deckTitle, setDeckTitle] = useState('');
  const [deckDescription, setDeckDescription] = useState('');
  const [savingDeck, setSavingDeck] = useState(false);

  const [quizModal, setQuizModal] = useState({ visible: false, deck: null, questions: [] });
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizResult, setQuizResult] = useState(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);

  const [mistakes, setMistakes] = useState([]);
  const [loadingMistakes, setLoadingMistakes] = useState(false);

  const fetchDecks = useCallback(async () => {
    setLoadingDecks(true);
    try {
      const res = await api.get('/student/practice/decks');
      setDecks(res.data?.data || []);
    } catch {
      message.error('Không thể tải danh sách bộ đề ôn tập.');
    } finally {
      setLoadingDecks(false);
    }
  }, []);

  const fetchMistakes = useCallback(async () => {
    setLoadingMistakes(true);
    try {
      const res = await api.get('/student/practice/mistakes');
      setMistakes(res.data?.mistakes || []);
    } catch {
      message.error('Không thể tải sổ tay câu hỏi sai.');
    } finally {
      setLoadingMistakes(false);
    }
  }, []);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchDecks();
      fetchMistakes();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchDecks, fetchMistakes]);

  const handleUploadFile = async (file) => {
    const formData = new FormData();
    formData.append('file', file);

    setParsing(true);
    setParsedData(null);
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
      message.warning('Vui lòng nhập tiêu đề cho bộ đề ôn tập!');
      return;
    }
    if (!parsedData || !parsedData.draft_questions?.length) {
      message.warning('Không có câu hỏi nào để lưu.');
      return;
    }

    setSavingDeck(true);
    try {
      await api.post('/student/practice/decks', {
        title: deckTitle,
        description: deckDescription,
        original_filename: parsedData.original_filename,
        questions: parsedData.draft_questions,
      });
      message.success('Đã lưu bộ đề ôn tập thành công!');
      setParsedData(null);
      setDeckTitle('');
      setDeckDescription('');
      fetchDecks();
    } catch (err) {
      message.error(err.response?.data?.message || 'Lỗi khi lưu bộ đề.');
    } finally {
      setSavingDeck(false);
    }
  };

  const handleDeleteDeck = async (id) => {
    try {
      await api.delete(`/student/practice/decks/${id}`);
      message.success('Đã xóa bộ đề ôn tập.');
      fetchDecks();
    } catch {
      message.error('Không thể xóa bộ đề.');
    }
  };

  const handleStartPractice = async (deck) => {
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
    } catch {
      message.error('Không thể mở bài thi ôn tập.');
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
        fetchDecks();
      } catch {
        message.error('Lỗi khi nộp bài.');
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

  const deckColumns = [
    {
      title: 'Tên bộ đề ôn tập',
      dataIndex: 'title',
      key: 'title',
      render: (t, r) => (
        <div>
          <div style={{ fontWeight: 600, color: '#0f172a', fontSize: 13.5 }}>{t}</div>
          {r.original_filename ? (
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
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
      render: (c) => <span style={{ color: '#475569' }}>{c || 0} lần</span>,
    },
    {
      title: 'Điểm cao nhất',
      dataIndex: 'best_score',
      key: 'best_score',
      width: 145,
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
      width: 125,
      render: (s) => (
        s != null
          ? <span style={{ fontWeight: 600, color: '#0f172a' }}>{Number(s).toFixed(2)} đ</span>
          : <span style={{ color: '#94a3b8' }}>—</span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 165,
      align: 'right',
      render: (_, r) => (
        <Space size={12}>
          <Button
            type="link"
            size="small"
            icon={<PlayCircleOutlined />}
            style={{ padding: 0, fontWeight: 600 }}
            onClick={() => handleStartPractice(r)}
          >
            Luyện tập
          </Button>
          <Popconfirm
            title="Xóa bộ đề ôn tập này?"
            okText="Xóa"
            cancelText="Hủy"
            onConfirm={() => handleDeleteDeck(r.id)}
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />} style={{ padding: 0 }}>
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
        <div style={{ padding: '4px 0' }}>
          <div style={{ fontWeight: 600, color: '#0f172a', marginBottom: 8 }}>
            <span style={{ color: '#2563eb', marginRight: 6 }}>Câu {idx + 1}:</span>
            <MathContent content={content} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: r.explanation ? 10 : 0 }}>
            {r.options?.map((o) => (
              <div
                key={o.id || o.label}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  border: o.is_correct ? '1px solid #86efac' : '1px solid #e2e8f0',
                  background: o.is_correct ? '#f0fdf4' : '#ffffff',
                  color: o.is_correct ? '#15803d' : '#475569',
                  fontWeight: o.is_correct ? 600 : 400,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  fontSize: 13,
                }}
              >
                <div style={{ display: 'flex', gap: 6, alignItems: 'baseline' }}>
                  <span>{o.label}.</span>
                  <MathContent content={o.content} />
                </div>
                {o.is_correct ? (
                  <span style={{ fontSize: 11.5, color: '#16a34a', fontWeight: 600, whiteSpace: 'nowrap' }}>
                    <CheckCircleOutlined /> Đáp án đúng
                  </span>
                ) : null}
              </div>
            ))}
          </div>

          {r.explanation ? (
            <div className="soft-banner soft-banner--blue" style={{ padding: '8px 12px', fontSize: 12.5 }}>
              <div style={{ fontWeight: 600, marginBottom: 2 }}>Lời giải chi tiết:</div>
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
    <div>
      <PageHeader
        title="Trung Tâm Tự Ôn Tập & Sổ Tay Câu Sai"
        subtitle="Luyện tập chủ động, củng cố kiến thức và tiến bộ mỗi ngày."
        extra={
          activeTab === 'mistakes' && mistakes.length > 0 ? (
            <Button
              type="primary"
              icon={<ThunderboltOutlined />}
              onClick={handleStartMistakesPractice}
              style={{ background: '#7c3aed', borderColor: '#7c3aed' }}
            >
              Làm lại tất cả câu sai ({mistakes.length})
            </Button>
          ) : null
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
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <Card className="app-card">
                  {!parsedData ? (
                    <Upload.Dragger
                      accept=".docx,.pdf"
                      beforeUpload={(file) => {
                        handleUploadFile(file);
                        return false;
                      }}
                      showUploadList={false}
                      style={{
                        background: '#f8fafc',
                        border: '1.5px dashed #cbd5e1',
                        borderRadius: 12,
                        padding: '28px 20px',
                      }}
                    >
                      <div
                        style={{
                          width: 56,
                          height: 56,
                          borderRadius: 14,
                          background: '#eff6ff',
                          color: '#2563eb',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 26,
                          marginBottom: 14,
                        }}
                      >
                        <FileWordOutlined />
                      </div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
                        Kéo thả file đề trắc nghiệm Word (.docx) hoặc PDF (.pdf) vào đây
                      </div>
                      <div style={{ fontSize: 13.5, color: '#64748b', maxWidth: 560, margin: '0 auto 18px' }}>
                        Hệ thống tự động bóc tách câu hỏi, đáp án đúng và giải thích để bạn tạo thành bộ đề tự luyện ngay.
                      </div>
                      <Button type="primary" icon={<UploadOutlined />} loading={parsing}>
                        Chọn file ôn tập của bạn
                      </Button>
                    </Upload.Dragger>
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
                        <Space>
                          <Button onClick={() => setParsedData(null)}>Hủy bỏ</Button>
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
                          <div style={{ fontSize: 12.5, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
                            Tiêu đề bộ đề ôn tập
                          </div>
                          <Input
                            placeholder="Nhập tiêu đề bộ đề ôn tập..."
                            value={deckTitle}
                            onChange={(e) => setDeckTitle(e.target.value)}
                          />
                        </Col>
                        <Col xs={24} md={10}>
                          <div style={{ fontSize: 12.5, fontWeight: 600, color: '#334155', marginBottom: 6 }}>
                            Ghi chú thêm (tùy chọn)
                          </div>
                          <Input
                            placeholder="Ghi chú ngắn..."
                            value={deckDescription}
                            onChange={(e) => setDeckDescription(e.target.value)}
                          />
                        </Col>
                      </Row>

                      <div style={{ maxHeight: 400, overflowY: 'auto', paddingRight: 6, display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {parsedData.draft_questions?.map((q, idx) => (
                          <div
                            key={idx}
                            style={{
                              padding: 14,
                              background: '#f8fafc',
                              borderRadius: 10,
                              border: '1px solid #e2e8f0',
                            }}
                          >
                            <div style={{ fontWeight: 600, color: '#0f172a', marginBottom: 8 }}>
                              Câu {idx + 1}: <MathContent content={q.content} />
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                              {q.options?.map((o) => (
                                <div
                                  key={o.label}
                                  style={{
                                    padding: '6px 10px',
                                    borderRadius: 6,
                                    border: o.is_correct ? '1px solid #86efac' : '1px solid #e2e8f0',
                                    background: o.is_correct ? '#f0fdf4' : '#ffffff',
                                    color: o.is_correct ? '#15803d' : '#475569',
                                    fontWeight: o.is_correct ? 600 : 400,
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    fontSize: 13,
                                  }}
                                >
                                  <span>
                                    {o.label}. <MathContent content={o.content} />
                                  </span>
                                  {o.is_correct ? (
                                    <span style={{ color: '#16a34a', fontSize: 12 }}>
                                      <CheckCircleOutlined /> Đáp án đúng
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

                <Card
                  className="app-card"
                  title="Danh sách các bộ đề ôn tập đã lưu"
                  styles={{ body: { padding: 0 } }}
                >
                  <Table
                    className="app-table"
                    dataSource={decks}
                    columns={deckColumns}
                    rowKey="id"
                    loading={loadingDecks}
                    pagination={{ pageSize: 8, showSizeChanger: false, hideOnSinglePage: true }}
                    locale={{
                      emptyText: (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description="Bạn chưa tạo bộ đề ôn tập nào. Hãy tải file Word/PDF lên ở phía trên."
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
                  <div style={{ fontWeight: 600, marginBottom: 2 }}>
                    Hệ thống tự động thu thập các câu hỏi bạn từng chọn sai
                  </div>
                  <div style={{ fontSize: 13 }}>
                    Các câu hỏi bạn làm sai trong kỳ thi được tổng hợp tại đây để bạn xem lời giải và làm lại, tránh lặp lại lỗi sai.
                  </div>
                </div>

                <Card className="app-card" styles={{ body: { padding: 0 } }}>
                  <Table
                    className="app-table"
                    dataSource={mistakes}
                    columns={mistakeColumns}
                    rowKey="question_id"
                    loading={loadingMistakes}
                    pagination={{ pageSize: 8, showSizeChanger: false, hideOnSinglePage: true }}
                    locale={{
                      emptyText: (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description="Tuyệt vời! Bạn chưa có câu hỏi nào bị sai trong sổ tay."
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
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, color: '#0f172a' }}>
              {quizSubmitted ? 'Kết quả tự luyện' : 'Phòng luyện tập'}
            </div>
            <div style={{ fontSize: 13, fontWeight: 400, color: '#64748b', marginTop: 2 }}>
              {quizModal.deck?.title} · {quizModal.questions.length} câu hỏi
            </div>
          </div>
        }
        open={quizModal.visible}
        onCancel={() => setQuizModal({ visible: false, deck: null, questions: [] })}
        width={850}
        footer={[
          <Button key="close" onClick={() => setQuizModal({ visible: false, deck: null, questions: [] })}>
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
            <div style={{ fontSize: 13, color: '#64748b', marginBottom: 14 }}>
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
                  <span style={{ fontWeight: 700, color: '#0f172a', fontSize: 14 }}>Câu {qIdx + 1}</span>
                  {isEvaluated ? (
                    <span className={`app-pill ${evalItem.is_correct ? 'app-pill--green' : 'app-pill--red'}`}>
                      {evalItem.is_correct ? 'Đúng' : 'Sai'}
                    </span>
                  ) : null}
                </div>

                <div style={{ marginBottom: 12, fontSize: 14, color: '#0f172a' }}>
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
                        onClick={() => {
                          if (!quizSubmitted) {
                            setQuizAnswers((prev) => ({ ...prev, [qKey]: opt.label }));
                          }
                        }}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 8,
                          cursor: quizSubmitted ? 'default' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          border: isCorrectAnswer
                            ? '1.5px solid #16a34a'
                            : isWrongSelected
                              ? '1.5px solid #dc2626'
                              : isSelected
                                ? '1.5px solid #2563eb'
                                : '1px solid #e2e8f0',
                          background: isCorrectAnswer
                            ? '#dcfce7'
                            : isWrongSelected
                              ? '#fee2e2'
                              : isSelected
                                ? '#eff6ff'
                                : '#ffffff',
                        }}
                      >
                        <Radio checked={isSelected} disabled={quizSubmitted} />
                        <span style={{ fontWeight: 700, minWidth: 20, color: '#0f172a' }}>{opt.label}.</span>
                        <div style={{ flex: 1 }}>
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
                  <div className="soft-banner soft-banner--blue" style={{ marginTop: 12, padding: '10px 12px', fontSize: 13 }}>
                    <div style={{ fontWeight: 600, marginBottom: 2 }}>Lời giải chi tiết:</div>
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
