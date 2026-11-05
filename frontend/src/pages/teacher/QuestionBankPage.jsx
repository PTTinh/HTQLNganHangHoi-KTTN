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
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  FolderOutlined,
  BookOutlined,
  SearchOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';

const { Title, Text } = Typography;

export default function QuestionBankPage() {
  const [categories, setCategories] = useState([]);
  const [selectedCatId, setSelectedCatId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });

  // Filters
  const [search, setSearch] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');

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
    fetchQuestions(1);
  }, [selectedCatId, difficultyFilter, search]);

  const fetchSubjects = async () => {
    try {
      const res = await api.get('/admin/subjects', { params: { all: true } });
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
    } catch (err) {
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
        },
      });
      setQuestions(res.data.data);
      setPagination({
        current: res.data.current_page,
        pageSize: res.data.per_page,
        total: res.data.total,
      });
    } catch (err) {
      message.error('Không thể tải danh sách câu hỏi.');
    } finally {
      setLoadingQuestions(false);
    }
  };

  // Convert categories to TreeData
  const formatTreeData = (items) => {
    return items.map((cat) => ({
      title: `${cat.name} (${cat.questions_count || 0})`,
      key: cat.id,
      children: cat.children ? formatTreeData(cat.children) : [],
    }));
  };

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
    } catch (err) {
      message.error('Không thể xóa câu hỏi.');
    }
  };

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
        </div>
      ),
    },
    {
      title: 'Độ khó (Bloom)',
      dataIndex: 'difficulty',
      key: 'difficulty',
      width: 140,
      render: (diff) => {
        const d = difficultyMap[diff] || { label: diff, color: 'default' };
        return <Tag color={d.color}>{d.label}</Tag>;
      },
    },
    {
      title: 'Chương / Chủ đề',
      dataIndex: ['category', 'name'],
      key: 'category',
      width: 180,
      ellipsis: true,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 120,
      render: (_, r) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => handleOpenEditQuestion(r)} />
          <Popconfirm
            title="Xóa câu hỏi này khỏi ngân hàng?"
            onConfirm={() => handleDeleteQuestion(r.id)}
          >
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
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
              Ngân hàng câu hỏi {selectedCatId ? `(Đang lọc theo danh mục)` : ''}
            </Title>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenCreateQuestion}>
              Thêm câu hỏi mới
            </Button>
          </div>

          <Space style={{ marginBottom: 16 }} wrap>
            <Input
              placeholder="Tìm theo nội dung câu hỏi..."
              prefix={<SearchOutlined />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: 260 }}
              allowClear
            />
            <Select
              placeholder="Mức độ nhận thức (Bloom)"
              value={difficultyFilter || undefined}
              onChange={setDifficultyFilter}
              style={{ width: 180 }}
              allowClear
              options={[
                { label: 'Tất cả mức độ', value: '' },
                { label: 'Nhận biết (Remember)', value: 'remember' },
                { label: 'Thông hiểu (Understand)', value: 'understand' },
                { label: 'Vận dụng (Apply)', value: 'apply' },
                { label: 'Vận dụng cao (High Apply)', value: 'high_apply' },
              ]}
            />
          </Space>

          <Table
            dataSource={questions}
            columns={columns}
            rowKey="id"
            loading={loadingQuestions}
            pagination={{
              ...pagination,
              onChange: (p) => fetchQuestions(p),
            }}
          />
        </Col>
      </Row>

      {/* Modal Add / Edit Category */}
      <Modal
        title={editingCategory ? 'Sửa danh mục' : parentCatId ? 'Thêm danh mục con' : 'Thêm chương gốc mới'}
        open={isCatModalOpen}
        onCancel={() => setIsCatModalOpen(false)}
        onOk={handleSaveCategory}
        okText="Lưu"
        cancelText="Hủy"
      >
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
        width={720}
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
                  options={categories.flatMap((c) => [
                    { label: c.name, value: c.id },
                    ...(c.children || []).map((child) => ({ label: `--- ${child.name}`, value: child.id })),
                  ])}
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

          <Form.Item
            name="content"
            label="Nội dung câu hỏi (hỗ trợ công thức Toán/Lý/Hóa KaTeX: $x^2 + y^2 = r^2$)"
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
    </div>
  );
}

