import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Table,
  Button,
  Card,
  Space,
  Modal,
  Form,
  Input,
  Select,
  Drawer,
  message,
  Popconfirm,
  Tabs,
  Switch,
  Empty,
  Grid,
} from 'antd';
import {
  BarChartOutlined,
  BookOutlined,
  CopyOutlined,
  DeleteOutlined,
  DownloadOutlined,
  ExclamationCircleOutlined,
  FileTextOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  TeamOutlined,
  UserAddOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import RecordTable from '../../components/ui/RecordTable';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import { getAvatarColor, getInitials } from '../../utils/ui';

const MEMBER_STATUS_META = {
  approved: { label: 'Đã duyệt', cls: 'app-pill--green' },
  pending: { label: 'Chờ duyệt', cls: 'app-pill--amber' },
  blocked: { label: 'Đã chặn', cls: 'app-pill--red' },
};

export default function ClassroomsPage() {
  const screens = Grid.useBreakpoint();
  const [classrooms, setClassrooms] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState('');

  // Create classroom modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form] = Form.useForm();

  // Classroom detail drawer
  const [selectedClass, setSelectedClass] = useState(null);
  const [members, setMembers] = useState([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerTab, setDrawerTab] = useState('members');
  const [savingSetting, setSavingSetting] = useState(false);
  const [updatingMemberId, setUpdatingMemberId] = useState(null);

  // Gradebook state
  const [gradebook, setGradebook] = useState(null);
  const [gradebookError, setGradebookError] = useState('');
  const [gradebookLoading, setGradebookLoading] = useState(false);

  // Add students modal
  const [isAddStudentsOpen, setIsAddStudentsOpen] = useState(false);
  const [studentInput, setStudentInput] = useState('');
  const [addingStudents, setAddingStudents] = useState(false);

  const fetchClassrooms = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.get('/teacher/classrooms', { params: { all: true } });
      setClassrooms(res.data || []);
    } catch (err) {
      const msg = err.response?.data?.message || 'Không thể tải danh sách lớp học.';
      setErrorMsg(msg);
      message.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchSubjects = useCallback(async () => {
    try {
      const res = await api.get('/subjects', { params: { all: true } });
      setSubjects(res.data || []);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchClassrooms();
      fetchSubjects();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchClassrooms, fetchSubjects]);

  const academicYears = useMemo(() => {
    const set = new Set(classrooms.map((c) => c.academic_year).filter(Boolean));
    return Array.from(set);
  }, [classrooms]);

  const filteredClassrooms = useMemo(() => {
    return classrooms.filter((c) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        c.name?.toLowerCase().includes(q) ||
        c.class_code?.toLowerCase().includes(q) ||
        c.subject?.name?.toLowerCase().includes(q);
      const matchYear = !yearFilter || c.academic_year === yearFilter;
      return matchSearch && matchYear;
    });
  }, [classrooms, search, yearFilter]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.student?.full_name?.toLowerCase().includes(q) ||
        m.student?.email?.toLowerCase().includes(q) ||
        m.student?.student_code?.toLowerCase().includes(q)
    );
  }, [members, memberSearch]);

  const totalStudentsSum = useMemo(
    () => filteredClassrooms.reduce((acc, c) => acc + (c.total_students || 0), 0),
    [filteredClassrooms]
  );

  const fetchGradebook = async (classroomId) => {
    setGradebookError('');
    setGradebookLoading(true);
    try {
      const res = await api.get(`/teacher/classrooms/${classroomId}/gradebook`);
      setGradebook(res.data);
    } catch {
      setGradebookError('Không thể tải dữ liệu sổ điểm của lớp.');
    } finally {
      setGradebookLoading(false);
    }
  };

  const handleExportGradebook = async () => {
    if (!selectedClass) return;
    try {
      const res = await api.get(`/teacher/classrooms/${selectedClass.id}/gradebook/export`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `So_diem_${selectedClass.class_code}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      message.success('Đã tải xuống sổ điểm Excel!');
    } catch {
      message.error('Không thể xuất file Excel sổ điểm.');
    }
  };

  const handleCreate = async (values) => {
    setCreating(true);
    try {
      await api.post('/teacher/classrooms', values);
      message.success('Tạo lớp học thành công!');
      setIsCreateOpen(false);
      form.resetFields();
      fetchClassrooms();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể tạo lớp học.');
    } finally {
      setCreating(false);
    }
  };

  const handleOpenDrawer = async (classroom, initialTab = 'members') => {
    setSelectedClass(classroom);
    setDrawerTab(initialTab);
    setMemberSearch('');
    setGradebook(null);
    setDrawerLoading(true);
    try {
      const res = await api.get(`/teacher/classrooms/${classroom.id}`);
      setSelectedClass(res.data.classroom);
      setMembers(res.data.members || []);
      if (initialTab === 'gradebook') {
        fetchGradebook(classroom.id);
      }
    } catch {
      message.error('Không thể tải chi tiết lớp học.');
    } finally {
      setDrawerLoading(false);
    }
  };

  const handleUpdateMember = async (memberId, status) => {
    if (!selectedClass) return;
    setUpdatingMemberId(memberId);
    try {
      await api.patch(`/teacher/classrooms/${selectedClass.id}/members/${memberId}`, { status });
      message.success('Cập nhật thành viên thành công!');
      const res = await api.get(`/teacher/classrooms/${selectedClass.id}`);
      setMembers(res.data.members || []);
      fetchClassrooms();
      if (gradebook) fetchGradebook(selectedClass.id);
    } catch {
      message.error('Thao tác thất bại.');
    } finally {
      setUpdatingMemberId(null);
    }
  };

  const handleToggleClassSetting = async (field, value) => {
    if (!selectedClass) return;
    setSavingSetting(true);
    try {
      await api.put(`/teacher/classrooms/${selectedClass.id}`, {
        name: selectedClass.name,
        academic_year: selectedClass.academic_year,
        [field]: value,
      });
      setSelectedClass((prev) => (prev ? { ...prev, [field]: value } : prev));
      message.success('Cập nhật thiết lập lớp thành công!');
      fetchClassrooms();
    } catch {
      message.error('Không thể lưu thiết lập.');
    } finally {
      setSavingSetting(false);
    }
  };

  const handleAddStudents = async () => {
    if (!selectedClass) return;
    if (!studentInput.trim()) {
      message.warning('Vui lòng nhập ít nhất một email hoặc MSSV!');
      return;
    }
    const identifiers = studentInput
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    setAddingStudents(true);
    try {
      const res = await api.post(`/teacher/classrooms/${selectedClass.id}/add-students`, {
        identifiers,
      });
      message.success(res.data.message);
      if (res.data.unverified_student_codes?.length > 0) {
        message.warning(
          `MSSV chưa được nhà trường xác thực (vui lòng thêm bằng email đã xác minh hoặc nhờ Admin xác thực MSSV): ${res.data.unverified_student_codes.join(', ')}`,
          6,
        );
      }
      if (res.data.not_found?.length > 0) {
        message.info(`Không tìm thấy hoặc chưa xác minh email: ${res.data.not_found.join(', ')}`, 5);
      }
      setIsAddStudentsOpen(false);
      setStudentInput('');
      const classRes = await api.get(`/teacher/classrooms/${selectedClass.id}`);
      setMembers(classRes.data.members || []);
      fetchClassrooms();
    } catch (err) {
      message.error(err.response?.data?.message || 'Có lỗi xảy ra.');
    } finally {
      setAddingStudents(false);
    }
  };

  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      message.success(`Đã sao chép mã lớp: ${code}`);
    } catch {
      message.info(`Mã lớp: ${code}`);
    }
  };

  const columns = [
    {
      title: 'Tên lớp học',
      dataIndex: 'name',
      key: 'name',
      render: (name, r) => (
        <div>
          <button
            type="button"
            onClick={() => handleOpenDrawer(r)}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              fontWeight: 700,
              color: 'var(--text-primary)',
              cursor: 'pointer',
              textAlign: 'left',
              fontFamily: 'inherit',
            }}
          >
            {name}
          </button>
          {r.academic_year && (
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Năm học: {r.academic_year}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Môn học',
      dataIndex: ['subject', 'name'],
      key: 'subject',
      render: (s, r) => (
        <div>
          <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{s || '—'}</span>
          {r.subject?.code && (
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{r.subject.code}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Mã lớp',
      dataIndex: 'class_code',
      key: 'class_code',
      width: 145,
      render: (code) => (
        <Space size={4}>
          <span className="classroom-code-pill">{code}</span>
          <Button
            size="small"
            type="text"
            icon={<CopyOutlined style={{ fontSize: 13, color: 'var(--text-muted)' }} />}
            onClick={() => copyCode(code)}
            aria-label={`Sao chép mã lớp ${code}`}
            title="Sao chép mã lớp"
          />
        </Space>
      ),
    },
    {
      title: 'Chế độ duyệt',
      dataIndex: 'require_approval',
      key: 'require_approval',
      width: 135,
      render: (req) => (
        <span className={`app-pill ${req ? 'app-pill--amber' : 'app-pill--green'}`}>
          {req ? 'Cần duyệt' : 'Tự động'}
        </span>
      ),
    },
    {
      title: 'Học sinh',
      key: 'students',
      width: 145,
      render: (_, r) => (
        <Space size={6} wrap>
          <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
            {r.total_students || 0} HS
          </span>
          {r.pending_students > 0 && (
            <span className="app-pill app-pill--amber">{r.pending_students} chờ</span>
          )}
        </Space>
      ),
    },
    {
      title: 'Kỳ thi',
      dataIndex: 'exams_count',
      key: 'exams_count',
      width: 105,
      render: (c) => (
        <span className="app-pill app-pill--slate">{c || 0} đề thi</span>
      ),
    },
    {
      title: 'Hành động',
      key: 'actions',
      width: 215,
      align: 'right',
      render: (_, r) => (
        <Space size={6}>
          <Button
            size="small"
            className="pill-btn pill-btn--blue"
            icon={<BarChartOutlined />}
            onClick={() => handleOpenDrawer(r, 'gradebook')}
          >
            Sổ điểm
          </Button>
          <Button
            size="small"
            className="pill-btn pill-btn--blue"
            icon={<TeamOutlined />}
            onClick={() => handleOpenDrawer(r, 'members')}
          >
            Mở lớp
          </Button>
        </Space>
      ),
    },
  ];

  const memberColumns = [
    {
      title: 'Họ và tên',
      dataIndex: ['student', 'full_name'],
      key: 'name',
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
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.student?.email}</div>
          </div>
        </div>
      ),
    },
    {
      title: 'MSSV',
      dataIndex: ['student', 'student_code'],
      key: 'code',
      width: 125,
      render: (code) => code || '—',
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 125,
      render: (status) => {
        const s = MEMBER_STATUS_META[status] || { label: status, cls: 'app-pill--slate' };
        return <span className={`app-pill ${s.cls}`}>{s.label}</span>;
      },
    },
    {
      title: 'Hành động',
      key: 'actions',
      width: 170,
      align: 'right',
      render: (_, r) => {
        const isBusy = updatingMemberId === r.id;
        return (
          <Space size={6}>
            {r.status === 'pending' && (
              <Button
                size="small"
                className="pill-btn pill-btn--green"
                loading={isBusy}
                onClick={() => handleUpdateMember(r.id, 'approved')}
              >
                Duyệt
              </Button>
            )}
            {r.status === 'approved' && (
              <Button
                size="small"
                className="pill-btn pill-btn--amber"
                loading={isBusy}
                onClick={() => handleUpdateMember(r.id, 'blocked')}
              >
                Chặn
              </Button>
            )}
            {r.status === 'blocked' && (
              <Button
                size="small"
                className="pill-btn pill-btn--blue"
                loading={isBusy}
                onClick={() => handleUpdateMember(r.id, 'approved')}
              >
                Mở chặn
              </Button>
            )}
            <Popconfirm
              title="Xóa học sinh này khỏi lớp?"
              onConfirm={() => handleUpdateMember(r.id, 'remove')}
              okText="Xóa"
              cancelText="Hủy"
            >
              <Button
                size="small"
                type="text"
                danger
                icon={<DeleteOutlined />}
                aria-label="Xóa thành viên"
                disabled={isBusy}
              />
            </Popconfirm>
          </Space>
        );
      },
    },
  ];

  const buildGradebookColumns = () => {
    if (!gradebook || !gradebook.exams) return [];

    const cols = [
      {
        title: 'MSSV',
        dataIndex: 'student_code',
        key: 'student_code',
        fixed: screens.lg ? 'left' : undefined,
        width: 110,
        render: (code) => code || '—',
      },
      {
        title: 'Họ và tên',
        dataIndex: 'full_name',
        key: 'full_name',
        fixed: screens.lg ? 'left' : undefined,
        width: 175,
        render: (name) => (
          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{name}</span>
        ),
      },
    ];

    gradebook.exams.forEach((exam) => {
      cols.push({
        title: (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{exam.title}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 400 }}>
              {exam.exam_code} · Thang {exam.total_score_scale}
            </div>
          </div>
        ),
        key: `exam_${exam.id}`,
        width: 150,
        align: 'center',
        render: (_, row) => {
          const item = row.scores[exam.id];
          if (!item || item.score === null) {
            return <span style={{ color: 'var(--text-muted)' }}>—</span>;
          }
          return (
            <div>
              <strong style={{ color: 'var(--brand-primary)', fontSize: 14 }}>
                {Number(item.score).toFixed(2)}
              </strong>
              {item.attempts > 1 && (
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>({item.attempts} lượt)</div>
              )}
            </div>
          );
        },
      });
    });

    cols.push(
      {
        title: 'Đã hoàn thành',
        key: 'completed',
        width: 120,
        align: 'center',
        render: (_, r) => `${r.completed_count}/${gradebook.exams.length}`,
      },
      {
        title: 'Điểm TB tích lũy',
        dataIndex: 'cumulative_average',
        key: 'cumulative_average',
        fixed: screens.lg ? 'right' : undefined,
        width: 148,
        align: 'center',
        render: (avg) =>
          avg !== null ? (
            <span
              className={`app-pill ${
                avg >= 8 ? 'app-pill--green' : avg >= 5 ? 'app-pill--blue' : 'app-pill--red'
              }`}
              style={{ fontSize: 13 }}
            >
              {Number(avg).toFixed(2)}
            </span>
          ) : (
            '—'
          ),
      }
    );

    return cols;
  };

  return (
    <div className="teacher-page teacher-classrooms">
      <PageHeader
        title="Lớp học & Sổ điểm"
        subtitle="Tạo và quản lý lớp học, theo dõi thành viên và kết quả học tập."
        extra={
          <Space wrap>
            <Button icon={<ReloadOutlined />} loading={loading} onClick={fetchClassrooms}>
              Làm mới
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsCreateOpen(true)}>
              Tạo lớp học
            </Button>
          </Space>
        }
      />

      {errorMsg && (
        <div role="alert" className="soft-banner soft-banner--red" style={{ marginBottom: 16 }}>
          <div className="soft-banner-content">
            <ExclamationCircleOutlined />
            <span>{errorMsg}</span>
          </div>
          <Button size="small" onClick={fetchClassrooms}>
            Thử lại
          </Button>
        </div>
      )}

      <div className="app-card kttn-filter-card kttn-exam-filter teacher-filterbar" style={{ marginBottom: 16 }}>
        <div><label htmlFor="teacher-class-search">Tìm lớp</label>
        <Input
          id="teacher-class-search"
          aria-label="Tìm kiếm lớp học, mã lớp, môn học"
          placeholder="Tìm kiếm lớp học, mã lớp, môn học..."
          prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          allowClear
        />
        </div>
        <div><label htmlFor="teacher-class-year">Học kỳ / năm</label>
        <Select id="teacher-class-year"
          placeholder="Tất cả học kỳ / năm học"
          value={yearFilter || undefined}
          onChange={(v) => setYearFilter(v || '')}
          style={{ minWidth: 180 }}
          allowClear
          options={[
            { label: 'Tất cả học kỳ / năm học', value: '' },
            ...academicYears.map((y) => ({ label: y, value: y })),
          ]}
        />
        </div>
      </div>

      <Card
        className="app-card"
        variant="borderless"
        title={`Các lớp học phụ trách · ${filteredClassrooms.length} lớp`}
        extra={
          <span className="app-pill app-pill--blue">{totalStudentsSum} học sinh</span>
        }
        styles={{ body: { padding: 0 } }}
      >
        <RecordTable
          className="app-table"
          headingKey="name"
          mobileRender={(record, cell) => <>
            <div className="record-heading"><h3><button className="record-title-button" onClick={() => handleOpenDrawer(record)}>{record.name}</button></h3>
              <Button type="primary" onClick={() => handleOpenDrawer(record, 'gradebook')}>Sổ điểm</Button></div>
            <p className="record-secondary">{record.subject?.name} · {record.academic_year}</p>
            <p>{record.total_students || 0} học sinh · {record.exams_count || 0} kỳ thi</p>
            {record.pending_students > 0 && <p className="app-pill app-pill--amber">{record.pending_students} yêu cầu chờ duyệt</p>}
            <div className="record-facts">{cell('class_code')}</div>
          </>}
          dataSource={filteredClassrooms}
          columns={columns}
          rowKey="id"
          rowClassName={(record) => record.id === selectedClass?.id ? 'teacher-selected-row' : ''}
          loading={loading}
          scroll={{ x: 'max-content' }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Chưa có lớp học nào phù hợp"
              />
            ),
          }}
          pagination={{
            pageSize: 10,
            showTotal: (total) => `Tổng cộng ${total} lớp · ${totalStudentsSum} học sinh`,
          }}
        />
      </Card>

      <Modal
        title="Tạo lớp học"
        open={isCreateOpen}
        onCancel={() => setIsCreateOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" requiredMark={false} onFinish={handleCreate}>
          <Form.Item
            name="subject_id"
            label="Môn học phụ trách"
            rules={[{ required: true, message: 'Vui lòng chọn môn học!' }]}
          >
            <Select
              placeholder="Chọn môn học"
              options={subjects.map((s) => ({ label: `${s.code} - ${s.name}`, value: s.id }))}
            />
          </Form.Item>

          <Form.Item
            name="name"
            label="Tên lớp học"
            rules={[{ required: true, message: 'Vui lòng nhập tên lớp!' }]}
          >
            <Input placeholder="Ví dụ: Lớp Mạng máy tính - N01" />
          </Form.Item>

          <Form.Item name="academic_year" label="Năm học / Học kỳ" initialValue="2026-2027">
            <Input placeholder="2026-2027" />
          </Form.Item>

          <Form.Item
            name="require_approval"
            label="Yêu cầu giáo viên phê duyệt khi học sinh nhập mã lớp"
            valuePropName="checked"
            initialValue={false}
          >
            <Switch checkedChildren="Cần duyệt" unCheckedChildren="Tự động" />
          </Form.Item>

          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 0 }}>
            * Hệ thống sẽ tự động cấp một <strong>Mã lớp 6 ký tự</strong> ngẫu nhiên để học sinh tự
            tham gia vào lớp.
          </p>

          <div style={{ textAlign: 'right', marginTop: 20 }}>
            <Space>
              <Button onClick={() => setIsCreateOpen(false)}>Hủy</Button>
              <Button type="primary" htmlType="submit" loading={creating}>
                Tạo lớp
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>

      <Drawer
        rootClassName="classroom-detail-panel"
        title={
          selectedClass ? (
            <div>
              <div style={{ fontWeight: 700, fontSize: 17, color: 'var(--text-primary)' }}>
                {selectedClass.name}
              </div>
              <div
                style={{
                  fontSize: 12.5,
                  fontWeight: 500,
                  color: 'var(--text-muted)',
                  marginTop: 4,
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '4px 12px',
                }}
              >
                <span>Môn: {selectedClass.subject?.name || '—'}</span>
                <span>Năm học: {selectedClass.academic_year || '—'}</span>
                <span>Mã lớp: {selectedClass.class_code}</span>
              </div>
            </div>
          ) : (
            'Chi tiết lớp học'
          )
        }
        size="min(1360px, 100vw)"
        open={Boolean(selectedClass)}
        onClose={() => {
          setSelectedClass(null);
          setGradebook(null);
        }}
        extra={
          <Space wrap>
            {drawerTab === 'members' && (
              <Button
                type="primary"
                icon={<UserAddOutlined />}
                onClick={() => setIsAddStudentsOpen(true)}
              >
                Thêm học sinh
              </Button>
            )}
            {drawerTab === 'gradebook' && (
              <Button icon={<DownloadOutlined />} type="primary" onClick={handleExportGradebook}>
                Xuất Excel Sổ điểm
              </Button>
            )}
          </Space>
        }
      >
        {selectedClass && (
          <div>
            <div className="soft-banner soft-banner--blue" style={{ marginBottom: 16 }}>
              <div className="soft-banner-content" style={{ flexWrap: 'wrap' }}>
                <BookOutlined />
                <span>
                  Môn: <strong>{selectedClass.subject?.name || '—'}</strong>
                </span>
                <span>·</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  Mã lớp:
                  <span className="classroom-code-pill">{selectedClass.class_code}</span>
                  <Button
                    size="small"
                    type="link"
                    style={{ padding: 0 }}
                    onClick={() => copyCode(selectedClass.class_code)}
                  >
                    Sao chép
                  </Button>
                </span>
                <span>·</span>
                <span>
                  Duyệt vào lớp:{' '}
                  <strong>
                    {selectedClass.require_approval ? 'Cần GV duyệt' : 'Tự động vào lớp'}
                  </strong>
                </span>
              </div>
            </div>

            <Tabs
              className="app-tabs"
              activeKey={drawerTab}
              onChange={(key) => {
                setDrawerTab(key);
                if (key === 'gradebook' && !gradebook) {
                  fetchGradebook(selectedClass.id);
                }
              }}
              items={[
                {
                  key: 'members',
                  label: `Danh sách học sinh (${members.length})`,
                  children: (
                    <div>
                      <div className="app-toolbar" style={{ marginBottom: 12 }}>
                        <Input
                          aria-label="Tìm kiếm học sinh theo tên, email hoặc MSSV"
          placeholder="Tìm kiếm học sinh theo tên, email hoặc MSSV..."
                          prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
                          value={memberSearch}
                          onChange={(e) => setMemberSearch(e.target.value)}
                          style={{ width: 300 }}
                          allowClear
                        />
                      </div>

                      <Table
                        className="app-table"
                        dataSource={filteredMembers}
                        columns={memberColumns}
                        rowKey="id"
                        loading={drawerLoading}
                        pagination={{ pageSize: 10 }}
                        scroll={{ x: 'max-content' }}
                        size="small"
                        locale={{
                          emptyText: (
                            <Empty
                              image={Empty.PRESENTED_IMAGE_SIMPLE}
                              description="Lớp học chưa có thành viên nào"
                            />
                          ),
                        }}
                      />
                    </div>
                  ),
                },
                {
                  key: 'gradebook',
                  label: 'Sổ điểm tổng hợp',
                  children: (
                    <div>
                      {gradebook && (
                        <div className="classroom-gradebook-summary">
                          <StatCard
                            icon={<TeamOutlined />}
                            tone="blue"
                            value={`${gradebook.summary?.student_count || 0} HS`}
                            label="Sĩ số lớp"
                          />
                          <StatCard
                            icon={<FileTextOutlined />}
                            tone="green"
                            value={`${gradebook.summary?.exam_count || 0} bài`}
                            label="Số bài thi đã giao"
                          />
                          <StatCard
                            icon={<BarChartOutlined />}
                            tone="purple"
                            value={
                              gradebook.summary?.class_average != null
                                ? Number(gradebook.summary.class_average).toFixed(2)
                                : '—'
                            }
                            label="Điểm trung bình cả lớp"
                          />
                        </div>
                      )}

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 12,
                          gap: 12,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                          * Điểm số được tính theo cơ chế riêng từng bài thi (Cao nhất / Lần cuối /
                          Trung bình) và quy về thang 10.
                        </span>
                        <Button
                          size="small"
                          icon={<ReloadOutlined />}
                          onClick={() => fetchGradebook(selectedClass.id)}
                          loading={gradebookLoading}
                        >
                          Làm mới bảng điểm
                        </Button>
                      </div>

                      <RecordTable error={gradebookError} onRetry={() => fetchGradebook(selectedClass.id)} headingKey="full_name" collapsible
                        className="app-table"
                        dataSource={gradebook?.rows || []}
                        columns={buildGradebookColumns()}
                        rowKey="student_id"
                        loading={gradebookLoading}
                        pagination={{ pageSize: 12 }}
                        scroll={{ x: 'max-content' }}
                        size="small"
                        bordered
                        locale={{
                          emptyText: (
                            <Empty
                              image={Empty.PRESENTED_IMAGE_SIMPLE}
                              description="Chưa có dữ liệu điểm thi trong lớp này"
                            />
                          ),
                        }}
                      />
                    </div>
                  ),
                },
                {
                  key: 'settings',
                  label: 'Cài đặt lớp',
                  children: (
                    <div style={{ maxWidth: 560, padding: '8px 0' }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 16,
                          padding: '16px 0',
                          borderBottom: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                            Yêu cầu giáo viên phê duyệt khi vào lớp
                          </div>
                          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                            Học sinh nhập mã lớp sẽ ở trạng thái chờ duyệt, không vào thẳng được đề
                            thi ngay.
                          </div>
                        </div>
                        <Switch
                          loading={savingSetting}
                          checked={selectedClass.require_approval}
                          onChange={(val) => handleToggleClassSetting('require_approval', val)}
                        />
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 16,
                          padding: '16px 0',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                            Trạng thái mở lớp học
                          </div>
                          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                            Đóng lớp sẽ ngăn học sinh mới tham gia hoặc làm các bài thi thuộc lớp
                            này.
                          </div>
                        </div>
                        <Switch
                          loading={savingSetting}
                          checked={selectedClass.is_active}
                          onChange={(val) => handleToggleClassSetting('is_active', val)}
                        />
                      </div>
                    </div>
                  ),
                },
              ]}
            />
          </div>
        )}
      </Drawer>

      <Modal
        title="Thêm học sinh vào lớp học"
        open={isAddStudentsOpen}
        onCancel={() => setIsAddStudentsOpen(false)}
        onOk={handleAddStudents}
        confirmLoading={addingStudents}
        okText="Thêm vào lớp"
        cancelText="Đóng"
      >
        <p style={{ color: 'var(--text-secondary)', marginBottom: 10 }}>
          Nhập danh sách Email hoặc Mã sinh viên (phân tách bằng dấu xuống dòng hoặc dấu phẩy):
        </p>
        <Input.TextArea
          rows={6}
          placeholder={'student1@demo.vn\nstudent2@demo.vn\nSV2026003'}
          value={studentInput}
          onChange={(e) => setStudentInput(e.target.value)}
        />
      </Modal>
    </div>
  );
}
