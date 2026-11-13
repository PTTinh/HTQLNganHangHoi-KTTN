import React, { useCallback, useEffect, useState } from 'react';
import {
  Table,
  Button,
  Input,
  Select,
  Space,
  Tag,
  Modal,
  Form,
  message,
  Typography,
  Upload,
  Popconfirm,
} from 'antd';
import {
  UserAddOutlined,
  UploadOutlined,
  SearchOutlined,
  LockOutlined,
  UnlockOutlined,
  EditOutlined,
  DownloadOutlined,
  KeyOutlined,
} from '@ant-design/icons';
import api from '../../api/client';

const { Title, Text } = Typography;

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 15, total: 0 });
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importFile, setImportFile] = useState(null);

  // Reset password modal
  const [resetModal, setResetModal] = useState({ visible: false, user: null, newPassword: '' });

  const [form] = Form.useForm();

  const fetchUsers = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const res = await api.get('/admin/users', {
        params: {
          page,
          per_page: pagination.pageSize,
          search: search || undefined,
          role: roleFilter || undefined,
          status: statusFilter || undefined,
        },
      });
      setUsers(res.data.data);
      setPagination({
        current: res.data.current_page,
        pageSize: res.data.per_page,
        total: res.data.total,
      });
      setSelectedRowKeys([]);
    } catch {
      message.error('Không thể tải danh sách người dùng.');
    } finally {
      setLoading(false);
    }
  }, [pagination.pageSize, search, roleFilter, statusFilter]);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchUsers(1);
    }, 0);
    return () => clearTimeout(load);
  }, [fetchUsers]);

  const handleDownloadTemplate = async () => {
    try {
      const res = await api.get('/admin/users-template', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'Mau_Import_Nguoi_Dung.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      message.success('Đã tải xuống file Excel mẫu.');
    } catch {
      message.error('Không thể tải file mẫu.');
    }
  };

  const handleOpenCreate = () => {
    setEditingUser(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleOpenEdit = (user) => {
    setEditingUser(user);
    form.setFieldsValue({
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      student_code: user.student_code,
      status: user.status,
    });
    setIsModalOpen(true);
  };

  const handleSaveUser = async (values) => {
    try {
      if (editingUser) {
        await api.put(`/admin/users/${editingUser.id}`, values);
        message.success('Cập nhật tài khoản thành công!');
      } else {
        await api.post('/admin/users', values);
        message.success('Tạo tài khoản mới thành công!');
      }
      setIsModalOpen(false);
      fetchUsers(pagination.current);
    } catch (err) {
      message.error(err.response?.data?.message || 'Có lỗi xảy ra.');
    }
  };

  const handleToggleStatus = async (user) => {
    try {
      const res = await api.patch(`/admin/users/${user.id}/toggle-status`);
      message.success(res.data.message);
      fetchUsers(pagination.current);
    } catch (err) {
      message.error(err.response?.data?.message || 'Thao tác thất bại.');
    }
  };

  const handleBulkStatus = async (status) => {
    if (selectedRowKeys.length === 0) {
      message.warning('Vui lòng chọn ít nhất một người dùng.');
      return;
    }
    try {
      const res = await api.post('/admin/users/bulk-status', {
        user_ids: selectedRowKeys,
        status,
      });
      message.success(res.data.message);
      fetchUsers(pagination.current);
    } catch (err) {
      message.error(err.response?.data?.message || 'Thao tác thất bại.');
    }
  };

  const handleResetPassword = async () => {
    if (!resetModal.user) return;
    try {
      const res = await api.post(`/admin/users/${resetModal.user.id}/reset-password`, {
        password: resetModal.newPassword || undefined,
      });
      message.success(res.data.message);
      setResetModal({ visible: false, user: null, newPassword: '' });
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể đặt lại mật khẩu.');
    }
  };

  const handleImportExcel = async () => {
    if (!importFile) {
      message.warning('Vui lòng chọn file Excel!');
      return;
    }
    const formData = new FormData();
    formData.append('file', importFile);

    setImporting(true);
    try {
      const res = await api.post('/admin/users/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      message.success(res.data.message);
      setIsImportOpen(false);
      setImportFile(null);
      fetchUsers(1);
    } catch (err) {
      message.error(err.response?.data?.message || 'Import thất bại.');
    } finally {
      setImporting(false);
    }
  };

  const columns = [
    {
      title: 'Họ và tên',
      dataIndex: 'full_name',
      key: 'full_name',
      render: (name, r) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 500 }}>{name}</span>
          <span style={{ fontSize: 12, color: '#8c8c8c' }}>{r.email}</span>
        </Space>
      ),
    },
    {
      title: 'MSSV',
      dataIndex: 'student_code',
      key: 'student_code',
      render: (code) => code || '---',
    },
    {
      title: 'Vai trò',
      dataIndex: 'role',
      key: 'role',
      render: (role) => {
        const colors = { admin: 'red', teacher: 'blue', student: 'green' };
        const labels = { admin: 'Quản trị viên', teacher: 'Giáo viên', student: 'Học sinh' };
        return <Tag color={colors[role] || 'default'}>{labels[role] || role}</Tag>;
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Tag color={status === 'active' ? 'success' : 'error'}>
          {status === 'active' ? 'Hoạt động' : 'Đã khóa'}
        </Tag>
      ),
    },
    {
      title: 'Hành động',
      key: 'actions',
      align: 'right',
      render: (_, r) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => handleOpenEdit(r)}>
            Sửa
          </Button>
          <Button
            size="small"
            icon={<KeyOutlined />}
            onClick={() => setResetModal({ visible: true, user: r, newPassword: '123456' })}
          >
            Đổi MK
          </Button>
          <Popconfirm
            title={r.status === 'active' ? 'Bạn có chắc muốn khóa tài khoản này?' : 'Mở khóa tài khoản này?'}
            onConfirm={() => handleToggleStatus(r)}
            okText="Đồng ý"
            cancelText="Hủy"
          >
            <Button
              size="small"
              danger={r.status === 'active'}
              icon={r.status === 'active' ? <LockOutlined /> : <UnlockOutlined />}
            >
              {r.status === 'active' ? 'Khóa' : 'Mở'}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>Quản lý Người dùng</Title>
          <Text type="secondary">Quản lý tài khoản Admin, Giáo viên và Sinh viên toàn hệ thống</Text>
        </div>
        <Space>
          <Button icon={<DownloadOutlined />} onClick={handleDownloadTemplate}>
            Tải mẫu Excel
          </Button>
          <Button icon={<UploadOutlined />} onClick={() => setIsImportOpen(true)}>
            Import Excel
          </Button>
          <Button type="primary" icon={<UserAddOutlined />} onClick={handleOpenCreate}>
            Thêm tài khoản
          </Button>
        </Space>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <Space wrap>
          <Input
            placeholder="Tìm theo tên, email, MSSV..."
            prefix={<SearchOutlined />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 260 }}
            allowClear
          />
          <Select
            placeholder="Lọc vai trò"
            value={roleFilter || undefined}
            onChange={setRoleFilter}
            style={{ width: 150 }}
            allowClear
            options={[
              { label: 'Tất cả vai trò', value: '' },
              { label: 'Quản trị viên', value: 'admin' },
              { label: 'Giáo viên', value: 'teacher' },
              { label: 'Học sinh', value: 'student' },
            ]}
          />
          <Select
            placeholder="Lọc trạng thái"
            value={statusFilter || undefined}
            onChange={setStatusFilter}
            style={{ width: 140 }}
            allowClear
            options={[
              { label: 'Tất cả trạng thái', value: '' },
              { label: 'Hoạt động', value: 'active' },
              { label: 'Đã khóa', value: 'locked' },
            ]}
          />
        </Space>

        {selectedRowKeys.length > 0 && (
          <Space>
            <Text>Đã chọn <b>{selectedRowKeys.length}</b> tài khoản:</Text>
            <Button size="small" type="primary" onClick={() => handleBulkStatus('active')}>
              Kích hoạt hàng loạt
            </Button>
            <Popconfirm
              title={`Khóa ${selectedRowKeys.length} tài khoản đã chọn?`}
              onConfirm={() => handleBulkStatus('locked')}
            >
              <Button size="small" danger>
                Khóa hàng loạt
              </Button>
            </Popconfirm>
          </Space>
        )}
      </div>

      <Table
        dataSource={users}
        columns={columns}
        rowKey="id"
        loading={loading}
        rowSelection={{
          selectedRowKeys,
          onChange: setSelectedRowKeys,
        }}
        pagination={{
          ...pagination,
          onChange: (p) => fetchUsers(p),
          showTotal: (total) => `Tổng số ${total} tài khoản`,
        }}
      />

      {/* Modal Add / Edit User */}
      <Modal
        title={editingUser ? 'Chỉnh sửa tài khoản' : 'Thêm tài khoản mới'}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSaveUser}>
          <Form.Item
            name="full_name"
            label="Họ và tên"
            rules={[{ required: true, message: 'Vui lòng nhập họ và tên!' }]}
          >
            <Input placeholder="Nguyễn Văn A" />
          </Form.Item>

          <Form.Item
            name="email"
            label="Email đăng nhập"
            rules={[
              { required: true, message: 'Vui lòng nhập email!' },
              { type: 'email', message: 'Email không hợp lệ!' },
            ]}
          >
            <Input placeholder="user@demo.vn" />
          </Form.Item>

          <Form.Item
            name="role"
            label="Vai trò"
            initialValue="student"
            rules={[{ required: true, message: 'Vui lòng chọn vai trò!' }]}
          >
            <Select
              options={[
                { label: 'Học sinh / Sinh viên', value: 'student' },
                { label: 'Giáo viên', value: 'teacher' },
                { label: 'Quản trị viên', value: 'admin' },
              ]}
            />
          </Form.Item>

          <Form.Item name="student_code" label="Mã sinh viên / Học sinh (nếu có)">
            <Input placeholder="SV2026001" />
          </Form.Item>

          <Form.Item
            name="password"
            label={editingUser ? 'Mật khẩu mới (bỏ trống nếu giữ nguyên)' : 'Mật khẩu'}
            rules={editingUser ? [] : [{ required: true, message: 'Vui lòng nhập mật khẩu!' }, { min: 6, message: 'Ít nhất 6 ký tự!' }]}
          >
            <Input.Password placeholder="Tối thiểu 6 ký tự" />
          </Form.Item>

          {editingUser && (
            <Form.Item name="status" label="Trạng thái" initialValue="active">
              <Select
                options={[
                  { label: 'Hoạt động', value: 'active' },
                  { label: 'Bị khóa', value: 'locked' },
                ]}
              />
            </Form.Item>
          )}

          <div style={{ textAlign: 'right', marginTop: 16 }}>
            <Space>
              <Button onClick={() => setIsModalOpen(false)}>Hủy</Button>
              <Button type="primary" htmlType="submit">
                {editingUser ? 'Lưu thay đổi' : 'Tạo mới'}
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>

      {/* Modal Reset Password */}
      <Modal
        title={`Đặt lại mật khẩu cho: ${resetModal.user?.full_name}`}
        open={resetModal.visible}
        onCancel={() => setResetModal({ visible: false, user: null, newPassword: '' })}
        onOk={handleResetPassword}
        okText="Xác nhận đổi mật khẩu"
        cancelText="Hủy"
      >
        <div style={{ marginBottom: 12 }}>
          <Text type="secondary">Tài khoản: <b>{resetModal.user?.email}</b></Text>
        </div>
        <Form.Item label="Mật khẩu mới">
          <Input
            value={resetModal.newPassword}
            onChange={(e) => setResetModal({ ...resetModal, newPassword: e.target.value })}
            placeholder="Mặc định: 123456"
          />
        </Form.Item>
      </Modal>

      {/* Modal Import Excel */}
      <Modal
        title="Import danh sách người dùng từ file Excel"
        open={isImportOpen}
        onCancel={() => setIsImportOpen(false)}
        onOk={handleImportExcel}
        confirmLoading={importing}
        okText="Bắt đầu Import"
        cancelText="Đóng"
      >
        <div style={{ marginBottom: 16 }}>
          <p>Hỗ trợ file định dạng <code>.xlsx</code>, <code>.xls</code>, <code>.csv</code>.</p>
          <Button icon={<DownloadOutlined />} size="small" onClick={handleDownloadTemplate} style={{ marginBottom: 8 }}>
            Tải file mẫu Excel chuẩn
          </Button>
          <p style={{ color: '#8c8c8c', fontSize: 13, margin: 0 }}>
            Các cột tiêu đề: <code>ho_va_ten</code> (hoặc <code>full_name</code>), <code>email</code>, <code>role</code> (student/teacher/admin), <code>mssv</code> (hoặc <code>student_code</code>), <code>password</code>.
          </p>
        </div>
        <Upload
          beforeUpload={(file) => {
            setImportFile(file);
            return false;
          }}
          maxCount={1}
          onRemove={() => setImportFile(null)}
        >
          <Button icon={<UploadOutlined />}>Chọn file từ máy tính</Button>
        </Upload>
      </Modal>
    </div>
  );
}
