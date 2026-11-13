import React, { useCallback, useEffect, useState } from 'react';
import {
  Tabs,
  Card,
  Row,
  Col,
  Upload,
  Button,
  Table,
  Tag,
  Space,
  Input,
  Modal,
  message,
  Typography,
  Radio,
  Popconfirm,
  Alert,
} from 'antd';
import {
  UploadOutlined,
  FileWordOutlined,
  PlayCircleOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  BookOutlined,
  ThunderboltOutlined,
  SaveOutlined,
  TrophyOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';

const { Title, Text, Paragraph } = Typography;

export default function StudentPracticePage() {
  const [activeTab, setActiveTab] = useState('decks');

  // Decks state
  const [decks, setDecks] = useState([]);
  const [loadingDecks, setLoadingDecks] = useState(false);

  // File parse state
  const [parsing, setParsing] = useState(false);
  const [parsedData, setParsedData] = useState(null);
  const [deckTitle, setDeckTitle] = useState('');
  const [deckDescription, setDeckDescription] = useState('');
  const [savingDeck, setSavingDeck] = useState(false);

  // Practice Quiz Room state
  const [quizModal, setQuizModal] = useState({ visible: false, deck: null, questions: [] });
  const [quizAnswers, setQuizAnswers] = useState({}); // { [qIdx]: 'A' }
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizResult, setQuizResult] = useState(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);

  // Mistake Notebook state
  const [mistakes, setMistakes] = useState([]);
  const [loadingMistakes, setLoadingMistakes] = useState(false);

  const fetchDecks = useCallback(async () => {
    setLoadingDecks(true);
    try {
      const res = await api.get('/student/practice/decks');
      setDecks(res.data.data || []);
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
      setMistakes(res.data.mistakes || []);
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

    // Convert mistakes into a temporary quiz format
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
    // If it's a real deck, submit to backend to track score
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
      // Local evaluation for mistakes practice
      const questions = quizModal.questions;
      const evaluated = questions.map((q, idx) => {
        const picked = quizAnswers[idx];
        const correctOpt = q.options?.find((o) => o.is_correct);
        const isRight = picked && correctOpt && picked === correctOpt.label;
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
          <div style={{ fontWeight: 600 }}>{t}</div>
          {r.original_filename && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              File gốc: {r.original_filename}
            </Text>
          )}
        </div>
      ),
    },
    {
      title: 'Số câu hỏi',
      dataIndex: 'question_count',
      key: 'question_count',
      width: 120,
      render: (c) => <Tag color="blue">{c} câu</Tag>,
    },
    {
      title: 'Đã luyện',
      dataIndex: 'attempts_count',
      key: 'attempts_count',
      width: 100,
      render: (c) => `${c || 0} lần`,
    },
    {
      title: 'Điểm cao nhất',
      dataIndex: 'best_score',
      key: 'best_score',
      width: 130,
      render: (s) => (
        s !== null ? (
          <Tag color={s >= 8 ? 'green' : s >= 5 ? 'blue' : 'orange'} style={{ fontWeight: 'bold' }}>
            <TrophyOutlined /> {Number(s).toFixed(2)} / 10
          </Tag>
        ) : '---'
      ),
    },
    {
      title: 'Lần gần nhất',
      dataIndex: 'last_score',
      key: 'last_score',
      width: 120,
      render: (s) => (s !== null ? `${Number(s).toFixed(2)} điểm` : '---'),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 180,
      align: 'right',
      render: (_, r) => (
        <Space>
          <Button
            size="small"
            type="primary"
            icon={<PlayCircleOutlined />}
            onClick={() => handleStartPractice(r)}
          >
            Luyện tập
          </Button>
          <Popconfirm title="Xóa bộ đề ôn tập này?" onConfirm={() => handleDeleteDeck(r.id)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const mistakeColumns = [
    {
      title: 'Nội dung câu hỏi',
      dataIndex: 'content',
      key: 'content',
      render: (content, r) => (
        <div>
          <MathContent content={content} />
          <div style={{ marginTop: 8, fontSize: 13 }}>
            <Space size="large" wrap>
              {r.options?.map((o) => (
                <div
                  key={o.id || o.label}
                  style={{
                    color: o.is_correct ? '#389e0d' : '#595959',
                    fontWeight: o.is_correct ? 'bold' : 'normal',
                  }}
                >
                  {o.label}. <MathContent content={o.content} /> {o.is_correct && <CheckCircleOutlined />}
                </div>
              ))}
            </Space>
          </div>
          {r.explanation && (
            <div style={{ marginTop: 6, fontSize: 12, color: '#1677ff' }}>
              <b>Giải thích:</b> <MathContent content={r.explanation} />
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Môn học',
      dataIndex: 'subject',
      key: 'subject',
      width: 160,
      render: (s) => <Tag color="cyan">{s}</Tag>,
    },
    {
      title: 'Số lần sai',
      dataIndex: 'fail_count',
      key: 'fail_count',
      width: 110,
      render: (cnt) => <Tag color="red">{cnt} lần</Tag>,
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>Trung Tâm Tự Ôn Tập & Sổ Tay Câu Sai</Title>
          <Text type="secondary">Tự tạo đề từ file Word/PDF cá nhân hoặc ôn lại các câu hỏi đã từng làm sai trong kỳ thi</Text>
        </div>
        {activeTab === 'mistakes' && mistakes.length > 0 && (
          <Button
            type="primary"
            icon={<ThunderboltOutlined />}
            onClick={handleStartMistakesPractice}
            style={{ background: '#722ed1' }}
          >
            Làm lại tất cả câu sai ({mistakes.length})
          </Button>
        )}
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'decks',
            label: (
              <span>
                <FileWordOutlined />
                Tự tạo Đề từ File & Bộ đề của tôi ({decks.length})
              </span>
            ),
            children: (
              <div>
                {/* Upload Section */}
                <Card style={{ marginBottom: 20, borderRadius: 12 }}>
                  {!parsedData ? (
                    <Upload.Dragger
                      accept=".docx,.pdf"
                      beforeUpload={(file) => {
                        handleUploadFile(file);
                        return false;
                      }}
                      showUploadList={false}
                      style={{ padding: 24 }}
                    >
                      <p className="ant-upload-drag-icon">
                        <FileWordOutlined style={{ fontSize: 48, color: '#1677ff' }} />
                      </p>
                      <Title level={4}>Kéo thả file đề trắc nghiệm Word (.docx) hoặc PDF (.pdf) vào đây</Title>
                      <Paragraph type="secondary">
                        Hệ thống tự động bóc tách câu hỏi, đáp án đúng và giải thích để bạn có thể làm bài trắc nghiệm ngay.
                      </Paragraph>
                      <Button type="primary" icon={<UploadOutlined />} loading={parsing}>
                        Chọn file ôn tập của bạn
                      </Button>
                    </Upload.Dragger>
                  ) : (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                        <Space>
                          <CheckCircleOutlined style={{ color: '#52c41a', fontSize: 20 }} />
                          <span style={{ fontWeight: 600, fontSize: 16 }}>
                            Đã bóc tách {parsedData.total_parsed} câu hỏi từ: {parsedData.original_filename}
                          </span>
                        </Space>
                        <Space>
                          <Button onClick={() => setParsedData(null)}>Hủy bỏ</Button>
                          <Button type="primary" icon={<SaveOutlined />} loading={savingDeck} onClick={handleSaveDeck}>
                            Lưu thành bộ đề ôn tập
                          </Button>
                        </Space>
                      </div>

                      <Row gutter={16} style={{ marginBottom: 16 }}>
                        <Col span={14}>
                          <Input
                            placeholder="Tiêu đề bộ đề ôn tập..."
                            value={deckTitle}
                            onChange={(e) => setDeckTitle(e.target.value)}
                          />
                        </Col>
                        <Col span={10}>
                          <Input
                            placeholder="Ghi chú thêm (tùy chọn)..."
                            value={deckDescription}
                            onChange={(e) => setDeckDescription(e.target.value)}
                          />
                        </Col>
                      </Row>

                      <div style={{ maxHeight: 360, overflowY: 'auto', paddingRight: 8 }}>
                        {parsedData.draft_questions?.map((q, idx) => (
                          <div
                            key={idx}
                            style={{
                              padding: 10,
                              background: '#fafafa',
                              borderRadius: 6,
                              marginBottom: 8,
                              border: '1px solid #f0f0f0',
                            }}
                          >
                            <div style={{ fontWeight: 600, marginBottom: 4 }}>Câu {idx + 1}: <MathContent content={q.content} /></div>
                            <Space size="large" wrap>
                              {q.options?.map((o) => (
                                <div
                                  key={o.label}
                                  style={{
                                    color: o.is_correct ? '#389e0d' : '#595959',
                                    fontWeight: o.is_correct ? 'bold' : 'normal',
                                  }}
                                >
                                  {o.label}. <MathContent content={o.content} /> {o.is_correct && <CheckCircleOutlined />}
                                </div>
                              ))}
                            </Space>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>

                {/* Decks Table */}
                <Card title="Danh sách các bộ đề ôn tập đã lưu">
                  <Table
                    dataSource={decks}
                    columns={deckColumns}
                    rowKey="id"
                    loading={loadingDecks}
                    pagination={{ pageSize: 8 }}
                    locale={{ emptyText: 'Bạn chưa tạo bộ đề ôn tập nào. Hãy tải file Word/PDF lên ở phía trên!' }}
                  />
                </Card>
              </div>
            ),
          },
          {
            key: 'mistakes',
            label: (
              <span>
                <BookOutlined />
                Sổ tay Câu hỏi sai ({mistakes.length})
              </span>
            ),
            children: (
              <div>
                <Alert
                  type="info"
                  showIcon
                  message="Tự động thu thập câu hỏi sai từ các kỳ thi đã kết thúc"
                  description="Các câu hỏi bạn từng chọn sai trong các bài kiểm tra được tổng hợp tại đây để bạn ôn luyện lại, không bị lặp lại lỗi sai trong các kỳ thi chính thức."
                  style={{ marginBottom: 16 }}
                />
                <Table
                  dataSource={mistakes}
                  columns={mistakeColumns}
                  rowKey="question_id"
                  loading={loadingMistakes}
                  pagination={{ pageSize: 8 }}
                  locale={{ emptyText: 'Tuyệt vời! Bạn không có câu hỏi nào bị sai trong sổ tay.' }}
                />
              </div>
            ),
          },
        ]}
      />

      {/* Interactive Practice Quiz Room Modal */}
      <Modal
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingRight: 32 }}>
            <span>{quizModal.deck?.title || 'Phòng Luyện Tập Tương Tác'}</span>
            {quizSubmitted && (
              <Tag color="success" style={{ fontSize: 14, padding: '2px 10px' }}>
                Điểm số: {quizResult?.score} / 10 ({quizResult?.correct_count}/{quizResult?.total_questions} câu đúng)
              </Tag>
            )}
          </div>
        }
        open={quizModal.visible}
        onCancel={() => setQuizModal({ visible: false, deck: null, questions: [] })}
        width={850}
        footer={[
          <Button key="close" onClick={() => setQuizModal({ visible: false, deck: null, questions: [] })}>
            {quizSubmitted ? 'Đóng' : 'Thoát ra'}
          </Button>,
          !quizSubmitted && (
            <Button
              key="submit"
              type="primary"
              loading={submittingQuiz}
              onClick={handleSubmitQuiz}
              icon={<CheckCircleOutlined />}
            >
              Nộp bài tự luyện
            </Button>
          ),
        ]}
      >
        <div style={{ maxHeight: 560, overflowY: 'auto', paddingRight: 8 }}>
          {quizSubmitted && quizResult && (
            <Alert
              type={quizResult.score >= 8 ? 'success' : quizResult.score >= 5 ? 'info' : 'warning'}
              showIcon
              message={
                <b>
                  Kết quả tự luyện: {quizResult.score} / 10 điểm (Đúng {quizResult.correct_count}/{quizResult.total_questions} câu)
                </b>
              }
              description="Các đáp án đúng được tô màu xanh, đáp án bạn chọn sai được tô màu đỏ kèm lời giải chi tiết."
              style={{ marginBottom: 16 }}
            />
          )}

          {quizModal.questions.map((q, qIdx) => {
            const qKey = q.question_idx ?? qIdx;
            const evalItem = quizResult?.evaluated?.find((e) => e.question_idx === qKey);
            const isEvaluated = Boolean(evalItem);

            return (
              <div
                key={qIdx}
                style={{
                  padding: 14,
                  marginBottom: 14,
                  borderRadius: 8,
                  border: isEvaluated
                    ? evalItem.is_correct
                      ? '1px solid #b7eb8f'
                      : '1px solid #ffa39e'
                    : '1px solid #f0f0f0',
                  background: isEvaluated
                    ? evalItem.is_correct
                      ? '#f6ffed'
                      : '#fff1f0'
                    : '#fafafa',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontWeight: 600 }}>Câu {qIdx + 1}:</span>
                  {isEvaluated && (
                    <Tag color={evalItem.is_correct ? 'success' : 'error'}>
                      {evalItem.is_correct ? 'Chính xác' : 'Chưa đúng'}
                    </Tag>
                  )}
                </div>

                <div style={{ marginBottom: 12 }}>
                  <MathContent content={q.content} />
                </div>

                <div>
                  {q.options?.map((opt) => {
                    const isSelected = quizAnswers[qKey] === opt.label;
                    const isCorrectAnswer = isEvaluated && evalItem.correct_label === opt.label;
                    const isWrongSelected = isEvaluated && isSelected && !evalItem.is_correct;

                    return (
                      <div
                        key={opt.label || opt.id}
                        onClick={() => {
                          if (!quizSubmitted) {
                            setQuizAnswers({ ...quizAnswers, [qKey]: opt.label });
                          }
                        }}
                        style={{
                          padding: '8px 12px',
                          borderRadius: 6,
                          marginBottom: 6,
                          cursor: quizSubmitted ? 'default' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          border: isCorrectAnswer
                            ? '2px solid #52c41a'
                            : isWrongSelected
                            ? '2px solid #ff4d4f'
                            : isSelected
                            ? '2px solid #1677ff'
                            : '1px solid #d9d9d9',
                          background: isCorrectAnswer
                            ? '#d9f7be'
                            : isWrongSelected
                            ? '#ffccc7'
                            : isSelected
                            ? '#e6f4ff'
                            : '#fff',
                        }}
                      >
                        <Radio
                          checked={isSelected}
                          disabled={quizSubmitted}
                          style={{ marginRight: 8 }}
                        />
                        <b style={{ width: 24 }}>{opt.label}.</b>
                        <div style={{ flex: 1 }}>
                          <MathContent content={opt.content} />
                        </div>
                        {isCorrectAnswer && <Tag color="success">Đáp án đúng</Tag>}
                        {isWrongSelected && <Tag color="error">Bạn đã chọn</Tag>}
                      </div>
                    );
                  })}
                </div>

                {isEvaluated && (q.explanation || evalItem.explanation) && (
                  <div style={{ marginTop: 10, padding: 8, background: '#e6f4ff', borderRadius: 6, fontSize: 13 }}>
                    <b>Lời giải:</b> <MathContent content={q.explanation || evalItem.explanation} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}

