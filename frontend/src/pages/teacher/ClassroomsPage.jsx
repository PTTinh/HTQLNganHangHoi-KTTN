import React, { useEffect, useState } from 'react';
import {
  Table,
  Button,
  Card,
  Space,
  Tag,
  Modal,
  Form,
  Input,
  Select,
  Drawer,
  message,
  Typography,
  Popconfirm,
  Badge,
} from 'antd';
import {
  TeamOutlined,
  PlusOutlined,
  CopyOutlined,
  UserAddOutlined,
  CheckOutlined,
  StopOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import api from '../../api/client';

const { Title, Text, Paragraph } = Typography;

export default function ClassroomsPage() {
  const [classrooms, setClassrooms] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(false);

  // Create classroom modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [form] = Form.useForm();

  // Classroom detail drawer
  const [selectedClass, setSelectedClass] = useState(null);
  const [members, setMembers] = useState([]);
  const [drawerLoading, setDrawerLoading] = useState(false);

  // Add students modal
  const [isAddStudentsOpen, setIsAddStudentsOpen] = useState(false);
  const [studentInput, setStudentInput] = useState('');
  const [addingStudents, setAddingStudents] = useState(false);

  useEffect(() => {
    fetchClassrooms();
    fetchSubjects();
  }, []);

  const fetchClassrooms = async () => {
    setLoading(true);
    try {
      const res = await api.get('/teacher/classrooms', { params: { all: true } });
      setClassrooms(res.data);
    } catch (err) {
      message.error('Không thể tải danh sách lớp học.');
    } finally {
      setLoading(false);
    }
  };

  const fetchSubjects = async () => {
    try {
      const res = await api.get('/admin/subjects', { params: { all: true } });
      setSubjects(res.data);
    } catch (err) {
      console.error(err);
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

  const handleOpenDrawer = async (classroom) => {
    setSelectedClass(classroom);
    setDrawerLoading(true);
    try {
      const res = await api.get(`/teacher/classrooms/${classroom.id}`);
      setSelectedClass(res.data.classroom);
      setMembers(res.data.members);
    } catch (err) {
      message.error('Không thể tải chi tiết lớp học.');
    } finally {
      setDrawerLoading(false);
    }
  };

  const handleUpdateMember = async (memberId, status) => {
    try {
      await api.patch(`/teacher/classrooms/${selectedClass.id}/members/${memberId}`, { status });
      message.success('Cập nhật thành viên thành công!');
      // Refresh members
      const res = await api.get(`/teacher/classrooms/${selectedClass.id}`);
      setMembers(res.data.members);
      fetchClassrooms();
    } catch (err) {
      message.error('Thao tác thất bại.');
    }
  };

  const handleAddStudents = async () => {
    if (!studentInput.trim()) {
      message.warning('Vui lòng nhập ít nhất một email hoặc MSSV!');
      return;
    }
    const identifiers = studentInput.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);

    setAddingStudents(true);
    try {
      const res = await api.post(`/teacher/classrooms/${selectedClass.id}/add-students`, { identifiers });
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
        <a onClick={() => handleOpenDrawer(r)} style={{ fontWeight: 600 }}>
          {name}
        </a>
      ),
    },
    {
      title: 'Môn học',
      dataIndex: ['subject', 'name'],
      key: 'subject',
    },
    {
      title: 'Mã lớp (Class Code)',
      dataIndex: 'class_code',
      key: 'class_code',
      render: (code) => (
        <Space>
          <Tag color="cyan" style={{ fontSize: 14, padding: '2px 8px', fontWeight: 'bold' }}>
            {code}
          </Tag>
          <Button size="small" type="text" icon={<CopyOutlined />} onClick={() => copyCode(code)} />
        </Space>
      ),
    },
    {
      title: 'Học sinh',
      key: 'students',
      render: (_, r) => (
        <Space>
          <span>{r.total_students || 0} học sinh</span>
          {r.pending_students > 0 && (
            <Badge count={`${r.pending_students} chờ duyệt`} style={{ backgroundColor: '#faad14' }} />
          )}
        </Space>
      ),
    },
    {
      title: 'Kỳ thi đã giao',
      dataIndex: 'exams_count',
      key: 'exams_count',
      render: (c) => `${c || 0} đề thi`,
    },
    {
      title: 'Hành động',
      key: 'actions',
      render: (_, r) => (
        <Button size="small" type="primary" ghost onClick={() => handleOpenDrawer(r)}>
          Quản lý thành viên
        </Button>
      ),
    },
  ];

  const memberColumns = [
    {
      title: 'Họ và tên',
      dataIndex: ['student', 'full_name'],
      key: 'name',
      render: (name, r) => (
        <Space direction="vertical" size={0}>
          <span style={{ fontWeight: 500 }}>{name}</span>
          <span style={{ fontSize: 12, color: '#8c8c8c' }}>{r.student?.email}</span>
        </Space>
      ),
    },
    {
      title: 'MSSV',
      dataIndex: ['student', 'student_code'],
      key: 'code',
      render: (code) => code || '---',
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const map = {
          approved: { label: 'Đã duyệt', color: 'success' },
          pending: { label: 'Chờ duyệt', color: 'warning' },
          blocked: { label: 'Đã chặn', color: 'error' },
        };
        const s = map[status] || { label: status, color: 'default' };
        return <Tag color={s.color}>{s.label}</Tag>;
      },
    },
    {
      title: 'Hành động',
      key: 'actions',
      render: (_, r) => (
        <Space>
          {r.status === 'pending' && (
            <Button
              size="small"
              type="primary"
              icon={<CheckOutlined />}
              onClick={() => handleUpdateMember(r.id, 'approved')}
            >
              Duyệt
            </Button>
          )}
          {r.status === 'approved' && (
            <Button
              size="small"
              danger
              icon={<StopOutlined />}
              onClick={() => handleUpdateMember(r.id, 'blocked')}
            >
              Chặn
            </Button>
          )}
          {r.status === 'blocked' && (
            <Button
              size="small"
              onClick={() => handleUpdateMember(r.id, 'approved')}
            >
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

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>Quản lý Lớp học</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsCreateOpen(true)}>
          Tạo lớp học mới
        </Button>
      </div>

      <Table
        dataSource={classrooms}
        columns={columns}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10 }}
      />

      {/* Modal Create Classroom */}
      <Modal
        title="Tạo lớp học mới"
        open={isCreateOpen}
        onCancel={() => setIsCreateOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleCreate}>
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

          <Paragraph type="secondary" style={{ fontSize: 13 }}>
            * Hệ thống sẽ tự động cấp một <b>Mã lớp 6 ký tự</b> ngẫu nhiên (kiểu Azota) để học sinh tự tham gia vào lớp.
          </Paragraph>

          <div style={{ textAlign: 'right', marginTop: 16 }}>
            <Space>
              <Button onClick={() => setIsCreateOpen(false)}>Hủy</Button>
              <Button type="primary" htmlType="submit">
                Tạo lớp
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>

      {/* Drawer Classroom Detail & Member Management */}
      <Drawer
        title={selectedClass ? `Chi tiết: ${selectedClass.name}` : 'Chi tiết lớp'}
        width={720}
        open={Boolean(selectedClass)}
        onClose={() => setSelectedClass(null)}
        extra={
          <Button type="primary" icon={<UserAddOutlined />} onClick={() => setIsAddStudentsOpen(true)}>
            Thêm học sinh
          </Button>
        }
      >
        {selectedClass && (
          <div>
            <Card size="small" style={{ marginBottom: 16, background: '#f5f5f5' }}>
              <Space split={<Text type="secondary">|</Text>} wrap>
                <span>Môn học: <b>{selectedClass.subject?.name}</b></span>
                <span>Năm học: <b>{selectedClass.academic_year || '---'}</b></span>
                <span>
                  Mã lớp:{' '}
                  <Tag color="cyan" style={{ fontSize: 15, fontWeight: 'bold' }}>
                    {selectedClass.class_code}
                  </Tag>
                  <Button size="small" type="link" onClick={() => copyCode(selectedClass.class_code)}>
                    Sao chép
                  </Button>
                </span>
              </Space>
            </Card>

            <Title level={5}>Danh sách học sinh trong lớp ({members.length})</Title>
            <Table
              dataSource={members}
              columns={memberColumns}
              rowKey="id"
              loading={drawerLoading}
              pagination={{ pageSize: 8 }}
              size="small"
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
        <p>Nhập danh sách Email hoặc Mã sinh viên (phân tách bằng dấu xuống dòng hoặc dấu phẩy):</p>
        <Input.TextArea
          rows={6}
          placeholder="student1@demo.vn&#10;student2@demo.vn&#10;SV2026003"
          value={studentInput}
          onChange={(e) => setStudentInput(e.target.value)}
        />
      </Modal>
    </div>
  );
}

