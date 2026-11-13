import React, { useCallback, useEffect, useState } from 'react';
import { Table, Button, Input, Space, Modal, Form, message, Typography, Popconfirm } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined } from '@ant-design/icons';
import api from '../../api/client';

const { Title } = Typography;

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState(null);
  const [form] = Form.useForm();

  const fetchSubjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/subjects', {
        params: { all: true, search: search || undefined },
      });
      setSubjects(res.data);
    } catch {
      message.error('Không thể tải danh sách môn học.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchSubjects();
    }, 0);
    return () => clearTimeout(load);
  }, [search, fetchSubjects]);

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
      message.error(err.response?.data?.message || 'Có lỗi xảy ra.');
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
      render: (code) => <b style={{ color: '#1677ff' }}>{code}</b>,
    },
    {
      title: 'Tên môn học',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: 'Lớp học',
      dataIndex: 'classrooms_count',
      key: 'classrooms_count',
      render: (c) => c || 0,
    },
    {
      title: 'Chuyên đề',
      dataIndex: 'question_categories_count',
      key: 'question_categories_count',
      render: (c) => c || 0,
    },
    {
      title: 'Hành động',
      key: 'actions',
      render: (_, r) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => handleOpenEdit(r)}>
            Sửa
          </Button>
          <Popconfirm
            title="Bạn có chắc chắn muốn xóa môn học này?"
            onConfirm={() => handleDelete(r.id)}
            okText="Xóa"
            cancelText="Hủy"
          >
            <Button size="small" danger icon={<DeleteOutlined />}>
              Xóa
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>Danh mục Môn học</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenCreate}>
          Thêm môn học
        </Button>
      </div>

      <Input
        placeholder="Tìm kiếm môn học theo tên hoặc mã..."
        prefix={<SearchOutlined />}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ width: 300, marginBottom: 16 }}
        allowClear
      />

      <Table
        dataSource={subjects}
        columns={columns}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10 }}
      />

      <Modal
        title={editingSubject ? 'Chỉnh sửa môn học' : 'Thêm môn học mới'}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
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

          <div style={{ textAlign: 'right', marginTop: 16 }}>
            <Space>
              <Button onClick={() => setIsModalOpen(false)}>Hủy</Button>
              <Button type="primary" htmlType="submit">
                {editingSubject ? 'Lưu thay đổi' : 'Tạo môn học'}
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>
    </div>
  );
}

