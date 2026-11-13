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
  Row,
  Col,
} from 'antd';
import {
  PlusOutlined,
  CopyOutlined,
  UserAddOutlined,
  DeleteOutlined,
  DownloadOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import PageHeader from '../../components/PageHeader';

const MEMBER_STATUS_META = {
  approved: { label: 'Đã duyệt', cls: 'app-pill--green' },
  pending: { label: 'Chờ duyệt', cls: 'app-pill--amber' },
  blocked: { label: 'Đã chặn', cls: 'app-pill--red' },
};

export default function ClassroomsPage() {
  const [classrooms, setClassrooms] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState('');

  // Create classroom modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [form] = Form.useForm();

  // Classroom detail drawer
  const [selectedClass, setSelectedClass] = useState(null);
  const [members, setMembers] = useState([]);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerTab, setDrawerTab] = useState('members');

  // Gradebook state
  const [gradebook, setGradebook] = useState(null);
  const [gradebookLoading, setGradebookLoading] = useState(false);

  // Add students modal
  const [isAddStudentsOpen, setIsAddStudentsOpen] = useState(false);
  const [studentInput, setStudentInput] = useState('');
  const [addingStudents, setAddingStudents] = useState(false);

  const fetchClassrooms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/teacher/classrooms', { params: { all: true } });
      setClassrooms(res.data);
    } catch {
      message.error('Không thể tải danh sách lớp học.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchSubjects = useCallback(async () => {
    try {
      const res = await api.get('/subjects', { params: { all: true } });
      setSubjects(res.data);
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

  const totalStudentsSum = useMemo(
    () => filteredClassrooms.reduce((acc, c) => acc + (c.total_students || 0), 0),
    [filteredClassrooms]
  );

  const fetchGradebook = async (classroomId) => {
    setGradebookLoading(true);
    try {
      const res = await api.get(`/teacher/classrooms/${classroomId}/gradebook`);
      setGradebook(res.data);
    } catch {
      message.error('Không thể tải dữ liệu sổ điểm của lớp.');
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
    try {
      await api.post('/teacher/classrooms', values);
      message.success('Tạo lớp học thành công!');
      setIsCreateOpen(false);
      form.resetFields();
      fetchClassrooms();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể tạo lớp học.');
    }
  };

  const handleOpenDrawer = async (classroom, initialTab = 'members') => {
    setSelectedClass(classroom);
    setDrawerTab(initialTab);
    setDrawerLoading(true);
    try {
      const res = await api.get(`/teacher/classrooms/${classroom.id}`);
      setSelectedClass(res.data.classroom);
      setMembers(res.data.members);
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
    try {
      await api.patch(`/teacher/classrooms/${selectedClass.id}/members/${memberId}`, { status });
      message.success('Cập nhật thành viên thành công!');
      const res = await api.get(`/teacher/classrooms/${selectedClass.id}`);
      setMembers(res.data.members);
      fetchClassrooms();
      if (gradebook) fetchGradebook(selectedClass.id);
    } catch {
      message.error('Thao tác thất bại.');
    }
  };

  const handleToggleClassSetting = async (field, value) => {
    try {
      await api.put(`/teacher/classrooms/${selectedClass.id}`, {
        name: selectedClass.name,
        academic_year: selectedClass.academic_year,
        [field]: value,
      });
      setSelectedClass({ ...selectedClass, [field]: value });
      message.success('Cập nhật thiết lập lớp thành công!');
      fetchClassrooms();
    } catch {
      message.error('Không thể lưu thiết lập.');
    }
  };

  const handleAddStudents = async () => {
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
      setIsAddStudentsOpen(false);
      setStudentInput('');
      const classRes = await api.get(`/teacher/classrooms/${selectedClass.id}`);
      setMembers(classRes.data.members);
      fetchClassrooms();
    } catch (err) {
      message.error(err.response?.data?.message || 'Có lỗi xảy ra.');
    } finally {
      setAddingStudents(false);
    }
  };

  const copyCode = (code) => {
    navigator.clipboard.writeText(code);
    message.success(`Đã sao chép mã lớp: ${code}`);
  };

  const columns = [
    {
      title: 'Tên lớp học',
      dataIndex: 'name',
      key: 'name',
      render: (name, r) => (
        <button
          type="button"
          onClick={() => handleOpenDrawer(r)}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            fontWeight: 600,
            color: '#0f172a',
            cursor: 'pointer',
            textAlign: 'left',
            fontFamily: 'inherit',
          }}
        >
          {name}
        </button>
      ),
    },
    {
      title: 'Môn học',
      dataIndex: ['subject', 'name'],
      key: 'subject',
      render: (s) => <span style={{ color: '#475569' }}>{s}</span>,
    },
    {
      title: 'Mã lớp',
      dataIndex: 'class_code',
      key: 'class_code',
      render: (code) => (
        <Space size={4}>
          <span style={{ fontWeight: 600, color: '#0f172a' }}>{code}</span>
          <Button
            size="small"
            type="text"
            icon={<CopyOutlined style={{ fontSize: 12, color: '#64748b' }} />}
            onClick={() => copyCode(code)}
            title="Sao chép mã lớp"
          />
        </Space>
      ),
    },
    {
      title: 'Chế độ duyệt',
      dataIndex: 'require_approval',
      key: 'require_approval',
      render: (req) => (
        <span style={{ color: '#475569' }}>{req ? 'Cần GV duyệt' : 'Vào thẳng'}</span>
      ),
    },
    {
      title: 'Học sinh',
      key: 'students',
      render: (_, r) => (
        <span style={{ color: '#334155', fontWeight: 500 }}>
          {r.total_students || 0} {r.pending_students > 0 ? `HS · ${r.pending_students} chờ` : 'học sinh'}
        </span>
      ),
    },
    {
      title: 'Kỳ thi',
      dataIndex: 'exams_count',
      key: 'exams_count',
      render: (c) => <span style={{ color: '#475569' }}>{c || 0} đề thi</span>,
    },
    {
      title: 'Hành động',
      key: 'actions',
      align: 'right',
      render: (_, r) => (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Button
            type="link"
            size="small"
            style={{ padding: 0, fontWeight: 600 }}
            onClick={() => handleOpenDrawer(r, 'gradebook')}
          >
            Sổ điểm
          </Button>
          <span style={{ color: '#cbd5e1' }}>/</span>
          <Button
            type="link"
            size="small"
            style={{ padding: 0, fontWeight: 600 }}
            onClick={() => handleOpenDrawer(r, 'members')}
          >
            Thành viên
          </Button>
        </div>
      ),
    },
  ];

  const memberColumns = [
    {
      title: 'Họ và tên',
      dataIndex: ['student', 'full_name'],
      key: 'name',
      render: (name, r) => (
        <div>
          <div style={{ fontWeight: 600, color: '#0f172a' }}>{name}</div>
          <div style={{ fontSize: 12, color: '#64748b' }}>{r.student?.email}</div>
        </div>
      ),
    },
    {
      title: 'MSSV',
      dataIndex: ['student', 'student_code'],
      key: 'code',
      render: (code) => code || '—',
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const s = MEMBER_STATUS_META[status] || { label: status, cls: 'app-pill--slate' };
        return <span className={`app-pill ${s.cls}`}>{s.label}</span>;
      },
    },
    {
      title: 'Hành động',
      key: 'actions',
      align: 'right',
      render: (_, r) => (
        <Space size={8}>
          {r.status === 'pending' && (
            <Button
              size="small"
              type="primary"
              onClick={() => handleUpdateMember(r.id, 'approved')}
            >
              Duyệt
            </Button>
          )}
          {r.status === 'approved' && (
            <Button
              size="small"
              danger
              onClick={() => handleUpdateMember(r.id, 'blocked')}
            >
              Chặn
            </Button>
          )}
          {r.status === 'blocked' && (
            <Button size="small" onClick={() => handleUpdateMember(r.id, 'approved')}>
              Mở chặn
            </Button>
          )}
          <Popconfirm
            title="Xóa học sinh này khỏi lớp?"
            onConfirm={() => handleUpdateMember(r.id, 'remove')}
          >
            <Button size="small" type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const buildGradebookColumns = () => {
    if (!gradebook || !gradebook.exams) return [];

    const cols = [
      {
        title: 'MSSV',
        dataIndex: 'student_code',
        key: 'student_code',
        fixed: 'left',
        width: 110,
        render: (code) => code || '—',
      },
      {
        title: 'Họ và tên',
        dataIndex: 'full_name',
        key: 'full_name',
        fixed: 'left',
        width: 170,
        render: (name) => <span style={{ fontWeight: 600, color: '#0f172a' }}>{name}</span>,
      },
    ];

    gradebook.exams.forEach((exam) => {
      cols.push({
        title: (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontWeight: 600, color: '#0f172a' }}>{exam.title}</div>
            <div style={{ fontSize: 11, color: '#64748b', fontWeight: 400 }}>
              {exam.exam_code} • Thang {exam.total_score_scale}
            </div>
          </div>
        ),
        key: `exam_${exam.id}`,
        width: 145,
        align: 'center',
        render: (_, row) => {
          const item = row.scores[exam.id];
          if (!item || item.score === null) {
            return <span style={{ color: '#94a3b8' }}>—</span>;
          }
          return (
            <div>
              <strong style={{ color: '#2563eb', fontSize: 14 }}>
                {Number(item.score).toFixed(2)}
              </strong>
              {item.attempts > 1 && (
                <div style={{ fontSize: 11, color: '#64748b' }}>({item.attempts} lượt)</div>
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
        fixed: 'right',
        width: 145,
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
    <div>
      <PageHeader
        title="Quản lý Lớp học & Sổ điểm"
        subtitle="Quản lý thành viên, theo dõi kết quả và tiến độ của từng lớp."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsCreateOpen(true)}>
            Tạo lớp học mới
          </Button>
        }
      />

      <div className="app-toolbar" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        <Input
          placeholder="Tìm kiếm lớp học..."
          prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 260 }}
          allowClear
        />
        <Select
          placeholder="Tất cả học kỳ"
          value={yearFilter || undefined}
          onChange={(v) => setYearFilter(v || '')}
          style={{ width: 210 }}
          allowClear
          options={[
            { label: 'Tất cả học kỳ / năm học', value: '' },
            ...academicYears.map((y) => ({ label: y, value: y })),
          ]}
        />
      </div>

      <Card
        className="app-card"
        variant="borderless"
        title={`Các lớp học phụ trách · ${filteredClassrooms.length} lớp`}
        styles={{ body: { padding: 0 } }}
      >
        <Table
          className="app-table"
          dataSource={filteredClassrooms}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 10,
            showTotal: (total) => `Tổng cộng ${total} lớp · ${totalStudentsSum} học sinh`,
            style: { padding: '12px 20px', margin: 0 },
          }}
        />
      </Card>

      {/* Modal Create Classroom */}
      <Modal
        title="Tạo lớp học mới"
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
            <Switch checkedChildren="Bật (cần duyệt)" unCheckedChildren="Tắt (vào thẳng)" />
          </Form.Item>

          <p style={{ fontSize: 12, color: '#64748b', marginBottom: 0 }}>
            * Hệ thống sẽ tự động cấp một <strong>Mã lớp 6 ký tự</strong> ngẫu nhiên để học sinh tự tham gia vào lớp.
          </p>

          <div style={{ textAlign: 'right', marginTop: 20 }}>
            <Space>
              <Button onClick={() => setIsCreateOpen(false)}>Hủy</Button>
              <Button type="primary" htmlType="submit">
                Tạo lớp
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>

      {/* Drawer Classroom Detail & Member Management / Gradebook */}
      <Drawer
        title={
          selectedClass
            ? `Lớp: ${selectedClass.name} (${selectedClass.class_code})`
            : 'Chi tiết lớp'
        }
        size="min(960px, 100vw)"
        open={Boolean(selectedClass)}
        onClose={() => {
          setSelectedClass(null);
          setGradebook(null);
        }}
        extra={
          <Space>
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
            <div
              style={{
                padding: '12px 16px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 10,
                marginBottom: 18,
                display: 'flex',
                flexWrap: 'wrap',
                gap: 16,
                alignItems: 'center',
                fontSize: 13,
                color: '#334155',
              }}
            >
              <span>
                Môn: <strong style={{ color: '#0f172a' }}>{selectedClass.subject?.name}</strong>
              </span>
              <span style={{ color: '#cbd5e1' }}>|</span>
              <span>
                Năm học:{' '}
                <strong style={{ color: '#0f172a' }}>
                  {selectedClass.academic_year || '—'}
                </strong>
              </span>
              <span style={{ color: '#cbd5e1' }}>|</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                Mã lớp:
                <span className="app-pill app-pill--blue" style={{ fontSize: 13 }}>
                  {selectedClass.class_code}
                </span>
                <Button
                  size="small"
                  type="link"
                  style={{ padding: 0 }}
                  onClick={() => copyCode(selectedClass.class_code)}
                >
                  Sao chép
                </Button>
              </span>
              <span style={{ color: '#cbd5e1' }}>|</span>
              <span>
                Duyệt vào lớp:{' '}
                <strong>
                  {selectedClass.require_approval ? 'Bật (Cần duyệt)' : 'Tắt (Vào thẳng)'}
                </strong>
              </span>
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
                    <Table
                      className="app-table"
                      dataSource={members}
                      columns={memberColumns}
                      rowKey="id"
                      loading={drawerLoading}
                      pagination={{ pageSize: 10 }}
                      size="small"
                    />
                  ),
                },
                {
                  key: 'gradebook',
                  label: 'Sổ điểm tổng hợp (Gradebook)',
                  children: (
                    <div>
                      {gradebook && (
                        <Row gutter={[14, 14]} style={{ marginBottom: 16 }}>
                          <Col xs={24} sm={8}>
                            <div className="kpi-card">
                              <div className="kpi-label">Sĩ số lớp</div>
                              <div className="kpi-value" style={{ color: '#0f172a', fontSize: 22 }}>
                                {gradebook.summary?.student_count || 0} học sinh
                              </div>
                            </div>
                          </Col>
                          <Col xs={24} sm={8}>
                            <div className="kpi-card">
                              <div className="kpi-label">Số bài thi đã giao</div>
                              <div className="kpi-value" style={{ color: '#0f172a', fontSize: 22 }}>
                                {gradebook.summary?.exam_count || 0} bài
                              </div>
                            </div>
                          </Col>
                          <Col xs={24} sm={8}>
                            <div className="kpi-card">
                              <div className="kpi-label">Điểm trung bình cả lớp</div>
                              <div className="kpi-value" style={{ color: '#2563eb', fontSize: 22 }}>
                                {gradebook.summary?.class_average !== null
                                  ? Number(gradebook.summary.class_average).toFixed(2)
                                  : '—'}
                              </div>
                            </div>
                          </Col>
                        </Row>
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
                        <span style={{ fontSize: 12, color: '#64748b' }}>
                          * Điểm số được tính theo cơ chế riêng từng bài thi (Cao nhất / Lần cuối / Trung bình) và quy về thang 10.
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

                      <Table
                        className="app-table"
                        dataSource={gradebook?.rows || []}
                        columns={buildGradebookColumns()}
                        rowKey="student_id"
                        loading={gradebookLoading}
                        pagination={{ pageSize: 12 }}
                        scroll={{ x: 'max-content' }}
                        size="small"
                        bordered
                      />
                    </div>
                  ),
                },
                {
                  key: 'settings',
                  label: 'Cài đặt lớp',
                  children: (
                    <div style={{ maxWidth: 540, padding: '8px 0' }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '16px 0',
                          borderBottom: '1px solid #f1f5f9',
                        }}
                      >
                        <div style={{ paddingRight: 16 }}>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>
                            Yêu cầu giáo viên phê duyệt khi vào lớp
                          </div>
                          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                            Học sinh nhập mã lớp sẽ ở trạng thái chờ duyệt, không vào thẳng được đề thi ngay.
                          </div>
                        </div>
                        <Switch
                          checked={selectedClass.require_approval}
                          onChange={(val) => handleToggleClassSetting('require_approval', val)}
                        />
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '16px 0',
                        }}
                      >
                        <div style={{ paddingRight: 16 }}>
                          <div style={{ fontWeight: 600, color: '#0f172a' }}>Trạng thái lớp học</div>
                          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                            Đóng lớp sẽ ngăn học sinh mới tham gia hoặc làm các bài thi thuộc lớp này.
                          </div>
                        </div>
                        <Switch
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

      {/* Modal Add Students by MSSV/Email */}
      <Modal
        title="Thêm học sinh vào lớp học"
        open={isAddStudentsOpen}
        onCancel={() => setIsAddStudentsOpen(false)}
        onOk={handleAddStudents}
        confirmLoading={addingStudents}
        okText="Thêm vào lớp"
        cancelText="Đóng"
      >
        <p style={{ color: '#475569', marginBottom: 10 }}>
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
