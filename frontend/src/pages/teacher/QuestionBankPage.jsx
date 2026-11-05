import React, { useEffect, useState } from 'react';
import {
  Row,
  Col,
  Card,
  Tree,
  Table,
  Button,
  Input,
  Select,
  Tag,
  Space,
  Drawer,
  Form,
  Radio,
  Modal,
  Popconfirm,
  message,
  Typography,
  Divider,
  Tabs,
  Badge,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  FolderOutlined,
  BookOutlined,
  SearchOutlined,
  CheckCircleOutlined,
  CopyOutlined,
  CloudUploadOutlined,
  CommentOutlined,
  TagsOutlined,
  ArrowRightOutlined,
  RollbackOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';
import { useAuthStore } from '../../stores/authStore';

const { Title, Text, Paragraph } = Typography;

export default function QuestionBankPage() {
  const { user } = useAuthStore();
  const [mainTab, setMainTab] = useState('questions');

  // Categories
  const [categories, setCategories] = useState([]);
  const [selectedCatId, setSelectedCatId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);

  // Filters
  const [search, setSearch] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [scopeFilter, setScopeFilter] = useState('all'); // all, mine, public
  const [tagFilter, setTagFilter] = useState('');

  // Category Modal
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [parentCatId, setParentCatId] = useState(null);
  const [catName, setCatName] = useState('');
  const [subjects, setSubjects] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState(null);

  // Question Drawer
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [qForm] = Form.useForm();
  const [savingQuestion, setSavingQuestion] = useState(false);

  // Live KaTeX preview states
  const [previewContent, setPreviewContent] = useState('');
  const [previewExplain, setPreviewExplain] = useState('');

  // Feedbacks tab state
  const [feedbacks, setFeedbacks] = useState([]);
  const [loadingFeedbacks, setLoadingFeedbacks] = useState(false);
  const [replyModal, setReplyModal] = useState({ visible: false, feedback: null });
  const [replyForm] = Form.useForm();
  const [replying, setReplying] = useState(false);

  const difficultyMap = {
    remember: { label: 'Nhận biết', color: 'cyan' },
    understand: { label: 'Thông hiểu', color: 'blue' },
    apply: { label: 'Vận dụng', color: 'orange' },
    high_apply: { label: 'Vận dụng cao', color: 'red' },
  };

  useEffect(() => {
    fetchSubjects();
    fetchCategories();
  }, []);

  useEffect(() => {
    if (mainTab === 'questions') {
      fetchQuestions(1);
    } else if (mainTab === 'feedbacks') {
      fetchFeedbacks();
    }
  }, [selectedCatId, difficultyFilter, search, scopeFilter, tagFilter, mainTab]);

  const fetchSubjects = async () => {
    try {
      const res = await api.get('/subjects', { params: { all: true } });
      setSubjects(res.data);
      if (res.data.length > 0 && !selectedSubjectId) {
        setSelectedSubjectId(res.data[0].id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await api.get('/teacher/categories');
      setCategories(res.data);
    } catch {
      message.error('Không thể tải cây danh mục.');
    }
  };

  const fetchQuestions = async (page = 1) => {
    setLoadingQuestions(true);
    try {
      const res = await api.get('/teacher/questions', {
        params: {
          page,
          per_page: pagination.pageSize,
          category_id: selectedCatId || undefined,
          difficulty: difficultyFilter || undefined,
          search: search || undefined,
          scope: scopeFilter === 'mine' ? 'mine' : scopeFilter === 'public' ? 'public' : undefined,
          tag: tagFilter || undefined,
        },
      });
      setQuestions(res.data.data);
      setPagination({
        current: res.data.current_page,
        pageSize: res.data.per_page,
        total: res.data.total,
      });
    } catch {
      message.error('Không thể tải danh sách câu hỏi.');
    } finally {
      setLoadingQuestions(false);
    }
  };

  const fetchFeedbacks = async () => {
    setLoadingFeedbacks(true);
    try {
      const res = await api.get('/teacher/question-feedbacks');
      setFeedbacks(res.data.data || []);
    } catch {
      message.error('Không thể tải phản hồi báo lỗi từ sinh viên.');
    } finally {
      setLoadingFeedbacks(false);
    }
  };

  const handleSendFeedbackReply = async (values) => {
    if (!replyModal.feedback) return;
    setReplying(true);
    try {
      const res = await api.put(`/teacher/question-feedbacks/${replyModal.feedback.id}/reply`, values);
      message.success(res.data.message || 'Đã gửi phản hồi.');
      setReplyModal({ visible: false, feedback: null });
      fetchFeedbacks();
    } catch {
      message.error('Thao tác phản hồi thất bại.');
    } finally {
      setReplying(false);
    }
  };

  // Convert categories to TreeData
  const formatTreeData = (items) => {
    return items.map((cat) => {
      const subItems = cat.children_recursive || cat.children || [];
      return {
        title: `${cat.name} (${cat.questions_count || 0})`,
        key: cat.id,
        children: subItems.length ? formatTreeData(subItems) : [],
      };
    });
  };

  const flattenCategories = (items, prefix = '') =>
    items.flatMap((c) => [
      { label: `${prefix}${c.name}`, value: c.id },
      ...flattenCategories(c.children_recursive || c.children || [], `${prefix}--- `),
    ]);

  const handleOpenCatModal = (parent = null, editing = null) => {
    setParentCatId(parent?.id || null);
    setEditingCategory(editing);
    setCatName(editing ? editing.name : '');
    setIsCatModalOpen(true);
  };

  const handleSaveCategory = async () => {
    if (!catName.trim()) {
      message.warning('Vui lòng nhập tên chương/chủ đề!');
      return;
    }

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
    }
  };

  const handleDeleteCategory = async (id) => {
    try {
      await api.delete(`/teacher/categories/${id}`);
      message.success('Đã xóa danh mục.');
      if (selectedCatId === id) setSelectedCatId(null);
      fetchCategories();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể xóa danh mục.');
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

  const canModifyQuestion = (q) => user?.role === 'admin' || q.created_by === user?.id;

  const columns = [
    {
      title: 'Nội dung câu hỏi',
      dataIndex: 'content',
      key: 'content',
      render: (content, r) => (
        <div>
          <MathContent content={content} />
          <div style={{ marginTop: 8, fontSize: 13, color: '#595959' }}>
            <Space size="large" wrap>
              {(r.options || []).map((o) => (
                <span
                  key={o.id}
                  style={{
                    color: o.is_correct ? '#389e0d' : '#595959',
                    fontWeight: o.is_correct ? 'bold' : 'normal',
                  }}
                >
                  {o.label}. {o.content} {o.is_correct && <CheckCircleOutlined />}
                </span>
              ))}
            </Space>
          </div>

          <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {r.created_by === user?.id ? (
              <Tag color="green">Kho của tôi</Tag>
            ) : (
              <Tag color="purple">Kho chung ({r.creator?.full_name || 'Admin'})</Tag>
            )}

            {r.visibility === 'pending_public' && (
              <Tag color="orange" icon={<CloudUploadOutlined />}>Đang chờ Admin duyệt lên kho chung</Tag>
            )}
            {r.visibility === 'public' && (
              <Tag color="blue">Kho dùng chung</Tag>
            )}

            {r.tags && r.tags.map((t) => (
              <Tag key={t} icon={<TagsOutlined />}>{t}</Tag>
            ))}
          </div>
        </div>
      ),
    },
    {
      title: 'Độ khó (Bloom)',
      dataIndex: 'difficulty',
      key: 'difficulty',
      width: 130,
      render: (diff) => {
        const d = difficultyMap[diff] || { label: diff, color: 'default' };
        return <Tag color={d.color}>{d.label}</Tag>;
      },
    },
    {
      title: 'Chương / Chủ đề',
      dataIndex: ['category', 'name'],
      key: 'category',
      width: 170,
      ellipsis: true,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 160,
      align: 'right',
      render: (_, r) => (
        <Space wrap>
          <Button
            size="small"
            title="Nhân bản câu hỏi"
            icon={<CopyOutlined />}
            onClick={() => handleDuplicateQuestion(r.id)}
          />

          {canModifyQuestion(r) && r.visibility === 'private' && (
            <Button
              size="small"
              title="Đề xuất lên Kho chung"
              icon={<CloudUploadOutlined />}
              onClick={() => handleRequestPublic(r.id, false)}
            >
              Đề xuất
            </Button>
          )}

          {canModifyQuestion(r) && r.visibility === 'pending_public' && (
            <Button
              size="small"
              danger
              title="Hủy đề xuất"
              icon={<RollbackOutlined />}
              onClick={() => handleRequestPublic(r.id, true)}
            >
              Rút lại
            </Button>
          )}

          {canModifyQuestion(r) && (
            <>
              <Button size="small" icon={<EditOutlined />} onClick={() => handleOpenEditQuestion(r)} />
              <Popconfirm
                title="Xóa câu hỏi này khỏi ngân hàng?"
                onConfirm={() => handleDeleteQuestion(r.id)}
              >
                <Button size="small" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ];

  const feedbackColumns = [
    {
      title: 'Học sinh',
      dataIndex: ['student', 'full_name'],
      key: 'student',
      width: 160,
      render: (name, r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{name}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>{r.student?.student_code || r.student?.email}</Text>
        </div>
      ),
    },
    {
      title: 'Bài thi / Đề thi',
      dataIndex: ['exam', 'title'],
      key: 'exam',
      width: 180,
      render: (t) => t || '---',
    },
    {
      title: 'Nội dung phản hồi từ học sinh',
      dataIndex: 'content',
      key: 'content',
      render: (c, r) => (
        <div>
          <Paragraph ellipsis={{ rows: 2 }} style={{ margin: 0 }}>{c}</Paragraph>
          {r.teacher_reply && (
            <div style={{ marginTop: 6, padding: '4px 8px', background: '#e6f4ff', borderRadius: 4, fontSize: 12 }}>
              <b>Lời giải đáp:</b> {r.teacher_reply}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status) => {
        const map = {
          pending: { label: 'Chờ giải đáp', color: 'orange' },
          resolved: { label: 'Đã giải quyết', color: 'green' },
          dismissed: { label: 'Bác bỏ', color: 'default' },
        };
        const s = map[status] || { label: status, color: 'default' };
        return <Tag color={s.color}>{s.label}</Tag>;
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
          type="primary"
          ghost
          icon={<CommentOutlined />}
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

  return (
    <div>
      <Tabs
        activeKey={mainTab}
        onChange={setMainTab}
        items={[
          {
            key: 'questions',
            label: (
              <span>
                <BookOutlined />
                Ngân hàng Câu hỏi
              </span>
            ),
          },
          {
            key: 'feedbacks',
            label: (
              <span>
                <CommentOutlined />
                Phản hồi & Báo lỗi từ Sinh viên
              </span>
            ),
          },
        ]}
      />

      {mainTab === 'questions' ? (
        <Row gutter={[16, 16]}>
          {/* Left Column: Category Tree */}
          <Col xs={24} md={7}>
            <Card
              title={
                <Space>
                  <FolderOutlined />
                  <span>Cây danh mục chương / bài</span>
                </Space>
              }
              extra={
                <Button size="small" icon={<PlusOutlined />} onClick={() => handleOpenCatModal(null)}>
                  Thêm gốc
                </Button>
              }
              style={{ height: '100%' }}
            >
              <div style={{ marginBottom: 12 }}>
                <Button
                  size="small"
                  type={selectedCatId === null ? 'primary' : 'default'}
                  block
                  onClick={() => setSelectedCatId(null)}
                >
                  Xem tất cả câu hỏi
                </Button>
              </div>

              {categories.length === 0 ? (
                <Text type="secondary">Chưa có danh mục nào.</Text>
              ) : (
                <Tree
                  showIcon
                  treeData={formatTreeData(categories)}
                  selectedKeys={selectedCatId ? [selectedCatId] : []}
                  onSelect={(selectedKeys) => {
                    setSelectedCatId(selectedKeys[0] || null);
                  }}
                />
              )}
            </Card>
          </Col>

          {/* Right Column: Questions Table */}
          <Col xs={24} md={17}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Title level={4} style={{ margin: 0 }}>
                Ngân hàng câu hỏi {selectedCatId ? `(Theo danh mục)` : ''}
              </Title>
              <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenCreateQuestion}>
                Thêm câu hỏi mới
              </Button>
            </div>

            <Space style={{ marginBottom: 16 }} wrap>
              <Input
                placeholder="Tìm theo nội dung..."
                prefix={<SearchOutlined />}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: 200 }}
                allowClear
              />
              <Select
                placeholder="Mức độ nhận thức"
                value={difficultyFilter || undefined}
                onChange={setDifficultyFilter}
                style={{ width: 160 }}
                allowClear
                options={[
                  { label: 'Tất cả mức độ', value: '' },
                  { label: 'Nhận biết (Remember)', value: 'remember' },
                  { label: 'Thông hiểu (Understand)', value: 'understand' },
                  { label: 'Vận dụng (Apply)', value: 'apply' },
                  { label: 'Vận dụng cao (High Apply)', value: 'high_apply' },
                ]}
              />
              <Select
                value={scopeFilter}
                onChange={setScopeFilter}
                style={{ width: 170 }}
                options={[
                  { label: 'Tất cả (Chung + Của tôi)', value: 'all' },
                  { label: 'Chỉ kho của tôi', value: 'mine' },
                  { label: 'Chỉ kho chung trường', value: 'public' },
                ]}
              />
              <Input
                placeholder="Lọc theo thẻ (Tag)..."
                prefix={<TagsOutlined />}
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                style={{ width: 160 }}
                allowClear
              />
            </Space>

            {selectedRowKeys.length > 0 && (
              <Card size="small" style={{ marginBottom: 12, background: '#e6f4ff', borderColor: '#91caff' }}>
                <Space wrap>
                  <span>Đã chọn <b>{selectedRowKeys.length}</b> câu hỏi:</span>
                  <Select
                    size="small"
                    placeholder="Đổi mức độ Bloom..."
                    style={{ width: 160 }}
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
                    style={{ width: 170 }}
                    onChange={(catId) => handleBulkUpdate({ category_id: catId })}
                    options={flattenCategories(categories)}
                  />
                  <Button
                    size="small"
                    icon={<CloudUploadOutlined />}
                    onClick={() => handleBulkUpdate({ visibility: 'public' })}
                  >
                    Đề xuất lên Kho chung
                  </Button>
                  <Popconfirm
                    title={`Xóa ${selectedRowKeys.length} câu hỏi đã chọn?`}
                    onConfirm={handleBulkDelete}
                  >
                    <Button size="small" danger icon={<DeleteOutlined />}>
                      Xóa hàng loạt
                    </Button>
                  </Popconfirm>
                  <Button size="small" type="link" onClick={() => setSelectedRowKeys([])}>
                    Bỏ chọn
                  </Button>
                </Space>
              </Card>
            )}

            <Table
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
              pagination={{
                ...pagination,
                onChange: (p) => fetchQuestions(p),
                showTotal: (total) => `Tổng số ${total} câu hỏi`,
              }}
            />
          </Col>
        </Row>
      ) : (
        <Card title="Danh sách phản hồi & Báo lỗi câu hỏi từ Sinh viên">
          <Table
            dataSource={feedbacks}
            columns={feedbackColumns}
            rowKey="id"
            loading={loadingFeedbacks}
            pagination={{ pageSize: 10 }}
            locale={{ emptyText: 'Chưa có thắc mắc câu hỏi nào từ sinh viên' }}
          />
        </Card>
      )}

      {/* Modal Add / Edit Category */}
      <Modal
        title={editingCategory ? 'Sửa danh mục' : parentCatId ? 'Thêm danh mục con' : 'Thêm chương gốc mới'}
        open={isCatModalOpen}
        onCancel={() => setIsCatModalOpen(false)}
        onOk={handleSaveCategory}
        okText="Lưu"
        cancelText="Hủy"
      >
        <div style={{ marginBottom: 12 }}>
          <label style={{ display: 'block', marginBottom: 6 }}>Thuộc môn học:</label>
          <Select
            style={{ width: '100%' }}
            disabled={Boolean(editingCategory || parentCatId)}
            value={selectedSubjectId}
            onChange={setSelectedSubjectId}
            options={subjects.map((s) => ({ label: `${s.code} - ${s.name}`, value: s.id }))}
          />
        </div>
        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', marginBottom: 6 }}>Tên chương / chủ đề:</label>
          <Input
            placeholder="Ví dụ: Chương 1: Mô hình mạng OSI"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
          />
        </div>
      </Modal>

      {/* Drawer Create / Edit Question with KaTeX Preview */}
      <Drawer
        title={editingQuestion ? 'Chỉnh sửa câu hỏi' : 'Tạo câu hỏi trắc nghiệm mới'}
        width={760}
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
        <Form form={qForm} layout="vertical" onFinish={handleSaveQuestion}>
          <Row gutter={16}>
            <Col span={14}>
              <Form.Item
                name="category_id"
                label="Thuộc chương / chủ đề"
                rules={[{ required: true, message: 'Vui lòng chọn danh mục!' }]}
              >
                <Select
                  placeholder="Chọn danh mục"
                  options={flattenCategories(categories)}
                />
              </Form.Item>
            </Col>
            <Col span={10}>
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
            <Col span={14}>
              <Form.Item name="tags" label="Gắn thẻ (Tags - phân loại nhanh)">
                <Select mode="tags" placeholder="Gõ tag và ấn Enter (VD: giữa kì, đồ thị, bài 3)" />
              </Form.Item>
            </Col>
            <Col span={10}>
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
            <Card size="small" title="Xem trước hiển thị công thức (Live Preview)" style={{ marginBottom: 16, background: '#fafafa' }}>
              <MathContent content={previewContent} />
            </Card>
          )}

          <Divider plain><Text strong>Các phương án lựa chọn (chọn nút Radio ở đáp án đúng)</Text></Divider>

          <Form.List name="options">
            {(fields) => (
              <div>
                {fields.map((field, index) => {
                  const label = ['A', 'B', 'C', 'D'][index];
                  return (
                    <Row key={field.key} gutter={12} align="middle" style={{ marginBottom: 12 }}>
                      <Col span={2} style={{ textAlign: 'center' }}>
                        <Form.Item
                          {...field}
                          name={[field.name, 'is_correct']}
                          valuePropName="checked"
                          noStyle
                        >
                          <Radio
                            checked={qForm.getFieldValue(['options', index, 'is_correct'])}
                            onChange={() => {
                              const opts = qForm.getFieldValue('options');
                              opts.forEach((o, i) => {
                                o.is_correct = i === index;
                              });
                              qForm.setFieldsValue({ options: [...opts] });
                            }}
                          />
                        </Form.Item>
                        <b style={{ marginLeft: 6 }}>{label}.</b>
                      </Col>
                      <Col span={22}>
                        <Form.Item
                          {...field}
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

          <Form.Item name="explanation" label="Lời giải chi tiết (hiển thị khi học sinh xem lại bài làm)">
            <Input.TextArea
              rows={3}
              placeholder="Giải thích tại sao đáp án trên là đúng..."
              onChange={(e) => setPreviewExplain(e.target.value)}
            />
          </Form.Item>

          {previewExplain && (
            <Card size="small" title="Xem trước lời giải" style={{ marginBottom: 16, background: '#fafafa' }}>
              <MathContent content={previewExplain} />
            </Card>
          )}
        </Form>
      </Drawer>

      {/* Modal Reply Question Feedback */}
      <Modal
        title="Giải đáp thắc mắc câu hỏi"
        open={replyModal.visible}
        onCancel={() => setReplyModal({ visible: false, feedback: null })}
        footer={null}
      >
        {replyModal.feedback && (
          <div>
            <div style={{ marginBottom: 12, padding: 10, background: '#f5f5f5', borderRadius: 6 }}>
              <div style={{ fontWeight: 600 }}>Nội dung học sinh báo lỗi:</div>
              <p style={{ margin: '4px 0 0' }}>{replyModal.feedback.content}</p>
            </div>

            <Form form={replyForm} layout="vertical" onFinish={handleSendFeedbackReply}>
              <Form.Item
                label="Lời giải đáp của Thầy/Cô"
                name="teacher_reply"
                rules={[{ required: true, message: 'Vui lòng nhập lời giải đáp' }]}
              >
                <Input.TextArea rows={4} placeholder="Giải thích chi tiết hoặc ghi nhận chỉnh sửa điểm..." />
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
                  <Button onClick={() => setReplyModal({ visible: false, feedback: null })}>Đóng</Button>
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
