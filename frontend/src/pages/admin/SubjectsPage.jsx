import RecordActions from '../../components/ui/RecordActions';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Card, Button, Input, Space, Modal, Form, message, Empty } from 'antd';
import { PlusOutlined, SearchOutlined, MoreOutlined, RightOutlined } from '@ant-design/icons';
import api from '../../api/client';
import RecordTable from '../../components/ui/RecordTable';
import PageHeader from '../../components/PageHeader';
import useDebouncedValue from '../../hooks/useDebouncedValue';

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [loadError, setLoadError] = useState('');
  const latestRequestRef = useRef(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const fetchSubjects = useCallback(async () => {
    const requestId = ++latestRequestRef.current;
    setLoadError('');
    setLoading(true);
    try {
      const res = await api.get('/admin/subjects', {
        params: { all: true, search: debouncedSearch || undefined },
      });
      if (requestId !== latestRequestRef.current) return;
      setSubjects(res.data || []);
    } catch {
      if (requestId === latestRequestRef.current) setLoadError('Không thể tải danh sách môn học.');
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

  const renderSubjectActions = record => (
    <RecordActions menu={{ items: [
      { key: 'edit', label: 'Sửa môn học', onClick: () => handleOpenEdit(record) },
      { key: 'delete', label: 'Xóa môn học', danger: true,
        onClick: () => Modal.confirm({
          title: 'Xóa môn học “' + record.name + '”?', okText: 'Xóa', cancelText: 'Hủy',
          okButtonProps: { danger: true }, onOk: () => handleDelete(record.id),
        }) },
    ] }}>
      <Button aria-label={'Thao tác với ' + record.name} icon={<MoreOutlined />} />
    </RecordActions>
  );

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
      width: 190,
      render: (name) => <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{name}</span>,
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      width: 230,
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
      width: 100,
      align: 'right',
      render: (_, record) => renderSubjectActions(record),
    },
  ];

  return (
    <div className="admin-page admin-subjects">
      <PageHeader
        title="Danh mục môn học"
        subtitle="Mã môn dùng chung cho lớp học, chuyên đề và kỳ thi."
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={handleOpenCreate}>Thêm môn học</Button>}
      />

      <Card className="app-card" styles={{ body: { padding: 0 } }}>
        <div className="kttn-filter-card">
          <label htmlFor="subject-search">Tìm theo mã hoặc tên môn</label>
          <Input id="subject-search" placeholder="Mã hoặc tên môn" prefix={<SearchOutlined />}
            value={search} onChange={event => setSearch(event.target.value)} allowClear />
        </div>
        <RecordTable error={loadError} onRetry={fetchSubjects} headingKey="name"
          mobileRender={(record) => <>
            <div className="record-heading admin-record-heading"><h3>{record.name}</h3>{renderSubjectActions(record)}</div>
            <p className="record-secondary">{record.code} · {record.classrooms_count || 0} lớp · {record.question_categories_count || 0} chuyên đề</p>
            <details className="admin-subject-description">
              <summary>Chi tiết <RightOutlined aria-hidden="true" /></summary>
              <p>{record.description || 'Chưa có mô tả'}</p>
            </details>
          </>}
          className="app-table"
          dataSource={subjects}
          columns={columns}
          rowKey="id"
          loading={loading}
          scroll={{ x: 960 }}
          locale={{
            emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={debouncedSearch ? "Không tìm thấy môn học phù hợp" : "Chưa có môn học nào"} />,
          }}
          pagination={{
            pageSize: 10,
            hideOnSinglePage: true,
            showTotal: (total, range) => range[1] === total && range[0] === 1
              ? `Hiển thị ${total} môn học`
              : `Hiển thị ${range[0]}–${range[1]} / ${total} môn học`,
          }}
        />
      </Card>

      <Modal
        title={editingSubject ? 'Chỉnh sửa môn học' : 'Thêm môn học mới'}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        destroyOnHidden
        width={480}
        className="admin-edit-modal"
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
