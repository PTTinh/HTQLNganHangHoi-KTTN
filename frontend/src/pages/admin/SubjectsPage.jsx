import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Card, Table, Button, Input, Space, Modal, Form, message, Popconfirm } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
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
  const [form] = Form.useForm();

  const fetchSubjects = useCallback(async () => {
    const requestId = ++latestRequestRef.current;
    setLoading(true);
    try {
      const res = await api.get('/admin/subjects', {
        params: { all: true, search: debouncedSearch || undefined },
      });
      if (requestId !== latestRequestRef.current) return;
      setSubjects(res.data);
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
      width: 130,
      render: (code) => <span style={{ fontWeight: 700, color: '#0f172a' }}>{code}</span>,
    },
    {
      title: 'Tên môn học',
      dataIndex: 'name',
      key: 'name',
      render: (name) => <span style={{ fontWeight: 500, color: '#0f172a' }}>{name}</span>,
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      render: (desc) => <span style={{ color: '#475569' }}>{desc || '—'}</span>,
    },
    {
      title: 'Lớp học',
      dataIndex: 'classrooms_count',
      key: 'classrooms_count',
      width: 110,
      render: (c) => <span style={{ fontWeight: 500, color: '#334155' }}>{c || 0}</span>,
    },
    {
      title: 'Chuyên đề',
      dataIndex: 'question_categories_count',
      key: 'question_categories_count',
      width: 110,
      render: (c) => <span style={{ fontWeight: 500, color: '#334155' }}>{c || 0}</span>,
    },
    {
      title: 'Hành động',
      key: 'actions',
      width: 130,
      align: 'right',
      render: (_, r) => (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
          <Button type="link" size="small" style={{ padding: 0 }} onClick={() => handleOpenEdit(r)}>
            Sửa
          </Button>
          <span style={{ color: '#cbd5e1' }}>·</span>
          <Popconfirm
            title="Bạn có chắc chắn muốn xóa môn học này?"
            onConfirm={() => handleDelete(r.id)}
            okText="Xóa"
            cancelText="Hủy"
          >
            <Button type="link" size="small" danger style={{ padding: 0 }}>
              Xóa
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Danh mục Môn học"
        subtitle="Tổ chức môn học, chuyên mục và nội dung giảng dạy."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenCreate}>
            Thêm môn học
          </Button>
        }
      />

      <div style={{ marginBottom: 16 }}>
        <Input
          placeholder="Tìm kiếm môn học theo tên hoặc mã..."
          prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 320, maxWidth: '100%' }}
          allowClear
        />
      </div>

      <Card
        className="app-card"
        variant="borderless"
        title={`Danh mục môn học · ${subjects.length} môn`}
        styles={{ body: { padding: 0 } }}
      >
        <Table
          className="app-table"
          dataSource={subjects}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 10,
            showTotal: (total, range) => `Hiển thị ${range[0]}–${range[1]} / ${total} môn học`,
            style: { padding: '12px 20px', margin: 0 },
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
