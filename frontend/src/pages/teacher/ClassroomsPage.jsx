import React, { useCallback, useEffect, useState } from 'react';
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
  Tabs,
  Switch,
  Statistic,
  Row,
  Col,
} from 'antd';
import {
  TeamOutlined,
  PlusOutlined,
  CopyOutlined,
  UserAddOutlined,
  CheckOutlined,
  StopOutlined,
  DeleteOutlined,
  DownloadOutlined,
  TableOutlined,
  SettingOutlined,
  ReloadOutlined,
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
      title: 'Chế độ duyệt',
      dataIndex: 'require_approval',
      key: 'require_approval',
      render: (req) => (
        <Tag color={req ? 'orange' : 'default'}>
          {req ? 'Cần GV duyệt' : 'Vào thẳng'}
        </Tag>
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
      align: 'right',
      render: (_, r) => (
        <Space>
          <Button size="small" icon={<TableOutlined />} onClick={() => handleOpenDrawer(r, 'gradebook')}>
            Sổ điểm
          </Button>
          <Button size="small" type="primary" ghost onClick={() => handleOpenDrawer(r, 'members')}>
            Thành viên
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
      align: 'right',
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

  // Dynamic Gradebook Matrix Columns
  const buildGradebookColumns = () => {
    if (!gradebook || !gradebook.exams) return [];

    const cols = [
      {
        title: 'MSSV',
        dataIndex: 'student_code',
        key: 'student_code',
        fixed: 'left',
        width: 110,
        render: (code) => code || '---',
      },
      {
        title: 'Họ và tên',
        dataIndex: 'full_name',
        key: 'full_name',
        fixed: 'left',
        width: 170,
        render: (name) => <span style={{ fontWeight: 600 }}>{name}</span>,
      },
    ];

    // Exam score columns
    gradebook.exams.forEach((exam) => {
      cols.push({
        title: (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontWeight: 600 }}>{exam.title}</div>
            <Text type="secondary" style={{ fontSize: 11 }}>
              {exam.exam_code} • Thang {exam.total_score_scale}
            </Text>
          </div>
        ),
        key: `exam_${exam.id}`,
        width: 140,
        align: 'center',
        render: (_, row) => {
          const item = row.scores[exam.id];
          if (!item || item.score === null) {
            return <span style={{ color: '#bfbfbf' }}>---</span>;
          }
          return (
            <div>
              <b style={{ color: '#1677ff', fontSize: 14 }}>{Number(item.score).toFixed(2)}</b>
              {item.attempts > 1 && (
                <div style={{ fontSize: 11, color: '#8c8c8c' }}>({item.attempts} lượt)</div>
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
        width: 140,
        align: 'center',
        render: (avg) => (
          avg !== null ? (
            <Tag color={avg >= 8 ? 'green' : avg >= 5 ? 'blue' : 'red'} style={{ fontWeight: 'bold', fontSize: 13 }}>
              {Number(avg).toFixed(2)}
            </Tag>
          ) : '---'
        ),
      }
    );

    return cols;
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>Quản lý Lớp học & Sổ điểm</Title>
          <Text type="secondary">Cấu hình mã lớp, kiểm soát phê duyệt thành viên và sổ điểm ma trận toàn diện</Text>
        </div>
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

          <Form.Item
            name="require_approval"
            label="Yêu cầu giáo viên phê duyệt khi học sinh nhập mã lớp"
            valuePropName="checked"
            initialValue={false}
          >
            <Switch checkedChildren="Bật (cần duyệt)" unCheckedChildren="Tắt (vào thẳng)" />
          </Form.Item>

          <Paragraph type="secondary" style={{ fontSize: 13 }}>
            * Hệ thống sẽ tự động cấp một <b>Mã lớp 6 ký tự</b> ngẫu nhiên để học sinh tự tham gia vào lớp.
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

      {/* Drawer Classroom Detail & Member Management / Gradebook */}
      <Drawer
        title={selectedClass ? `Lớp: ${selectedClass.name} (${selectedClass.class_code})` : 'Chi tiết lớp'}
        width={960}
        open={Boolean(selectedClass)}
        onClose={() => {
          setSelectedClass(null);
          setGradebook(null);
        }}
        extra={
          <Space>
            {drawerTab === 'members' && (
              <Button type="primary" icon={<UserAddOutlined />} onClick={() => setIsAddStudentsOpen(true)}>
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
            <Card size="small" style={{ marginBottom: 16, background: '#f5f5f5' }}>
              <Space split={<Text type="secondary">|</Text>} wrap>
                <span>Môn: <b>{selectedClass.subject?.name}</b></span>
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
                <span>
                  Duyệt vào lớp:{' '}
                  <b>{selectedClass.require_approval ? 'Bật (Cần duyệt)' : 'Tắt (Vào thẳng)'}</b>
                </span>
              </Space>
            </Card>

            <Tabs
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
                  label: (
                    <span>
                      <TeamOutlined />
                      Danh sách học sinh ({members.length})
                    </span>
                  ),
                  children: (
                    <Table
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
                  label: (
                    <span>
                      <TableOutlined />
                      Sổ điểm tổng hợp (Gradebook)
                    </span>
                  ),
                  children: (
                    <div>
                      {gradebook && (
                        <Row gutter={16} style={{ marginBottom: 16 }}>
                          <Col span={8}>
                            <Card size="small">
                              <Statistic title="Sĩ số lớp" value={gradebook.summary?.student_count || 0} suffix="học sinh" />
                            </Card>
                          </Col>
                          <Col span={8}>
                            <Card size="small">
                              <Statistic title="Số bài thi đã giao" value={gradebook.summary?.exam_count || 0} suffix="bài" />
                            </Card>
                          </Col>
                          <Col span={8}>
                            <Card size="small">
                              <Statistic
                                title="Điểm trung bình cả lớp"
                                value={gradebook.summary?.class_average !== null ? gradebook.summary?.class_average : '---'}
                                precision={2}
                                valueStyle={{ color: '#1677ff' }}
                              />
                            </Card>
                          </Col>
                        </Row>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <Text type="secondary">
                          * Điểm số được tính theo cơ chế riêng từng bài thi (Lấy điểm cao nhất / Lần cuối / Trung bình) và quy về thang 10.
                        </Text>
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
                  label: (
                    <span>
                      <SettingOutlined />
                      Cài đặt lớp
                    </span>
                  ),
                  children: (
                    <div style={{ maxWidth: 500, padding: 16 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                        <div>
                          <div style={{ fontWeight: 600 }}>Yêu cầu giáo viên phê duyệt khi vào lớp</div>
                          <Text type="secondary" style={{ fontSize: 13 }}>
                            Học sinh nhập mã lớp sẽ ở trạng thái chờ duyệt, không vào thẳng được đề thi ngay.
                          </Text>
                        </div>
                        <Switch
                          checked={selectedClass.require_approval}
                          onChange={(val) => handleToggleClassSetting('require_approval', val)}
                        />
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontWeight: 600 }}>Trạng thái lớp học</div>
                          <Text type="secondary" style={{ fontSize: 13 }}>
                            Đóng lớp sẽ ngăn học sinh mới tham gia hoặc làm các bài thi thuộc lớp này.
                          </Text>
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
