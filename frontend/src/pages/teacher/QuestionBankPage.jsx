import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Row,
  Col,
  Card,
  Tree,
  Table,
  Button,
  Input,
  Select,
  Space,
  Drawer,
  Form,
  Radio,
  Modal,
  Popconfirm,
  message,
  Divider,
  Tabs,
  Dropdown,
  Empty,
} from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  CheckOutlined,
  CloudUploadOutlined,
  CopyOutlined,
  DeleteOutlined,
  TagsOutlined,
  EditOutlined,
  MoreOutlined,
  ReloadOutlined,
  UndoOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';
import PageHeader from '../../components/PageHeader';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { useAuthStore } from '../../stores/authStore';
import { getAvatarColor, getInitials } from '../../utils/ui';

const DIFFICULTY_META = {
  remember: { label: 'Nhận biết', cls: 'app-pill--blue' },
  understand: { label: 'Thông hiểu', cls: 'app-pill--green' },
  apply: { label: 'Vận dụng', cls: 'app-pill--amber' },
  high_apply: { label: 'Vận dụng cao', cls: 'app-pill--red' },
};

const FEEDBACK_STATUS_META = {
  pending: { label: 'Chờ giải đáp', cls: 'app-pill--amber' },
  resolved: { label: 'Đã giải quyết', cls: 'app-pill--green' },
  dismissed: { label: 'Bác bỏ', cls: 'app-pill--slate' },
};

