import React, { useCallback, useState, useEffect } from 'react';
import {
  Card,
  Tabs,
  Table,
  Button,
  Tag,
  Space,
  Modal,
  Form,
  Select,
  Input,
  InputNumber,
  Switch,
  message,
  Popconfirm,
  Badge,
  Descriptions,
  Row,
  Col,
  Statistic,
  Typography,
} from 'antd';
import {
  SafetyCertificateOutlined,
  TeamOutlined,
  HistoryOutlined,
  SettingOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  EyeOutlined,
  ReloadOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import client from '../../api/client';
import MathContent from '../../components/MathContent';

const { Title, Text } = Typography;

export default function AdminSystemPage() {
  const [activeTab, setActiveTab] = useState('questions');

  // ================= 1. PENDING QUESTIONS STATE =================
  const [pendingQuestions, setPendingQuestions] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [questionPagination, setQuestionPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [previewQuestion, setPreviewQuestion] = useState(null);

  // ================= 2. CLASSROOMS & EXAMS STATE =================
  const [classrooms, setClassrooms] = useState([]);
  const [loadingClassrooms, setLoadingClassrooms] = useState(false);
  const [teachersList, setTeachersList] = useState([]);
  const [assignModal, setAssignModal] = useState({ visible: false, classroom: null });
  const [assignForm] = Form.useForm();

  // ================= 3. AUDIT LOGS STATE =================
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logType, setLogType] = useState('all');
  const [logCounts, setLogCounts] = useState({ cheat: 0, import: 0, feedback: 0 });

  // ================= 4. SYSTEM SETTINGS STATE =================
  const [settingsForm] = Form.useForm();
  const [savingSettings, setSavingSettings] = useState(false);

  // Fetch pending questions
  const fetchPendingQuestions = useCallback(async (page = 1) => {
    setLoadingQuestions(true);
    try {
      const res = await client.get('/admin/system/questions/pending', {
        params: { page, per_page: questionPagination.pageSize },
      });
      setPendingQuestions(res.data.data || []);
      setQuestionPagination({
        current: res.data.current_page,
        pageSize: res.data.per_page,
        total: res.data.total,
      });
    } catch {
      message.error('Không thể tải danh sách câu hỏi chờ duyệt.');
    } finally {
      setLoadingQuestions(false);
    }
  }, [questionPagination.pageSize]);

  const handleApproveQuestion = async (id) => {
    try {
      const res = await client.post(`/admin/system/questions/${id}/approve`);
      message.success(res.data.message || 'Đã duyệt câu hỏi vào kho chung.');
      fetchPendingQuestions(questionPagination.current);
      if (previewQuestion?.id === id) setPreviewQuestion(null);
    } catch {
      message.error('Lỗi khi phê duyệt câu hỏi.');
    }
  };

  const handleRejectQuestion = async (id) => {
    try {
      const res = await client.post(`/admin/system/questions/${id}/reject`);
      message.info(res.data.message || 'Đã từ chối câu hỏi.');
      fetchPendingQuestions(questionPagination.current);
      if (previewQuestion?.id === id) setPreviewQuestion(null);
    } catch {
      message.error('Lỗi khi từ chối câu hỏi.');
    }
  };

  // Fetch classrooms
  const fetchClassrooms = useCallback(async () => {
    setLoadingClassrooms(true);
    try {
      const res = await client.get('/admin/system/classrooms');
      setClassrooms(res.data.data || []);
    } catch {
      message.error('Không thể tải danh sách lớp học toàn trường.');
    } finally {
      setLoadingClassrooms(false);
    }
  }, []);

  const fetchTeachers = useCallback(async () => {
    try {
      const res = await client.get('/admin/users', { params: { role: 'teacher', per_page: 100 } });
      setTeachersList(res.data.data || []);
    } catch {
      // ignore
    }
  }, []);

  const handleAssignTeacher = async (values) => {
    try {
      const res = await client.post(`/admin/system/classrooms/${assignModal.classroom.id}/assign-teacher`, values);
      message.success(res.data.message || 'Đổi giáo viên phụ trách thành công.');
      setAssignModal({ visible: false, classroom: null });
      fetchClassrooms();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể đổi giáo viên.');
    }
  };

  // Fetch audit logs
  const fetchAuditLogs = useCallback(async (type = 'all') => {
    setLoadingLogs(true);
    try {
      const res = await client.get('/admin/system/audit-logs', { params: { type, per_page: 50 } });
      setAuditLogs(res.data.logs || []);
      if (res.data.counts) setLogCounts(res.data.counts);
    } catch {
      message.error('Không thể tải nhật ký hoạt động.');
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  // Fetch settings
  const fetchSettings = useCallback(async () => {
    try {
      const res = await client.get('/admin/system/settings');
      settingsForm.setFieldsValue(res.data);
    } catch {
      message.error('Không thể tải cấu hình hệ thống.');
    }
  }, [settingsForm]);

  useEffect(() => {
    const load = setTimeout(() => {
      fetchPendingQuestions();
      fetchClassrooms();
      fetchTeachers();
      fetchAuditLogs();
      fetchSettings();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchPendingQuestions, fetchClassrooms, fetchTeachers, fetchAuditLogs, fetchSettings]);

  const handleSaveSettings = async (values) => {
    setSavingSettings(true);
    try {
      const res = await client.put('/admin/system/settings', values);
      message.success(res.data.message || 'Đã lưu cấu hình hệ thống.');
    } catch {
      message.error('Không thể cập nhật cấu hình.');
    } finally {
      setSavingSettings(false);
    }
  };

  // Columns for questions
  const questionColumns = [
    {
      title: 'Môn / Chương',
      key: 'category',
      width: 180,
      render: (_, r) => (
        <Space direction="vertical" size={2}>
          <Tag color="blue">{r.category?.subject?.name || 'Môn học'}</Tag>
          <Text type="secondary" style={{ fontSize: 12 }}>{r.category?.name || '---'}</Text>
        </Space>
      ),
    },
    {
      title: 'Nội dung câu hỏi',
      dataIndex: 'content',
      key: 'content',
      render: (text) => (
        <div style={{ maxHeight: 80, overflow: 'hidden' }}>
          <MathContent content={text} />
        </div>
      ),
    },
    {
      title: 'Độ khó',
      dataIndex: 'difficulty',
      key: 'difficulty',
      width: 110,
      render: (diff) => {
        const map = {
          remember: { label: 'Nhận biết', color: 'green' },
          understand: { label: 'Thông hiểu', color: 'blue' },
          apply: { label: 'Vận dụng', color: 'orange' },
          high_apply: { label: 'Vận dụng cao', color: 'red' },
        };
        const item = map[diff] || { label: diff, color: 'default' };
        return <Tag color={item.color}>{item.label}</Tag>;
      },
    },
    {
      title: 'Người đề xuất',
      dataIndex: 'creator',
      key: 'creator',
      width: 150,
      render: (creator) => creator?.full_name || '---',
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 180,
      align: 'right',
      render: (_, r) => (
        <Space>
          <Button size="small" icon={<EyeOutlined />} onClick={() => setPreviewQuestion(r)}>
            Xem
          </Button>
          <Popconfirm title="Duyệt câu hỏi này lên Kho chung của trường?" onConfirm={() => handleApproveQuestion(r.id)}>
            <Button size="small" type="primary" icon={<CheckCircleOutlined />}>
              Duyệt
            </Button>
          </Popconfirm>
          <Popconfirm title="Từ chối và trả về kho cá nhân của giáo viên?" onConfirm={() => handleRejectQuestion(r.id)}>
            <Button size="small" danger icon={<CloseCircleOutlined />}>
              Từ chối
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // Columns for classrooms
  const classroomColumns = [
    {
      title: 'Mã lớp',
      dataIndex: 'class_code',
      key: 'class_code',
      render: (code) => <Tag color="purple" style={{ fontWeight: 'bold' }}>{code}</Tag>,
    },
    {
      title: 'Tên lớp học',
      dataIndex: 'name',
      key: 'name',
      render: (text, r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{text}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>{r.subject?.name} ({r.academic_year || '---'})</Text>
        </div>
      ),
    },
    {
      title: 'Giáo viên phụ trách',
      dataIndex: 'teacher',
      key: 'teacher',
      render: (teacher) => (
        <div>
          <div>{teacher?.full_name || 'Chưa phân công'}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>{teacher?.email}</Text>
        </div>
      ),
    },
    {
      title: 'Sĩ số',
      key: 'students',
      render: (_, r) => (
        <Space>
          <Tag color="cyan">{r.approved_students_count || 0} HS</Tag>
          {r.pending_students_count > 0 && (
            <Tag color="gold">+{r.pending_students_count} chờ duyệt</Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'Số đề thi',
      dataIndex: 'exams_count',
      key: 'exams_count',
      render: (cnt) => <Tag color="blue">{cnt || 0} bài thi</Tag>,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      align: 'right',
      render: (_, r) => (
        <Button
          size="small"
          type="link"
          onClick={() => {
            setAssignModal({ visible: true, classroom: r });
            assignForm.setFieldsValue({ teacher_id: r.teacher_id });
          }}
        >
          Đổi giáo viên
        </Button>
      ),
    },
  ];

  // Columns for audit logs
  const logColumns = [
    {
      title: 'Thời gian',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 160,
      render: (time) => new Date(time).toLocaleString('vi-VN'),
    },
    {
      title: 'Phân loại',
      dataIndex: 'category',
      key: 'category',
      width: 140,
      render: (cat) => {
        const map = {
          cheat: { label: 'Gian lận thi', color: 'red' },
          import: { label: 'Bóc tách đề', color: 'blue' },
          feedback: { label: 'Báo lỗi câu hỏi', color: 'orange' },
        };
        const item = map[cat] || { label: cat, color: 'default' };
        return <Tag color={item.color}>{item.label}</Tag>;
      },
    },
    {
      title: 'Người thực hiện',
      key: 'user',
      width: 180,
      render: (_, r) => (
        <div>
          <div>{r.user_name}</div>
          {r.user_code && <Text type="secondary" style={{ fontSize: 12 }}>{r.user_code}</Text>}
        </div>
      ),
    },
    {
      title: 'Mục tiêu / Đề thi',
      dataIndex: 'target',
      key: 'target',
      width: 220,
      render: (t) => <Text ellipsis style={{ maxWidth: 200 }}>{t}</Text>,
    },
    {
      title: 'Chi tiết hành động',
      dataIndex: 'details',
      key: 'details',
      render: (d) => <Text>{d}</Text>,
    },
  ];

  return (
    <div style={{ padding: '0 0 24px' }}>
      <div style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>Quản Trị Hệ Thống & Kiểm Duyệt</Title>
          <Text type="secondary">Quản lý kho câu hỏi chung, phân công lớp học, nhật ký an ninh và cấu hình toàn trường</Text>
        </div>
        <Button icon={<ReloadOutlined />} onClick={() => {
          fetchPendingQuestions();
          fetchClassrooms();
          fetchAuditLogs();
          fetchSettings();
        }}>
          Làm mới
        </Button>
      </div>

      <Card>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: 'questions',
              label: (
                <span>
                  <SafetyCertificateOutlined />
                  Kiểm duyệt Kho chung {pendingQuestions.length > 0 && <Badge count={pendingQuestions.length} offset={[8, -2]} />}
                </span>
              ),
              children: (
                <div>
                  <div style={{ marginBottom: 16 }}>
                    <Text type="secondary">
                      Các câu hỏi do Giáo viên đề xuất từ kho cá nhân. Sau khi được duyệt, toàn bộ giáo viên cùng bộ môn đều có thể đưa vào đề thi.
                    </Text>
                  </div>
                  <Table
                    columns={questionColumns}
                    dataSource={pendingQuestions}
                    rowKey="id"
                    loading={loadingQuestions}
                    pagination={{
                      ...questionPagination,
                      onChange: (page) => fetchPendingQuestions(page),
                      showTotal: (total) => `Tổng cộng ${total} câu hỏi chờ duyệt`,
                    }}
                  />
                </div>
              ),
            },
            {
              key: 'classrooms',
              label: (
                <span>
                  <TeamOutlined />
                  Lớp học Toàn trường ({classrooms.length})
                </span>
              ),
              children: (
                <div>
                  <div style={{ marginBottom: 16 }}>
                    <Text type="secondary">Tra cứu sĩ số, kỳ thi đã giao và phân công lại giáo viên phụ trách khi có thay đổi nhân sự.</Text>
                  </div>
                  <Table
                    columns={classroomColumns}
                    dataSource={classrooms}
                    rowKey="id"
                    loading={loadingClassrooms}
                    pagination={{ pageSize: 10 }}
                  />
                </div>
              ),
            },
            {
              key: 'audit',
              label: (
                <span>
                  <HistoryOutlined />
                  Nhật ký Hoạt động & Vi phạm
                </span>
              ),
              children: (
                <div>
                  <Row gutter={16} style={{ marginBottom: 16 }}>
                    <Col span={8}>
                      <Card size="small" style={{ borderLeft: '4px solid #ff4d4f' }}>
                        <Statistic title="Vi phạm quy chế thi (Cheat)" value={logCounts.cheat} prefix={<ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />} />
                      </Card>
                    </Col>
                    <Col span={8}>
                      <Card size="small" style={{ borderLeft: '4px solid #1677ff' }}>
                        <Statistic title="Lịch sử bóc tách Word/PDF" value={logCounts.import} prefix={<CheckCircleOutlined style={{ color: '#1677ff' }} />} />
                      </Card>
                    </Col>
                    <Col span={8}>
                      <Card size="small" style={{ borderLeft: '4px solid #faad14' }}>
                        <Statistic title="Báo lỗi / Thắc mắc từ SV" value={logCounts.feedback} prefix={<SafetyCertificateOutlined style={{ color: '#faad14' }} />} />
                      </Card>
                    </Col>
                  </Row>

                  <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
                    <Select
                      value={logType}
                      onChange={(val) => {
                        setLogType(val);
                        fetchAuditLogs(val);
                      }}
                      style={{ width: 220 }}
                      options={[
                        { label: 'Tất cả nhật ký', value: 'all' },
                        { label: 'Chỉ vi phạm gian lận (CheatLog)', value: 'cheat' },
                        { label: 'Chỉ bóc tách đề (DocumentImport)', value: 'import' },
                        { label: 'Chỉ báo lỗi câu hỏi (Feedback)', value: 'feedback' },
                      ]}
                    />
                  </div>

                  <Table
                    columns={logColumns}
                    dataSource={auditLogs}
                    rowKey="id"
                    loading={loadingLogs}
                    pagination={{ pageSize: 15 }}
                  />
                </div>
              ),
            },
            {
              key: 'settings',
              label: (
                <span>
                  <SettingOutlined />
                  Cấu hình Tham số Hệ thống
                </span>
              ),
              children: (
                <div style={{ maxWidth: 700, margin: '16px auto' }}>
                  <Form form={settingsForm} layout="vertical" onFinish={handleSaveSettings}>
                    <Form.Item label="Tên đơn vị / Trường học" name="school_name">
                      <Input placeholder="Ví dụ: Đại học Bách Khoa" />
                    </Form.Item>

                    <Form.Item label="Học kỳ hiện hành" name="current_semester">
                      <Input placeholder="Ví dụ: Học kỳ 1 (2026 - 2027)" />
                    </Form.Item>

                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item label="Dung lượng tải file tối đa (KB)" name="max_upload_size_kb">
                          <InputNumber style={{ width: '100%' }} min={1024} max={51200} step={1024} />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item label="Thời gian ân hạn mạng khi nộp bài (giây)" name="grace_period_seconds">
                          <InputNumber style={{ width: '100%' }} min={0} max={60} />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item label="Số lần cảnh báo gian lận mặc định" name="default_max_cheat_warnings">
                          <InputNumber style={{ width: '100%' }} min={1} max={10} />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          label="Cho phép Sinh viên tự tải file ôn tập"
                          name="student_practice_enabled"
                          valuePropName="checked"
                        >
                          <Switch checkedChildren="Bật" unCheckedChildren="Tắt" />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Form.Item style={{ marginTop: 24 }}>
                      <Button type="primary" htmlType="submit" loading={savingSettings} block size="large">
                        Lưu Cấu Hình Toàn Hệ Thống
                      </Button>
                    </Form.Item>
                  </Form>
                </div>
              ),
            },
          ]}
        />
      </Card>

      {/* Modal Preview Question */}
      <Modal
        title="Chi tiết câu hỏi đề xuất"
        open={!!previewQuestion}
        onCancel={() => setPreviewQuestion(null)}
        width={700}
        footer={[
          <Button key="close" onClick={() => setPreviewQuestion(null)}>Đóng</Button>,
          <Popconfirm
            key="reject"
            title="Từ chối câu hỏi này?"
            onConfirm={() => handleRejectQuestion(previewQuestion?.id)}
          >
            <Button danger>Từ chối</Button>
          </Popconfirm>,
          <Button
            key="approve"
            type="primary"
            onClick={() => handleApproveQuestion(previewQuestion?.id)}
          >
            Phê duyệt lên Kho chung
          </Button>,
        ]}
      >
        {previewQuestion && (
          <div>
            <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Môn học">{previewQuestion.category?.subject?.name}</Descriptions.Item>
              <Descriptions.Item label="Chương mục">{previewQuestion.category?.name}</Descriptions.Item>
              <Descriptions.Item label="Người đề xuất">{previewQuestion.creator?.full_name}</Descriptions.Item>
              <Descriptions.Item label="Độ khó">{previewQuestion.difficulty}</Descriptions.Item>
            </Descriptions>

            <div style={{ marginBottom: 16 }}>
              <Text strong>Nội dung câu hỏi:</Text>
              <div style={{ padding: '8px 12px', background: '#fafafa', borderRadius: 6, marginTop: 4 }}>
                <MathContent content={previewQuestion.content} />
              </div>
            </div>

            <div>
              <Text strong>Các phương án lựa chọn:</Text>
              <div style={{ marginTop: 8 }}>
                {previewQuestion.options?.map((opt) => (
                  <div
                    key={opt.id}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 6,
                      marginBottom: 6,
                      background: opt.is_correct ? '#f6ffed' : '#fff',
                      border: opt.is_correct ? '1px solid #b7eb8f' : '1px solid #d9d9d9',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ fontWeight: 'bold', width: 24 }}>{opt.label}.</span>
                    <div style={{ flex: 1 }}>
                      <MathContent content={opt.content} />
                    </div>
                    {opt.is_correct && <Tag color="success">Đáp án đúng</Tag>}
                  </div>
                ))}
              </div>
            </div>

            {previewQuestion.explanation && (
              <div style={{ marginTop: 12 }}>
                <Text strong>Lời giải chi tiết:</Text>
                <div style={{ padding: '6px 12px', background: '#e6f4ff', borderRadius: 6, marginTop: 4 }}>
                  <MathContent content={previewQuestion.explanation} />
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Modal Assign Teacher */}
      <Modal
        title={`Đổi giáo viên phụ trách lớp: ${assignModal.classroom?.name}`}
        open={assignModal.visible}
        onCancel={() => setAssignModal({ visible: false, classroom: null })}
        footer={null}
      >
        <Form form={assignForm} layout="vertical" onFinish={handleAssignTeacher}>
          <Form.Item
            label="Chọn giáo viên phụ trách mới"
            name="teacher_id"
            rules={[{ required: true, message: 'Vui lòng chọn giáo viên' }]}
          >
            <Select
              showSearch
              placeholder="Tìm theo tên hoặc email"
              optionFilterProp="children"
              options={teachersList.map((t) => ({
                label: `${t.full_name} (${t.email})`,
                value: t.id,
              }))}
            />
          </Form.Item>
          <Form.Item style={{ textAlign: 'right', marginTop: 16 }}>
            <Space>
              <Button onClick={() => setAssignModal({ visible: false, classroom: null })}>Hủy</Button>
              <Button type="primary" htmlType="submit">Xác nhận chuyển giao</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

