import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Card, Table, Button, Input, Space, Modal, Form, message, Popconfirm, Empty } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import api from '../../api/client';
import PageHeader from '../../components/PageHeader';
import useDebouncedValue from '../../hooks/useDebouncedValue';

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const latestRequestRef = useRef(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const fetchSubjects = useCallback(async () => {
    const requestId = ++latestRequestRef.current;
    setLoading(true);
    try {
      const res = await api.get('/admin/subjects', {
        params: { all: true, search: debouncedSearch || undefined },
      });
      if (requestId !== latestRequestRef.current) return;
      setSubjects(res.data || []);
    } catch {
      if (requestId === latestRequestRef.current) message.error('Không thể tải danh sách môn học.');
    } finally {
      if (requestId === latestRequestRef.current) setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchSubjects();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchSubjects]);

  const handleOpenCreate = () => {
    setEditingSubject(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleOpenEdit = (sub) => {
    setEditingSubject(sub);
    form.setFieldsValue({
      code: sub.code,
      name: sub.name,
      description: sub.description,
    });
    setIsModalOpen(true);
  };

  const handleSave = async (values) => {
    setSaving(true);
    try {
      if (editingSubject) {
        await api.put(`/admin/subjects/${editingSubject.id}`, values);
        message.success('Cập nhật môn học thành công!');
      } else {
        await api.post('/admin/subjects', values);
        message.success('Thêm môn học mới thành công!');
      }
      setIsModalOpen(false);
      fetchSubjects();
    } catch (err) {
      message.error(err.response?.data?.message || 'Có lỗi xảy ra khi lưu môn học.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/admin/subjects/${id}`);
      message.success('Đã xóa môn học.');
      fetchSubjects();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể xóa môn học.');
    }
  };

  const columns = [
    {
      title: 'Mã môn',
      dataIndex: 'code',
      key: 'code',
      width: 130,
      render: (code) => <span className="app-pill app-pill--blue">{code}</span>,
    },
    {
      title: 'Tên môn học',
      dataIndex: 'name',
      key: 'name',
      render: (name) => <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{name}</span>,
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      render: (desc) => <span style={{ color: 'var(--text-secondary)' }}>{desc || '—'}</span>,
    },
    {
      title: 'Lớp học',
      dataIndex: 'classrooms_count',
      key: 'classrooms_count',
      width: 115,
      render: (c) => <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c || 0} lớp</span>,
    },
    {
      title: 'Chuyên đề',
      dataIndex: 'question_categories_count',
      key: 'question_categories_count',
      width: 120,
      render: (c) => <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c || 0} mục</span>,
    },
    {
      title: 'Hành động',
      key: 'actions',
      width: 175,
      align: 'right',
      render: (_, r) => (
        <Space size={8}>
          <Button
            size="small"
            className="pill-btn pill-btn--blue"
            icon={<EditOutlined />}
            onClick={() => handleOpenEdit(r)}
          >
            Sửa
          </Button>
          <Popconfirm
            title="Bạn có chắc chắn muốn xóa môn học này?"
            onConfirm={() => handleDelete(r.id)}
            okText="Xóa"
            cancelText="Hủy"
          >
            <Button size="small" className="pill-btn pill-btn--red" icon={<DeleteOutlined />}>
              Xóa
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Danh mục Môn học"
        subtitle="Tổ chức môn học, chuyên mục và nội dung giảng dạy toàn trường."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenCreate}>
            Thêm môn học
          </Button>
        }
      />

      <Card className="app-card" variant="borderless" style={{ marginBottom: 16 }} styles={{ body: { padding: 16 } }}>
        <div
          className="app-toolbar"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}
        >
          <Input
            placeholder="Tìm kiếm môn học theo tên hoặc mã..."
            prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 340, maxWidth: '100%' }}
            allowClear
          />
          <span style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 500 }}>
            Tổng cộng: <strong style={{ color: 'var(--text-primary)' }}>{subjects.length}</strong> môn học
          </span>
        </div>
      </Card>

      <Card
        className="app-card"
        variant="borderless"
        title={`Danh mục môn học (${subjects.length} môn)`}
        styles={{ body: { padding: 0 } }}
      >
        <Table
          className="app-table"
          dataSource={subjects}
          columns={columns}
          rowKey="id"
          loading={loading}
          scroll={{ x: 760 }}
          locale={{
            emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có môn học nào" />,
          }}
          pagination={{
            pageSize: 10,
            showTotal: (total, range) => `Hiển thị ${range[0]}–${range[1]} / ${total} môn học`,
          }}
        />
      </Card>

      <Modal
        title={editingSubject ? 'Chỉnh sửa môn học' : 'Thêm môn học mới'}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" requiredMark={false} onFinish={handleSave}>
          <Form.Item
            name="code"
            label="Mã môn học"
            rules={[{ required: true, message: 'Vui lòng nhập mã môn (VD: INT1332)!' }]}
          >
            <Input placeholder="INT1332" />
          </Form.Item>

          <Form.Item
            name="name"
            label="Tên môn học"
            rules={[{ required: true, message: 'Vui lòng nhập tên môn!' }]}
          >
            <Input placeholder="Mạng máy tính" />
          </Form.Item>

          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={3} placeholder="Mô tả ngắn gọn về môn học..." />
          </Form.Item>

          <div style={{ textAlign: 'right', marginTop: 18 }}>
            <Space>
              <Button onClick={() => setIsModalOpen(false)}>Hủy</Button>
              <Button type="primary" htmlType="submit" loading={saving}>
                {editingSubject ? 'Lưu thay đổi' : 'Tạo môn học'}
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