export default function QuestionBankPage() {
  const { user } = useAuthStore();
  const [mainTab, setMainTab] = useState('questions');

  // Categories
  const [categories, setCategories] = useState([]);
  const [treeSearch, setTreeSearch] = useState('');
  const [selectedCatId, setSelectedCatId] = useState(null);
  const [categorySubjectFilter, setCategorySubjectFilter] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [questionsError, setQuestionsError] = useState('');
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);

  // Filters
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const latestRequestRef = useRef(0);
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [scopeFilter, setScopeFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('');
  const debouncedTag = useDebouncedValue(tagFilter);

  // Category Modal
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [parentCatId, setParentCatId] = useState(null);
  const [catName, setCatName] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);
  const [subjects, setSubjects] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState(null);

  // Question Drawer
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [qForm] = Form.useForm();
  const watchedOptions = Form.useWatch('options', qForm);
  const [savingQuestion, setSavingQuestion] = useState(false);
  const [previewContent, setPreviewContent] = useState('');
  const [previewExplain, setPreviewExplain] = useState('');

  // Feedbacks
  const [feedbacks, setFeedbacks] = useState([]);
  const [loadingFeedbacks, setLoadingFeedbacks] = useState(false);
  const [feedbacksError, setFeedbacksError] = useState('');
  const [replyModal, setReplyModal] = useState({ visible: false, feedback: null });
  const [replyForm] = Form.useForm();
  const [replying, setReplying] = useState(false);

  const fetchSubjects = useCallback(async () => {
    try {
      const res = await api.get('/subjects', { params: { all: true } });
      setSubjects(res.data || []);
      if (res.data?.length > 0) {
        setSelectedSubjectId((current) => current ?? res.data[0].id);
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await api.get('/teacher/categories');
      setCategories(res.data || []);
    } catch {
      message.error('Không thể tải cây danh mục.');
    }
  }, []);

  const fetchQuestions = useCallback(
    async (page = 1) => {
      const requestId = ++latestRequestRef.current;
      setLoadingQuestions(true);
      setQuestionsError('');
      try {
        const res = await api.get('/teacher/questions', {
          params: {
            page,
            per_page: pagination.pageSize,
            category_id: selectedCatId || undefined,
            subject_id: categorySubjectFilter || undefined,
            difficulty: difficultyFilter || undefined,
            search: debouncedSearch || undefined,
            scope: scopeFilter === 'mine' ? 'mine' : scopeFilter === 'public' ? 'public' : undefined,
            tag: debouncedTag || undefined,
          },
        });
        if (requestId !== latestRequestRef.current) return;
        setQuestions(res.data.data || []);
        setSelectedRowKeys([]);
        setPagination({
          current: res.data.current_page,
          pageSize: res.data.per_page,
          total: res.data.total,
        });
      } catch (err) {
        if (requestId === latestRequestRef.current) {
          const msg = err.response?.data?.message || 'Không thể tải danh sách câu hỏi.';
          setQuestionsError(msg);
          message.error(msg);
        }
      } finally {
        if (requestId === latestRequestRef.current) setLoadingQuestions(false);
      }
    },
    [
      pagination.pageSize,
      selectedCatId,
      categorySubjectFilter,
      difficultyFilter,
      debouncedSearch,
      scopeFilter,
      debouncedTag,
    ]
  );

  const fetchFeedbacks = useCallback(async () => {
    setLoadingFeedbacks(true);
    setFeedbacksError('');
    try {
      const res = await api.get('/teacher/question-feedbacks');
      setFeedbacks(res.data.data || []);
    } catch (err) {
      const msg = err.response?.data?.message || 'Không thể tải phản hồi báo lỗi từ sinh viên.';
      setFeedbacksError(msg);
      message.error(msg);
    } finally {
      setLoadingFeedbacks(false);
    }
  }, []);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchSubjects();
      fetchCategories();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchSubjects, fetchCategories]);

  useEffect(() => {
    const load = setTimeout(() => {
      if (mainTab === 'questions') {
        fetchQuestions(1);
      } else if (mainTab === 'feedbacks') {
        fetchFeedbacks();
      }
    }, 0);
    return () => clearTimeout(load);
  }, [mainTab, fetchQuestions, fetchFeedbacks]);

  const handleSendFeedbackReply = async (values) => {
    if (!replyModal.feedback) return;
    setReplying(true);
    try {
      const res = await api.put(
        `/teacher/question-feedbacks/${replyModal.feedback.id}/reply`,
        values
      );
      message.success(res.data.message || 'Đã gửi phản hồi.');
      setReplyModal({ visible: false, feedback: null });
      fetchFeedbacks();
    } catch {
      message.error('Thao tác phản hồi thất bại.');
    } finally {
      setReplying(false);
    }
  };

  const canModifyQuestion = useCallback(
    (q) => user?.role === 'admin' || q.created_by === user?.id,
    [user]
  );

  const handleOpenCatModal = useCallback(
    (parent = null, editing = null) => {
      setSelectedSubjectId(
        editing?.subject_id || parent?.subject_id || categorySubjectFilter || subjects[0]?.id
      );
      setParentCatId(parent?.id || null);
      setEditingCategory(editing);
      setCatName(editing ? editing.name : '');
      setIsCatModalOpen(true);
    },
    [categorySubjectFilter, subjects]
  );

  const handleDeleteCategory = useCallback(
    (category) => {
      Modal.confirm({
        title: `Xóa danh mục "${category.name}"?`,
        content: 'Chỉ có thể xóa danh mục không chứa câu hỏi hoặc danh mục con.',
        okText: 'Xóa danh mục',
        okButtonProps: { danger: true },
        cancelText: 'Hủy',
        onOk: async () => {
          try {
            await api.delete(`/teacher/categories/${category.id}`);
            if (selectedCatId === category.id) setSelectedCatId(null);
            fetchCategories();
            message.success('Đã xóa danh mục.');
          } catch (error) {
            message.error(error.response?.data?.message || 'Không thể xóa danh mục.');
            throw error;
          }
        },
      });
    },
    [selectedCatId, fetchCategories]
  );

  const visibleTreeData = useMemo(() => {
    function filterItems(items, keyword) {
      const q = keyword.trim().toLowerCase();
      if (!q) return items;
      return items.reduce((acc, item) => {
        const subItems = item.children_recursive || item.children || [];
        const filteredChildren = filterItems(subItems, q);
        if (item.name?.toLowerCase().includes(q) || filteredChildren.length > 0) {
          acc.push({
            ...item,
            children_recursive: filteredChildren,
          });
        }
        return acc;
      }, []);
    }

    function buildTreeNodes(items) {
      return items.map((cat) => {
        const subItems = cat.children_recursive || cat.children || [];
        return {
          title: (
            <div className="question-tree-node">
              <span className="question-tree-label">
                {cat.name} ({cat.questions_count || 0})
              </span>
              <span onClick={(event) => event.stopPropagation()}>
                <Dropdown
                  trigger={['click']}
                  menu={{
                    items: [
                      {
                        key: 'add',
                        label: 'Thêm mục con',
                        icon: <PlusOutlined />,
                        onClick: () => handleOpenCatModal(cat),
                      },
                      ...(user?.role === 'admin' || cat.created_by === user?.id
                        ? [
                            {
                              key: 'edit',
                              label: 'Đổi tên',
                              icon: <EditOutlined />,
                              onClick: () => handleOpenCatModal(null, cat),
                            },
                            {
                              key: 'delete',
                              label: 'Xóa danh mục',
                              icon: <DeleteOutlined />,
                              danger: true,
                              onClick: () => handleDeleteCategory(cat),
                            },
                          ]
                        : []),
                    ],
                  }}
                >
                  <Button
                    type="text"
                    size="small"
                    icon={<MoreOutlined />}
                    aria-label={`Thao tác với ${cat.name}`}
                  />
                </Dropdown>
              </span>
            </div>
          ),
          key: cat.id,
          children: subItems.length ? buildTreeNodes(subItems) : [],
        };
      });
    }

    const bySubject = categories.filter(
      (category) => !categorySubjectFilter || category.subject_id === categorySubjectFilter
    );
    return buildTreeNodes(filterItems(bySubject, treeSearch));
  }, [categories, categorySubjectFilter, treeSearch, handleDeleteCategory, handleOpenCatModal, user]);

  const flattenCategories = (items, prefix = '') =>
    items.flatMap((c) => [
      { label: `${prefix}${c.name}`, value: c.id },
      ...flattenCategories(c.children_recursive || c.children || [], `${prefix}--- `),
    ]);

  const handleSaveCategory = async () => {
    if (!catName.trim()) {
      message.warning('Vui lòng nhập tên chương/chủ đề!');
      return;
    }

    setSavingCategory(true);
    try {
      if (editingCategory) {
        await api.put(`/teacher/categories/${editingCategory.id}`, { name: catName });
        message.success('Cập nhật danh mục thành công!');
      } else {
        await api.post('/teacher/categories', {
          subject_id: selectedSubjectId || subjects[0]?.id,
          parent_id: parentCatId,
          name: catName,
        });
        message.success('Tạo danh mục mới thành công!');
      }
      setIsCatModalOpen(false);
      fetchCategories();
    } catch (err) {
      message.error(err.response?.data?.message || 'Có lỗi xảy ra.');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleOpenCreateQuestion = () => {
    setEditingQuestion(null);
    setPreviewContent('');
    setPreviewExplain('');
    qForm.resetFields();
    qForm.setFieldsValue({
      category_id: selectedCatId,
      difficulty: 'remember',
      visibility: 'private',
      tags: [],
      options: [
        { label: 'A', content: '', is_correct: true },
        { label: 'B', content: '', is_correct: false },
        { label: 'C', content: '', is_correct: false },
        { label: 'D', content: '', is_correct: false },
      ],
    });
    setIsDrawerOpen(true);
  };

  const handleOpenEditQuestion = (q) => {
    setEditingQuestion(q);
    setPreviewContent(q.content);
    setPreviewExplain(q.explanation || '');

    const opts = (q.options || []).map((o) => ({
      id: o.id,
      label: o.label,
      content: o.content,
      is_correct: Boolean(o.is_correct),
    }));

    qForm.setFieldsValue({
      category_id: q.category_id,
      difficulty: q.difficulty,
      content: q.content,
      explanation: q.explanation,
      visibility: q.visibility || 'private',
      tags: q.tags || [],
      options: opts,
    });
    setIsDrawerOpen(true);
  };

  const handleSaveQuestion = async (values) => {
    const correctCount = values.options.filter((o) => o.is_correct).length;
    if (correctCount !== 1) {
      message.warning('Vui lòng chọn duy nhất 1 đáp án đúng!');
      return;
    }

    setSavingQuestion(true);
    try {
      if (editingQuestion) {
        await api.put(`/teacher/questions/${editingQuestion.id}`, values);
        message.success('Cập nhật câu hỏi thành công!');
      } else {
        await api.post('/teacher/questions', values);
        message.success('Tạo câu hỏi mới thành công!');
      }
      setIsDrawerOpen(false);
      fetchQuestions(pagination.current);
      fetchCategories();
    } catch (err) {
      message.error(err.response?.data?.message || 'Lỗi khi lưu câu hỏi.');
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleDeleteQuestion = async (id) => {
    try {
      const res = await api.delete(`/teacher/questions/${id}`);
      message.success(res.data.message);
      fetchQuestions(pagination.current);
      fetchCategories();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể xóa câu hỏi.');
    }
  };

  const handleDuplicateQuestion = async (id) => {
    try {
      const res = await api.post(`/teacher/questions/${id}/duplicate`);
      message.success(res.data.message);
      fetchQuestions(pagination.current);
      fetchCategories();
    } catch {
      message.error('Không thể nhân bản câu hỏi.');
    }
  };

  const handleRequestPublic = async (id, withdraw = false) => {
    try {
      const res = await api.post(`/teacher/questions/${id}/request-public`, { withdraw });
      message.success(res.data.message);
      fetchQuestions(pagination.current);
    } catch (err) {
      message.error(err.response?.data?.message || 'Thao tác đề xuất thất bại.');
    }
  };

  const handleBulkUpdate = async (updates) => {
    if (selectedRowKeys.length === 0) return;
    try {
      const res = await api.post('/teacher/questions/bulk-update', {
        question_ids: selectedRowKeys,
        ...updates,
      });
      message.success(res.data.message);
      setSelectedRowKeys([]);
      fetchQuestions(pagination.current);
    } catch (err) {
      message.error(err.response?.data?.message || 'Cập nhật hàng loạt thất bại.');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedRowKeys.length === 0) return;
    try {
      const res = await api.post('/teacher/questions/bulk-delete', {
        question_ids: selectedRowKeys,
      });
      message.success(res.data.message);
      setSelectedRowKeys([]);
      fetchQuestions(1);
      fetchCategories();
    } catch (err) {
      message.error(err.response?.data?.message || 'Xóa hàng loạt thất bại.');
    }
  };

  const hasActiveFilters = Boolean(
    search || difficultyFilter || scopeFilter !== 'all' || tagFilter || selectedCatId || categorySubjectFilter
  );

  const handleResetFilters = () => {
    setSearch('');
    setDifficultyFilter('');
    setScopeFilter('all');
    setTagFilter('');
    setSelectedCatId(null);
    setCategorySubjectFilter(null);
  };

  const columns = [
    {
      title: 'Câu hỏi',
      dataIndex: 'content',
      key: 'content',
      render: (content, r) => {
        const diffMeta = DIFFICULTY_META[r.difficulty] || {
          label: r.difficulty,
          cls: 'app-pill--slate',
        };
        const isMine = r.created_by === user?.id;

        return (
          <div style={{ padding: '4px 0' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
                flexWrap: 'wrap',
                marginBottom: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span className={`app-pill ${diffMeta.cls}`}>{diffMeta.label}</span>
                {r.visibility === 'public' ? (
                  <span className="app-pill app-pill--purple">Kho dùng chung</span>
                ) : r.visibility === 'pending_public' ? (
                  <span className="app-pill app-pill--amber">Chờ Admin duyệt</span>
                ) : (
                  <span className="app-pill app-pill--slate">
                    {isMine ? 'Kho của tôi' : r.creator?.full_name || 'Kho cá nhân'}
                  </span>
                )}
                {r.category?.name && <span className="app-pill app-pill--blue">{r.category.name}</span>}
              </div>

              <Space size={6} wrap>
                <Button
                  size="small"
                  className="pill-btn pill-btn--blue"
                  icon={<CopyOutlined />}
                  onClick={() => handleDuplicateQuestion(r.id)}
                >
                  Nhân bản
                </Button>
                {canModifyQuestion(r) && r.visibility === 'private' && (
                  <Button
                    size="small"
                    className="pill-btn pill-btn--green"
                    icon={<CloudUploadOutlined />}
                    onClick={() => handleRequestPublic(r.id, false)}
                  >
                    Đề xuất
                  </Button>
                )}
                {canModifyQuestion(r) && r.visibility === 'pending_public' && (
                  <Button
                    size="small"
                    className="pill-btn pill-btn--amber"
                    icon={<UndoOutlined />}
                    onClick={() => handleRequestPublic(r.id, true)}
                  >
                    Rút lại
                  </Button>
                )}
                {canModifyQuestion(r) && (
                  <>
                    <Button
                      size="small"
                      className="pill-btn pill-btn--blue"
                      icon={<EditOutlined />}
                      onClick={() => handleOpenEditQuestion(r)}
                    >
                      Sửa
                    </Button>
                    <Popconfirm
                      title="Xóa câu hỏi này khỏi ngân hàng?"
                      onConfirm={() => handleDeleteQuestion(r.id)}
                      okText="Xóa"
                      cancelText="Hủy"
                    >
                      <Button
                        size="small"
                        className="pill-btn pill-btn--red"
                        icon={<DeleteOutlined />}
                        aria-label="Xóa câu hỏi"
                      />
                    </Popconfirm>
                  </>
                )}
              </Space>
            </div>

            <div
              style={{
                fontWeight: 600,
                color: 'var(--text-primary)',
                fontSize: 14,
                marginBottom: 10,
                lineHeight: 1.55,
              }}
            >
              <MathContent content={content} />
            </div>

            <div className="option-grid-2" style={{ marginBottom: r.tags?.length ? 10 : 0 }}>
              {(r.options || []).map((o) => (
                <div
                  key={o.id}
                  className={`option-mini-box ${o.is_correct ? 'is-correct' : ''}`}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <strong>{o.label}. </strong>
                    <MathContent content={o.content} />
                  </div>
                  {o.is_correct && <CheckOutlined style={{ flexShrink: 0, marginTop: 3 }} />}
                </div>
              ))}
            </div>

            {r.tags?.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {r.tags.map((t) => (
                  <span key={t} className="app-pill app-pill--slate">
                    #{t}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      },
    },
  ];

  const feedbackColumns = [
    {
      title: 'Học sinh',
      dataIndex: ['student', 'full_name'],
      key: 'student',
      width: 210,
      render: (name, r) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            className="user-avatar-chip"
            style={{ background: getAvatarColor(r.student?.email || name) }}
          >
            {getInitials(name)}
          </span>
          <div>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{name}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {r.student?.student_code || r.student?.email}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Bài thi / Đề thi',
      dataIndex: ['exam', 'title'],
      key: 'exam',
      width: 200,
      render: (t) => (
        <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{t || '—'}</span>
      ),
    },
    {
      title: 'Nội dung phản hồi từ học sinh',
      dataIndex: 'content',
      key: 'content',
      render: (c, r) => (
        <div>
          <div style={{ color: 'var(--text-primary)' }}>{c}</div>
          {r.teacher_reply && (
            <div className="explanation-box">
              <strong>Lời giải đáp: </strong>
              {r.teacher_reply}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 135,
      render: (status) => {
        const s = FEEDBACK_STATUS_META[status] || { label: status, cls: 'app-pill--slate' };
        return <span className={`app-pill ${s.cls}`}>{s.label}</span>;
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 130,
      align: 'right',
      render: (_, r) => (
        <Button
          size="small"
          className="pill-btn pill-btn--blue"
          onClick={() => {
            setReplyModal({ visible: true, feedback: r });
            replyForm.setFieldsValue({
              teacher_reply: r.teacher_reply || '',
              status: r.status === 'pending' ? 'resolved' : r.status,
            });
          }}
        >
          Phản hồi
        </Button>
      ),
    },
  ];

  const pendingFbCount = feedbacks.filter((f) => f.status === 'pending').length;

  return (
    <div>
      <PageHeader
        title="Ngân hàng Câu hỏi & Phản hồi"
        subtitle="Quản lý, tạo mới và khai thác ngân hàng câu hỏi theo chương mục và mức độ Bloom."
        extra={
          <Space wrap>
            <Button
              icon={<ReloadOutlined />}
              onClick={() =>
                mainTab === 'questions' ? fetchQuestions(pagination.current) : fetchFeedbacks()
              }
            >
              Làm mới
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenCreateQuestion}>
              Thêm câu hỏi mới
            </Button>
          </Space>
        }
      />

      <Tabs
        className="app-tabs"
        activeKey={mainTab}
        onChange={setMainTab}
        items={[
          {
            key: 'questions',
            label: 'Ngân hàng Câu hỏi',
          },
          {
            key: 'feedbacks',
            label: `Phản hồi & Báo lỗi từ Sinh viên${
              pendingFbCount > 0 ? ` (${pendingFbCount})` : ''
            }`,
          },
        ]}
      />

      {mainTab === 'questions' ? (
        <Row gutter={[18, 18]}>
          <Col xs={24} lg={6}>
            <Card
              className="app-card"
              variant="borderless"
              title="Danh mục chương mục"
              extra={
                <Button size="small" icon={<PlusOutlined />} onClick={() => handleOpenCatModal(null)}>
                  Thêm gốc
                </Button>
              }
              style={{ height: '100%' }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
                <Select
                  aria-label="Lọc danh mục và câu hỏi theo môn học"
                  placeholder="Tất cả môn học"
                  allowClear
                  value={categorySubjectFilter}
                  options={subjects.map((subject) => ({ label: subject.name, value: subject.id }))}
                  onChange={(value) => {
                    setCategorySubjectFilter(value || null);
                    setSelectedCatId(null);
                    setSelectedRowKeys([]);
                  }}
                />
                <Input
                  placeholder="Tìm chương, bài..."
                  prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                  value={treeSearch}
                  onChange={(e) => setTreeSearch(e.target.value)}
                  allowClear
                />
                <button
                  type="button"
                  onClick={() => setSelectedCatId(null)}
                  style={{
                    width: '100%',
                    height: 36,
                    borderRadius: 9,
                    border: `1px solid ${
                      selectedCatId === null ? 'var(--brand-border)' : 'var(--border-color)'
                    }`,
                    background: selectedCatId === null ? 'var(--brand-soft)' : '#ffffff',
                    color: selectedCatId === null ? 'var(--brand-primary)' : 'var(--text-secondary)',
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  Xem tất cả câu hỏi
                </button>
              </div>

              {visibleTreeData.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: 13, padding: '12px 0' }}>
                  Chưa có danh mục phù hợp.
                </div>
              ) : (
                <Tree
                  blockNode
                  defaultExpandAll
                  treeData={visibleTreeData}
                  selectedKeys={selectedCatId ? [selectedCatId] : []}
                  onSelect={(selectedKeys) => {
                    setSelectedCatId(selectedKeys[0] || null);
                  }}
                />
              )}
            </Card>
          </Col>

          <Col xs={24} lg={18}>
            {questionsError && (
              <div role="alert" className="soft-banner soft-banner--red" style={{ marginBottom: 14 }}>
                <div className="soft-banner-content">
                  <ExclamationCircleOutlined />
                  <span>{questionsError}</span>
                </div>
                <Button size="small" onClick={() => fetchQuestions(1)}>
                  Thử lại
                </Button>
              </div>
            )}

            <Card
              className="app-card"
              variant="borderless"
              title="Danh sách câu hỏi"
              extra={
                <Space size={8}>
                  {hasActiveFilters && (
                    <Button size="small" onClick={handleResetFilters}>
                      Đặt lại bộ lọc
                    </Button>
                  )}
                  <span className="app-pill app-pill--blue">{pagination.total} câu hỏi</span>
                </Space>
              }
              styles={{ body: { padding: 0 } }}
            >
              <div
                style={{
                  padding: '16px 20px',
                  borderBottom: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <Row gutter={[10, 10]}>
                  <Col xs={24} sm={10}>
                    <Input
                      placeholder="Tìm nội dung câu hỏi..."
                      prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      allowClear
                    />
                  </Col>
                  <Col xs={12} sm={7}>
                    <Select
                      placeholder="Mức độ Bloom"
                      value={difficultyFilter || undefined}
                      onChange={(v) => setDifficultyFilter(v || '')}
                      style={{ width: '100%' }}
                      allowClear
                      options={[
                        { label: 'Tất cả mức độ', value: '' },
                        { label: 'Nhận biết', value: 'remember' },
                        { label: 'Thông hiểu', value: 'understand' },
                        { label: 'Vận dụng', value: 'apply' },
                        { label: 'Vận dụng cao', value: 'high_apply' },
                      ]}
                    />
                  </Col>
                  <Col xs={12} sm={7}>
                    <Select
                      value={scopeFilter}
                      onChange={setScopeFilter}
                      style={{ width: '100%' }}
                      options={[
                        { label: 'Tất cả phạm vi', value: 'all' },
                        { label: 'Chỉ kho của tôi', value: 'mine' },
                        { label: 'Chỉ kho chung trường', value: 'public' },
                      ]}
                    />
                  </Col>
                </Row>

                <Input
                  placeholder="Lọc theo thẻ (Tag)..."
                  prefix={<TagsOutlined style={{ color: '#94a3b8' }} />}
                  value={tagFilter}
                  onChange={(e) => setTagFilter(e.target.value)}
                  allowClear
                />

                {selectedRowKeys.length > 0 && (
                  <div className="soft-banner soft-banner--blue">
                    <span>
                      Đã chọn <strong>{selectedRowKeys.length}</strong> câu hỏi
                    </span>
                    <Space wrap size={8}>
                      <Select
                        size="small"
                        placeholder="Đổi mức độ Bloom..."
                        style={{ width: 155 }}
                        onChange={(diff) => handleBulkUpdate({ difficulty: diff })}
                        options={[
                          { label: '-> Nhận biết', value: 'remember' },
                          { label: '-> Thông hiểu', value: 'understand' },
                          { label: '-> Vận dụng', value: 'apply' },
                          { label: '-> Vận dụng cao', value: 'high_apply' },
                        ]}
                      />
                      <Select
                        size="small"
                        placeholder="Đổi chương mục..."
                        style={{ width: 165 }}
                        onChange={(catId) => handleBulkUpdate({ category_id: catId })}
                        options={flattenCategories(categories)}
                      />
                      <Button
                        size="small"
                        className="pill-btn pill-btn--green"
                        icon={<CloudUploadOutlined />}
                        onClick={() => handleBulkUpdate({ visibility: 'public' })}
                      >
                        Đề xuất kho chung
                      </Button>
                      <Popconfirm
                        title={`Xóa ${selectedRowKeys.length} câu hỏi đã chọn?`}
                        onConfirm={handleBulkDelete}
                        okText="Xóa"
                        cancelText="Hủy"
                      >
                        <Button
                          size="small"
                          className="pill-btn pill-btn--red"
                          icon={<DeleteOutlined />}
                        >
                          Xóa
                        </Button>
                      </Popconfirm>
                      <Button size="small" type="link" onClick={() => setSelectedRowKeys([])}>
                        Bỏ chọn
                      </Button>
                    </Space>
                  </div>
                )}
              </div>

              <Table
                className="app-table"
                showHeader={false}
                dataSource={questions}
                columns={columns}
                rowKey="id"
                loading={loadingQuestions}
                rowSelection={{
                  selectedRowKeys,
                  onChange: setSelectedRowKeys,
                  getCheckboxProps: (r) => ({
                    disabled: !canModifyQuestion(r),
                  }),
                }}
                locale={{
                  emptyText: (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description="Không tìm thấy câu hỏi nào phù hợp"
                    />
                  ),
                }}
                pagination={{
                  ...pagination,
                  showSizeChanger: false,
                  onChange: (p) => fetchQuestions(p),
                  showTotal: (total) => `Tổng số ${total} câu hỏi`,
                }}
              />
            </Card>
          </Col>
        </Row>
      ) : (
        <div>
          {feedbacksError && (
            <div role="alert" className="soft-banner soft-banner--red" style={{ marginBottom: 14 }}>
              <div className="soft-banner-content">
                <ExclamationCircleOutlined />
                <span>{feedbacksError}</span>
              </div>
              <Button size="small" onClick={fetchFeedbacks}>
                Thử lại
              </Button>
            </div>
          )}

          <Card
            className="app-card"
            variant="borderless"
            title="Danh sách phản hồi & Báo lỗi câu hỏi từ Sinh viên"
            styles={{ body: { padding: 0 } }}
          >
            <Table
              className="app-table"
              dataSource={feedbacks}
              columns={feedbackColumns}
              rowKey="id"
              loading={loadingFeedbacks}
              scroll={{ x: 'max-content' }}
              pagination={{ pageSize: 10 }}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="Chưa có thắc mắc câu hỏi nào từ sinh viên"
                  />
                ),
              }}
            />
          </Card>
        </div>
      )}

      <Modal
        title={
          editingCategory ? 'Sửa danh mục' : parentCatId ? 'Thêm danh mục con' : 'Thêm chương gốc mới'
        }
        open={isCatModalOpen}
        onCancel={() => setIsCatModalOpen(false)}
        onOk={handleSaveCategory}
        confirmLoading={savingCategory}
        okText="Lưu"
        cancelText="Hủy"
      >
        <div style={{ marginBottom: 12 }}>
          <label
            style={{
              display: 'block',
              marginBottom: 6,
              fontSize: 13,
              fontWeight: 600,
              color: 'var(--text-primary)',
            }}
          >
            Thuộc môn học:
          </label>
          <Select
            style={{ width: '100%' }}
            disabled={Boolean(editingCategory || parentCatId)}
            value={selectedSubjectId}
            onChange={setSelectedSubjectId}
            options={subjects.map((s) => ({ label: `${s.code} - ${s.name}`, value: s.id }))}
          />
        </div>
        <div style={{ marginBottom: 8 }}>
          <label
            style={{
              display: 'block',
              marginBottom: 6,
              fontSize: 13,
              fontWeight: 600,
              color: 'var(--text-primary)',
            }}
          >
            Tên chương / chủ đề:
          </label>
          <Input
            placeholder="Ví dụ: Chương 1: Mô hình mạng OSI"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
          />
        </div>
      </Modal>

      <Drawer
        forceRender
        title={editingQuestion ? 'Chỉnh sửa câu hỏi' : 'Tạo câu hỏi trắc nghiệm mới'}
        size="min(760px, 100vw)"
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        footer={
          <div style={{ textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setIsDrawerOpen(false)}>Hủy</Button>
              <Button type="primary" loading={savingQuestion} onClick={() => qForm.submit()}>
                Lưu vào ngân hàng
              </Button>
            </Space>
          </div>
        }
      >
        <Form form={qForm} layout="vertical" requiredMark={false} onFinish={handleSaveQuestion}>
          <Row gutter={16}>
            <Col xs={24} sm={14}>
              <Form.Item
                name="category_id"
                label="Thuộc chương / chủ đề"
                rules={[{ required: true, message: 'Vui lòng chọn danh mục!' }]}
              >
                <Select placeholder="Chọn danh mục" options={flattenCategories(categories)} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={10}>
              <Form.Item
                name="difficulty"
                label="Mức độ nhận thức (Bloom)"
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    { label: 'Nhận biết (Remember)', value: 'remember' },
                    { label: 'Thông hiểu (Understand)', value: 'understand' },
                    { label: 'Vận dụng (Apply)', value: 'apply' },
                    { label: 'Vận dụng cao (High Apply)', value: 'high_apply' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} sm={14}>
              <Form.Item name="tags" label="Gắn thẻ (Tags - phân loại nhanh)">
                <Select mode="tags" placeholder="Gõ tag và ấn Enter (VD: giữa kì, đồ thị)" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={10}>
              <Form.Item name="visibility" label="Phạm vi lưu trữ" initialValue="private">
                <Select
                  options={[
                    { label: 'Kho cá nhân (Private)', value: 'private' },
                    { label: 'Đề xuất lên Kho chung của trường', value: 'pending_public' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="content"
            label="Nội dung câu hỏi (hỗ trợ KaTeX: $x^2 + y^2 = r^2$)"
            rules={[{ required: true, message: 'Vui lòng nhập nội dung câu hỏi!' }]}
          >
            <Input.TextArea
              rows={4}
              placeholder="Nhập nội dung câu hỏi..."
              onChange={(e) => setPreviewContent(e.target.value)}
            />
          </Form.Item>

          {previewContent && (
            <div className="question-preview">
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  marginBottom: 6,
                }}
              >
                Xem trước hiển thị công thức (Live Preview)
              </div>
              <MathContent content={previewContent} />
            </div>
          )}

          <Divider plain>
            <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>
              Các phương án lựa chọn (chọn nút Radio ở đáp án đúng)
            </span>
          </Divider>

          <Form.List name="options">
            {(fields) => (
              <div>
                {fields.map((field, index) => {
                  const label = ['A', 'B', 'C', 'D'][index];
                  const isCorrect = Boolean(watchedOptions?.[index]?.is_correct);
                  const { key: fieldKey, ...fieldProps } = field;
                  return (
                    <Row
                      key={fieldKey}
                      gutter={12}
                      align="middle"
                      style={{
                        marginBottom: 10,
                        padding: '6px 10px',
                        borderRadius: 10,
                        background: isCorrect ? '#ecfdf5' : '#ffffff',
                        border: isCorrect ? '1px solid #86efac' : '1px solid var(--border-color)',
                      }}
                    >
                      <Col span={4} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Form.Item
                          {...fieldProps}
                          name={[field.name, 'is_correct']}
                          valuePropName="checked"
                          noStyle
                        >
                          <Radio
                            checked={isCorrect}
                            onChange={() => {
                              const opts = qForm.getFieldValue('options') || [];
                              const updated = opts.map((o, i) => ({
                                ...o,
                                is_correct: i === index,
                              }));
                              qForm.setFieldsValue({ options: updated });
                            }}
                          />
                        </Form.Item>
                        <strong>{label}.</strong>
                      </Col>
                      <Col span={20}>
                        <Form.Item
                          {...fieldProps}
                          name={[field.name, 'content']}
                          rules={[{ required: true, message: 'Vui lòng nhập nội dung đáp án!' }]}
                          noStyle
                        >
                          <Input placeholder={`Nội dung phương án ${label}`} />
                        </Form.Item>
                      </Col>
                    </Row>
                  );
                })}
              </div>
            )}
          </Form.List>

          <Form.Item
            name="explanation"
            label="Lời giải chi tiết (hiển thị khi học sinh xem lại bài làm)"
            style={{ marginTop: 14 }}
          >
            <Input.TextArea
              rows={3}
              placeholder="Giải thích tại sao đáp án trên là đúng..."
              onChange={(e) => setPreviewExplain(e.target.value)}
            />
          </Form.Item>

          {previewExplain && (
            <div className="explanation-box">
              <div style={{ fontWeight: 700, marginBottom: 4 }}>Xem trước lời giải</div>
              <MathContent content={previewExplain} />
            </div>
          )}
        </Form>
      </Drawer>

      <Modal
        title="Giải đáp thắc mắc câu hỏi"
        open={replyModal.visible}
        onCancel={() => setReplyModal({ visible: false, feedback: null })}
        footer={null}
      >
        {replyModal.feedback && (
          <div>
            <div
              style={{
                marginBottom: 14,
                padding: 12,
                background: '#f8fafc',
                border: '1px solid var(--border-color)',
                borderRadius: 10,
              }}
            >
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 12,
                  color: 'var(--text-muted)',
                  marginBottom: 4,
                }}
              >
                Nội dung học sinh báo lỗi:
              </div>
              <p style={{ margin: 0, color: 'var(--text-primary)' }}>
                {replyModal.feedback.content}
              </p>
            </div>

            <Form
              form={replyForm}
              layout="vertical"
              requiredMark={false}
              onFinish={handleSendFeedbackReply}
            >
              <Form.Item
                label="Lời giải đáp của Thầy/Cô"
                name="teacher_reply"
                rules={[{ required: true, message: 'Vui lòng nhập lời giải đáp' }]}
              >
                <Input.TextArea
                  rows={4}
                  placeholder="Giải thích chi tiết hoặc ghi nhận chỉnh sửa điểm..."
                />
              </Form.Item>

              <Form.Item label="Trạng thái xử lý" name="status" initialValue="resolved">
                <Select
                  options={[
                    { label: 'Đã giải quyết (Resolved)', value: 'resolved' },
                    { label: 'Bác bỏ thắc mắc (Dismissed)', value: 'dismissed' },
                  ]}
                />
              </Form.Item>

              <div style={{ textAlign: 'right', marginTop: 16 }}>
                <Space>
                  <Button onClick={() => setReplyModal({ visible: false, feedback: null })}>
                    Đóng
                  </Button>
                  <Button type="primary" htmlType="submit" loading={replying}>
                    Gửi phản hồi cho học sinh
                  </Button>
                </Space>
              </div>
            </Form>
          </div>
        )}
      </Modal>
    </div>
  );
}
