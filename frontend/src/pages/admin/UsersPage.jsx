import RecordActions from '../../components/ui/RecordActions';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Card,
  Button,
  Input,
  Select,
  Space,
  Modal,
  Form,
  message,
  Upload,
  Popconfirm,
  Empty,
  Switch,
} from 'antd';
import {
  PlusOutlined,
  UploadOutlined,
  SearchOutlined,
  SlidersOutlined,
  DownloadOutlined,
  EditOutlined,
  KeyOutlined,
  LockOutlined,
  UnlockOutlined,
  MoreOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import RecordTable from '../../components/ui/RecordTable';
import PageHeader from '../../components/PageHeader';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { getInitials } from '../../utils/ui';

const ROLE_META = {
  admin: { label: 'Quản trị viên', cls: 'app-pill--red' },
  teacher: { label: 'Giáo viên', cls: 'app-pill--blue' },
  student: { label: 'Học sinh', cls: 'app-pill--green' },
};

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 15, total: 0 });
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [loadError, setLoadError] = useState('');
  const latestRequestRef = useRef(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [mobileSelecting, setMobileSelecting] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [savingUser, setSavingUser] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [resetModal, setResetModal] = useState({ visible: false, user: null, newPassword: '' });
  const [resettingPassword, setResettingPassword] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);

  const [form] = Form.useForm();
  const watchedStudentCode = Form.useWatch('student_code', form);

  const fetchUsers = useCallback(
    async (page = 1) => {
      const requestId = ++latestRequestRef.current;
      setLoadError('');
      setLoading(true);
      try {
        const res = await api.get('/admin/users', {
          params: {
            page,
            per_page: pagination.pageSize,
            search: debouncedSearch || undefined,
            role: roleFilter || undefined,
            status: statusFilter === 'teacher_pending' ? undefined : statusFilter || undefined,
            teacher_approval_pending: {
              active: 0,
              teacher_pending: 1,
            }[statusFilter],
          },
        });
        if (requestId !== latestRequestRef.current) return;
        setUsers(res.data.data || []);
        setPagination({
          current: res.data.current_page,
          pageSize: res.data.per_page,
          total: res.data.total,
        });
        setSelectedRowKeys([]);
      } catch {
        if (requestId === latestRequestRef.current) setLoadError('Không thể tải danh sách người dùng.');
      } finally {
        if (requestId === latestRequestRef.current) setLoading(false);
      }
    },
    [pagination.pageSize, debouncedSearch, roleFilter, statusFilter],
  );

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
    form.setFieldsValue({ role: 'student', student_code_verified: true });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (user) => {
    setEditingUser(user);
    form.setFieldsValue({
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      student_code: user.student_code,
      student_code_verified: Boolean(user.student_code_verified),
      status: user.status,
    });
    setIsModalOpen(true);
  };

  const handleSaveUser = async (values) => {
    setSavingUser(true);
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
      message.error(err.response?.data?.message || 'Có lỗi xảy ra khi lưu tài khoản.');
    } finally {
      setSavingUser(false);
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

  const handleApproveTeacher = async (user) => {
    try {
      const { data } = await api.patch(`/admin/users/${user.id}/approve-teacher-registration`);
      message.success(data.message);
      fetchUsers(statusFilter === 'teacher_pending' ? 1 : pagination.current);
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể duyệt đăng ký Giáo viên.');
    }
  };

  const handleBulkStatus = async (status) => {
    if (selectedRowKeys.length === 0) {
      message.warning('Vui lòng chọn ít nhất một người dùng.');
      return;
    }
    setBulkLoading(true);
    try {
      const res = await api.post('/admin/users/bulk-status', {
        user_ids: selectedRowKeys,
        status,
      });
      message.success(res.data.message);
      fetchUsers(pagination.current);
    } catch (err) {
      message.error(err.response?.data?.message || 'Thao tác thất bại.');
    } finally {
      setBulkLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!resetModal.user) return;
    if (resetModal.newPassword && resetModal.newPassword.length < 6) {
      message.warning('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    setResettingPassword(true);
    try {
      const res = await api.post(`/admin/users/${resetModal.user.id}/reset-password`, {
        password: resetModal.newPassword || undefined,
      });
      message.success(res.data.message);
      setResetModal({ visible: false, user: null, newPassword: '' });
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể đặt lại mật khẩu.');
    } finally {
      setResettingPassword(false);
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
      if (res.data.errors?.length > 0) {
        message.warning(`Có ${res.data.errors.length} dòng bị bỏ qua: ${res.data.errors[0]}`, 6);
      }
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
      title: 'Người dùng',
      dataIndex: 'full_name',
      key: 'full_name',
      width: 340,
      render: (name, r) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
          <span
            className="user-avatar-chip"
            style={{ background: 'var(--brand-soft)', color: 'var(--brand-primary)' }}
          >
            {getInitials(name)}
          </span>
          <div style={{ minWidth: 0, flex: 1, fontWeight: 600, color: 'var(--text-primary)', wordBreak: 'break-word' }}>
            {name}
            <div className="kttn-exam-facts">{r.email}{r.student_code && ' · ' + r.student_code}</div>
          </div>
        </div>
      ),
    },
    {
      title: 'Vai trò',
      dataIndex: 'role',
      key: 'role',
      width: 145,
      render: (role) => {
        const meta = ROLE_META[role] || { label: role, cls: 'app-pill--slate' };
        return <span className={`app-pill ${meta.cls}`}>{meta.label}</span>;
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 135,
      render: (status, user) => user.teacher_approval_pending ? (
        <div>
          <span className="app-pill app-pill--amber">Chờ duyệt Giáo viên</span>
          <div>{user.email_verified_at ? 'Email đã xác minh' : 'Email chưa xác minh'}</div>
          {status === 'locked' && <div>Đã khóa</div>}
        </div>
      ) : (
        <span className={`app-pill ${status === 'active' ? 'app-pill--green' : 'app-pill--red'}`}>
          <span className="app-pill-dot" />
          {status === 'active' ? 'Hoạt động' : 'Đã khóa'}
        </span>
      ),
    },
    {
      title: 'Hành động',
      key: 'actions',
      width: 248,
      render: (_, r) => {
        const isActive = r.status === 'active';
        const items = [
          ...(r.teacher_approval_pending ? [{
            key: 'approve-teacher',
            label: 'Duyệt đăng ký',
            disabled: !isActive || !r.email_verified_at,
            onClick: () => Modal.confirm({
              title: 'Duyệt đăng ký Giáo viên?',
              content: `${r.full_name} (${r.email})`,
              okText: 'Duyệt đăng ký',
              cancelText: 'Hủy',
              onOk: () => handleApproveTeacher(r),
            }),
          }] : []),
          {
            key: 'edit',
            label: 'Sửa thông tin',
            icon: <EditOutlined />,
            onClick: () => handleOpenEdit(r),
          },
          {
            key: 'reset-password',
            label: 'Đổi mật khẩu',
            icon: <KeyOutlined />,
            onClick: () => setResetModal({ visible: true, user: r, newPassword: '' }),
          },
          { type: 'divider' },
          {
            key: 'toggle-status',
            label: isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản',
            icon: isActive ? <LockOutlined /> : <UnlockOutlined />,
            danger: isActive,
            onClick: () =>
              Modal.confirm({
                title: isActive ? 'Khóa tài khoản này?' : 'Mở khóa tài khoản này?',
                content: `${r.full_name} (${r.email})`,
                okText: isActive ? 'Khóa tài khoản' : 'Mở khóa',
                okButtonProps: isActive ? { danger: true } : undefined,
                cancelText: 'Hủy',
                onOk: () => handleToggleStatus(r),
              }),
          },
        ];

        return <RecordActions menu={{ items }}>
          <Button icon={<MoreOutlined />} aria-label={'Thao tác với ' + r.full_name} />
        </RecordActions>;
      },
    },
  ];

  return (
    <div className="admin-page admin-users">
      <PageHeader
        title="Quản lý người dùng"
        subtitle="Tìm, duyệt, khóa hoặc đặt lại mật khẩu tài khoản."
        extra={
          <div className="admin-user-header-actions">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenCreate}>
              Thêm tài khoản
            </Button>
            <Button className="admin-import-action" icon={<UploadOutlined />} onClick={() => setIsImportOpen(true)}>
              Nhập danh sách
            </Button>
            <Button className="pill-btn--blue" icon={<DownloadOutlined />} onClick={handleDownloadTemplate}>
              Tải mẫu Excel
            </Button>
          </div>
        }
      />

      {selectedRowKeys.length > 0 && (
        <div className="soft-banner soft-banner--blue" style={{ marginBottom: 14 }}>
          <span>
            Đã chọn <strong>{selectedRowKeys.length}</strong> tài khoản
          </span>
          <Space wrap>
            <Button size="small" type="primary" loading={bulkLoading} onClick={() => handleBulkStatus('active')}>
              Kích hoạt hàng loạt
            </Button>
            <Popconfirm
              title={`Khóa ${selectedRowKeys.length} tài khoản đã chọn?`}
              onConfirm={() => handleBulkStatus('locked')}
              okText="Đồng ý"
              cancelText="Hủy"
            >
              <Button size="small" danger loading={bulkLoading}>
                Khóa hàng loạt
              </Button>
            </Popconfirm>
          </Space>
        </div>
      )}

      <Card
        className="app-card admin-user-search"
        variant="borderless"
        styles={{ body: { padding: 0 } }}
      >
        <div className="kttn-filter-card kttn-users-filter">
          <div><label htmlFor="users-search">Tìm kiếm</label>
            <Input id="users-search" placeholder="Tên, email hoặc mã học viên" prefix={<SearchOutlined />}
              value={search} onChange={event => setSearch(event.target.value)} allowClear />
          </div>
          <div className="admin-users-mobile-controls">
            <Button icon={<SlidersOutlined aria-hidden="true" />} aria-expanded={filtersOpen} aria-controls="admin-user-filters"
              onClick={() => setFiltersOpen(!filtersOpen)}>
              Bộ lọc ({Number(Boolean(roleFilter)) + Number(Boolean(statusFilter))})
            </Button>
            <Button aria-pressed={mobileSelecting} onClick={() => {
              setMobileSelecting(!mobileSelecting);
              if (mobileSelecting) setSelectedRowKeys([]);
            }}>{mobileSelecting ? 'Xong' : 'Chọn nhiều'}</Button>
          </div>
          <div id="admin-user-filters" className={'record-filter-fields' + (filtersOpen ? ' is-open' : '')}>
          <div><label htmlFor="users-role">Vai trò</label>
            <Select id="users-role" value={roleFilter} onChange={setRoleFilter} options={[
              { label: 'Tất cả vai trò', value: '' }, { label: 'Quản trị viên', value: 'admin' },
              { label: 'Giáo viên', value: 'teacher' }, { label: 'Học sinh', value: 'student' },
            ]} />
          </div>
          <div><label htmlFor="users-status">Trạng thái</label>
            <Select id="users-status" value={statusFilter} onChange={setStatusFilter} options={[
              { label: 'Tất cả trạng thái', value: '' }, { label: 'Đang hoạt động', value: 'active' },
              { label: 'Đã khóa', value: 'locked' }, { label: 'Chờ duyệt giáo viên', value: 'teacher_pending' },
            ]} />
          </div>
          <Button className="record-clear-filter" onClick={() => { setRoleFilter(''); setStatusFilter(''); }}>Xóa bộ lọc</Button>
          </div>
        </div>
      </Card>
      <Card className="app-card admin-user-list" variant="borderless" styles={{ body: { padding: 0 } }}>
        <RecordTable error={loadError} onRetry={() => fetchUsers(pagination.current)} headingKey="full_name"
          mobileSelecting={mobileSelecting}
          mobileRender={(record, cell) => <>
            <div className="record-heading admin-record-heading">
              <div>
                <h3>{record.full_name}</h3>
                <p className="record-secondary">{record.email}</p>
                {record.student_code && <p className="record-secondary">Mã học viên {record.student_code}</p>}
              </div>
              {cell('actions')}
            </div>
            <div className="record-facts">
              {cell('role')}{cell('status')}
              {record.student_code && <span className={`app-pill ${record.student_code_verified ? 'app-pill--green' : 'app-pill--amber'}`}>
                <span className="app-pill-dot" />{record.student_code_verified ? 'Đã xác thực' : 'Chưa xác thực'}
              </span>}
            </div>
          </>}
          className="app-table"
          dataSource={users}
          columns={columns}
          rowKey="id"
          loading={loading}
          scroll={{ x: 980 }}
          rowSelection={{
            selectedRowKeys,
            onChange: setSelectedRowKeys,
          }}
          locale={{
            emptyText: (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={debouncedSearch || roleFilter || statusFilter ? "Không tìm thấy tài khoản phù hợp" : "Chưa có tài khoản"} />
            ),
          }}
          pagination={{
            ...pagination,
            hideOnSinglePage: true,
            showSizeChanger: false,
            onChange: (p) => fetchUsers(p),
            showTotal: (total) => `Tổng số ${total} tài khoản`,
          }}
        />
      </Card>

      <Modal
        title={editingUser ? 'Chỉnh sửa tài khoản' : 'Thêm tài khoản mới'}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        destroyOnHidden
        className="admin-edit-modal"
      >
        <Form className="admin-account-form" form={form} layout="vertical" requiredMark={false} onFinish={handleSaveUser}>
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
            extra={editingUser?.teacher_approval_pending ? 'Có thể đổi vai trò sau khi duyệt đăng ký.' : undefined}
            rules={[{ required: true, message: 'Vui lòng chọn vai trò!' }]}
          >
            <Select
              disabled={Boolean(editingUser?.teacher_approval_pending)}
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

          {Boolean(watchedStudentCode?.trim()) && (
            <Form.Item
              name="student_code_verified"
              label="Xác thực MSSV chính thức"
              valuePropName="checked"
              initialValue={true}
            >
              <Switch checkedChildren="Đã xác thực" unCheckedChildren="Chưa xác thực" />
            </Form.Item>
          )}

          <Form.Item
            name="password"
            label={editingUser ? 'Mật khẩu mới (bỏ trống nếu giữ nguyên)' : 'Mật khẩu'}
            rules={
              editingUser
                ? [{ min: 6, message: 'Ít nhất 6 ký tự!' }]
                : [
                    { required: true, message: 'Vui lòng nhập mật khẩu!' },
                    { min: 6, message: 'Ít nhất 6 ký tự!' },
                  ]
            }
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

          <div className="admin-form-actions" style={{ textAlign: 'right', marginTop: 18 }}>
            <Space>
              <Button onClick={() => setIsModalOpen(false)}>Hủy</Button>
              <Button type="primary" htmlType="submit" loading={savingUser}>
                {editingUser ? 'Lưu thay đổi' : 'Tạo mới'}
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>

      <Modal
        title={`Đặt lại mật khẩu: ${resetModal.user?.full_name || ''}`}
        className="admin-edit-modal"
        open={resetModal.visible}
        onCancel={() => setResetModal({ visible: false, user: null, newPassword: '' })}
        onOk={handleResetPassword}
        confirmLoading={resettingPassword}
        okText="Xác nhận đổi mật khẩu"
        cancelText="Hủy"
      >
        <div style={{ marginBottom: 12, fontSize: 13.5, color: 'var(--text-muted)' }}>
          Tài khoản: <strong style={{ color: 'var(--text-primary)' }}>{resetModal.user?.email}</strong>
        </div>
        <Form layout="vertical">
          <Form.Item
            label="Mật khẩu mới (tùy chọn)"
            extra="Bỏ trống để vô hiệu hóa mật khẩu cũ và gửi liên kết đặt lại dùng một lần qua email."
            style={{ marginBottom: 0 }}
          >
            <Input.Password
              value={resetModal.newPassword}
              onChange={(e) => setResetModal({ ...resetModal, newPassword: e.target.value })}
              placeholder="Bỏ trống để gửi liên kết qua email"
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Import danh sách người dùng từ file Excel"
        className="admin-edit-modal"
        open={isImportOpen}
        onCancel={() => {
          setIsImportOpen(false);
          setImportFile(null);
        }}
        onOk={handleImportExcel}
        confirmLoading={importing}
        okText="Bắt đầu Import"
        cancelText="Đóng"
      >
        <div style={{ marginBottom: 16 }}>
          <p style={{ marginBottom: 8, color: 'var(--text-secondary)' }}>
            Hỗ trợ file định dạng <code>.xlsx</code>, <code>.xls</code>, <code>.csv</code>.
          </p>
          <Button
            icon={<DownloadOutlined />}
            size="small"
            onClick={handleDownloadTemplate}
            style={{ marginBottom: 10 }}
          >
            Tải file mẫu Excel chuẩn
          </Button>
          <p style={{ color: 'var(--text-muted)', fontSize: 12.5, margin: 0 }}>
            Các cột tiêu đề: <code>ho_va_ten</code> (hoặc <code>full_name</code>), <code>email</code>,{' '}
            <code>role</code> (student/teacher/admin), <code>mssv</code> (hoặc <code>student_code</code>),{' '}
            <code>password</code> (bỏ trống để gửi liên kết kích hoạt dùng một lần qua email).
          </p>
        </div>
        <Upload.Dragger
          beforeUpload={(file) => {
            setImportFile(file);
            return false;
          }}
          maxCount={1}
          accept=".xlsx,.xls,.csv"
          onRemove={() => setImportFile(null)}
        >
          <UploadOutlined className="admin-upload-icon" />
          <p className="admin-upload-title">Kéo thả file Excel vào đây</p>
          <p className="admin-upload-hint">hoặc nhấn để chọn từ máy tính · XLSX, XLS, CSV</p>
        </Upload.Dragger>
      </Modal>
    </div>
  );
}
