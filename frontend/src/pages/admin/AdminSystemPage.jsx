import React, { useCallback, useState, useEffect } from 'react';
import {
  Card,
  Tabs,
  Table,
  Button,
  Space,
  Modal,
  Form,
  Select,
  Input,
  InputNumber,
  Switch,
  message,
  Popconfirm,
  Descriptions,
  Row,
  Col,
  Empty,
} from 'antd';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  CommentOutlined,
  EyeOutlined,
  FileTextOutlined,
  ReloadOutlined,
  SaveOutlined,
  SettingOutlined,
  TeamOutlined,
  SafetyCertificateOutlined,
  SwapOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import client from '../../api/client';
import MathContent from '../../components/MathContent';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import { getAvatarColor, getInitials } from '../../utils/ui';

const DIFFICULTY_META = {
  remember: { label: 'Nhận biết', cls: 'app-pill--green' },
  understand: { label: 'Thông hiểu', cls: 'app-pill--blue' },
  apply: { label: 'Vận dụng', cls: 'app-pill--amber' },
  high_apply: { label: 'Vận dụng cao', cls: 'app-pill--red' },
};

const LOG_CATEGORY_META = {
  cheat: { label: 'Gian lận thi', cls: 'app-pill--red' },
  import: { label: 'Bóc tách đề', cls: 'app-pill--blue' },
  feedback: { label: 'Báo lỗi câu hỏi', cls: 'app-pill--amber' },
};

export default function AdminSystemPage() {
  const [activeTab, setActiveTab] = useState('questions');

  const [pendingQuestions, setPendingQuestions] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [questionPagination, setQuestionPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [previewQuestion, setPreviewQuestion] = useState(null);

  const [classrooms, setClassrooms] = useState([]);
  const [loadingClassrooms, setLoadingClassrooms] = useState(false);
  const [teachersList, setTeachersList] = useState([]);
  const [assignModal, setAssignModal] = useState({ visible: false, classroom: null });
  const [assigningTeacher, setAssigningTeacher] = useState(false);
  const [assignForm] = Form.useForm();

  const [auditLogs, setAuditLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logType, setLogType] = useState('all');
  const [logCounts, setLogCounts] = useState({ cheat: 0, import: 0, feedback: 0 });

  const [settingsForm] = Form.useForm();
  const [savingSettings, setSavingSettings] = useState(false);

  const fetchPendingQuestions = useCallback(
    async (page = 1) => {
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
    },
    [questionPagination.pageSize],
  );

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
      const res = await client.get('/admin/users', { params: { role: 'teacher', teacher_approval_pending: 0, per_page: 100 } });
      setTeachersList(res.data.data || []);
    } catch {
      // ignore
    }
  }, []);

  const handleAssignTeacher = async (values) => {
    setAssigningTeacher(true);
    try {
      const res = await client.post(
        `/admin/system/classrooms/${assignModal.classroom.id}/assign-teacher`,
        values,
      );
      message.success(res.data.message || 'Đổi giáo viên phụ trách thành công.');
      setAssignModal({ visible: false, classroom: null });
      fetchClassrooms();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể đổi giáo viên.');
    } finally {
      setAssigningTeacher(false);
    }
  };

  const fetchAuditLogs = useCallback(async (type = 'all') => {
    setLoadingLogs(true);
    try {
      const res = await client.get('/admin/system/audit-logs', {
        params: { type, per_page: 50 },
      });
      setAuditLogs(res.data.logs || []);
      if (res.data.counts) setLogCounts(res.data.counts);
    } catch {
      message.error('Không thể tải nhật ký hoạt động.');
    } finally {
      setLoadingLogs(false);
    }
  }, []);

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

  const refreshAll = () => {
    fetchPendingQuestions(questionPagination.current);
    fetchClassrooms();
    fetchAuditLogs(logType);
    fetchSettings();
  };

  const questionColumns = [
    {
      title: 'Môn / Chương',
      key: 'category',
      width: 210,
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
            {r.category?.subject?.name || 'Môn học'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            {r.category?.name || '—'}
          </div>
        </div>
      ),
    },
    {
      title: 'Nội dung câu hỏi',
      dataIndex: 'content',
      key: 'content',
      width: 260,
      render: (text) => (
        <div style={{ maxHeight: 78, overflow: 'hidden', color: 'var(--text-secondary)' }}>
          <MathContent content={text} />
        </div>
      ),
    },
    {
      title: 'Độ khó',
      dataIndex: 'difficulty',
      key: 'difficulty',
      width: 135,
      render: (diff) => {
        const item = DIFFICULTY_META[diff] || { label: diff, cls: 'app-pill--slate' };
        return <span className={`app-pill ${item.cls}`}>{item.label}</span>;
      },
    },
    {
      title: 'Người đề xuất',
      dataIndex: 'creator',
      key: 'creator',
      width: 185,
      render: (creator) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="user-avatar-chip" style={{ width: 28, height: 28, fontSize: 11, background: getAvatarColor(creator?.full_name) }}>
            {getInitials(creator?.full_name)}
          </span>
          <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{creator?.full_name || '—'}</span>
        </div>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 225,
      align: 'right',
      render: (_, r) => (
        <Space size={6}>
          <Button
            size="small"
            className="pill-btn pill-btn--blue"
            icon={<EyeOutlined />}
            onClick={() => setPreviewQuestion(r)}
          >
            Xem
          </Button>
          <Popconfirm
            title="Duyệt câu hỏi này lên Kho chung của trường?"
            onConfirm={() => handleApproveQuestion(r.id)}
            okText="Duyệt"
            cancelText="Hủy"
          >
            <Button size="small" className="pill-btn pill-btn--green" icon={<CheckCircleOutlined />}>
              Duyệt
            </Button>
          </Popconfirm>
          <Popconfirm
            title="Từ chối và trả về kho cá nhân của giáo viên?"
            onConfirm={() => handleRejectQuestion(r.id)}
            okText="Từ chối"
            cancelText="Hủy"
          >
            <Button size="small" className="pill-btn pill-btn--red" icon={<CloseCircleOutlined />}>
              Từ chối
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const classroomColumns = [
    {
      title: 'Mã lớp',
      dataIndex: 'class_code',
      key: 'class_code',
      width: 120,
      render: (code) => <span className="app-pill app-pill--purple">{code}</span>,
    },
    {
      title: 'Tên lớp học',
      dataIndex: 'name',
      key: 'name',
      width: 210,
      render: (text, r) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{text}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            {r.subject?.name} · {r.academic_year || '—'}
          </div>
        </div>
      ),
    },
    {
      title: 'Giáo viên phụ trách',
      dataIndex: 'teacher',
      key: 'teacher',
      width: 220,
      render: (teacher) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <span className="user-avatar-chip" style={{ width: 30, height: 30, fontSize: 11, background: getAvatarColor(teacher?.email || teacher?.full_name) }}>
            {getInitials(teacher?.full_name)}
          </span>
          <div>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
              {teacher?.full_name || 'Chưa phân công'}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{teacher?.email}</div>
          </div>
        </div>
      ),
    },
    {
      title: 'Sĩ số',
      key: 'students',
      width: 165,
      render: (_, r) => (
        <Space size={6}>
          <span className="app-pill app-pill--blue">{r.approved_students_count || 0} HS</span>
          {r.pending_students_count > 0 && (
            <span className="app-pill app-pill--amber">+{r.pending_students_count} chờ</span>
          )}
        </Space>
      ),
    },
    {
      title: 'Số đề thi',
      dataIndex: 'exams_count',
      key: 'exams_count',
      width: 110,
      render: (cnt) => <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{cnt || 0} bài</span>,
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 155,
      align: 'right',
      render: (_, r) => (
        <Button
          size="small"
          className="pill-btn pill-btn--blue"
          icon={<SwapOutlined />}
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

  const logColumns = [
    {
      title: 'Thời gian',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 170,
      render: (time) => (
        <span style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>
          {new Date(time).toLocaleString('vi-VN')}
        </span>
      ),
    },
    {
      title: 'Phân loại',
      dataIndex: 'category',
      key: 'category',
      width: 150,
      render: (cat) => {
        const item = LOG_CATEGORY_META[cat] || { label: cat, cls: 'app-pill--slate' };
        return <span className={`app-pill ${item.cls}`}>{item.label}</span>;
      },
    },
    {
      title: 'Người thực hiện',
      key: 'user',
      width: 195,
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{r.user_name}</div>
          {r.user_code && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.user_code}</div>}
        </div>
      ),
    },
    {
      title: 'Mục tiêu / Đề thi',
      dataIndex: 'target',
      key: 'target',
      width: 220,
      ellipsis: true,
      render: (t) => <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{t}</span>,
    },
    {
      title: 'Chi tiết hành động',
      dataIndex: 'details',
      key: 'details',
      width: 260,
      render: (d) => <span style={{ color: 'var(--text-secondary)' }}>{d}</span>,
    },
  ];

  return (
    <div className="admin-page admin-system">
      <PageHeader
        title="Quản trị hệ thống & Kiểm duyệt"
        subtitle="Quản lý kho câu hỏi chung, điều phối lớp học và thiết lập tham số vận hành."
        extra={
          <Button type="primary" icon={<ReloadOutlined />} onClick={refreshAll}>
            Làm mới
          </Button>
        }
      />

      <Tabs
        className="app-tabs admin-system-tabs"
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'questions',
            label: <span className="admin-tab-label"><CheckCircleOutlined /><span>Kiểm duyệt kho chung</span><span className="admin-tab-count">{questionPagination.total}</span></span>,
            children: (
              <div>
                <div className="soft-banner soft-banner--blue" style={{ marginBottom: 16 }}>
                  <div className="soft-banner-content">
                    <span className="soft-banner-icon" style={{ color: 'var(--brand-primary)' }}>
                      <CheckCircleOutlined />
                    </span>
                    <span>
                      Hiện có <strong>{questionPagination.total}</strong> câu hỏi đang chờ duyệt. Vui lòng kiểm tra nội dung và đáp án trước khi đưa vào Ngân hàng câu hỏi chung.
                    </span>
                  </div>
                </div>

                <Card
                  className="app-card"
                  variant="borderless"
                  title="Danh sách câu hỏi chờ kiểm duyệt"
                  extra={<span className="admin-record-count">{questionPagination.total} câu hỏi</span>}
                  styles={{ body: { padding: 0 } }}
                >
                  <Table
                    className="app-table"
                    columns={questionColumns}
                    dataSource={pendingQuestions}
                    rowKey="id"
                    loading={loadingQuestions}
                    scroll={{ x: 1020 }}
                    locale={{
                      emptyText: (
                        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có câu hỏi nào đang chờ kiểm duyệt" />
                      ),
                    }}
                    pagination={{
                      ...questionPagination,
                      onChange: (page) => fetchPendingQuestions(page),
                      showTotal: (total) => `Tổng cộng ${total} câu hỏi chờ duyệt`,
                    }}
                  />
                </Card>
              </div>
            ),
          },
          {
            key: 'classrooms',
            label: <span className="admin-tab-label"><TeamOutlined /><span>Lớp học toàn trường</span><span className="admin-tab-count">{classrooms.length}</span></span>,
            children: (
              <Card
                className="app-card"
                variant="borderless"
                title="Danh sách lớp học toàn trường"
                styles={{ body: { padding: 0 } }}
              >
                <Table
                  className="app-table"
                  columns={classroomColumns}
                  dataSource={classrooms}
                  rowKey="id"
                  loading={loadingClassrooms}
                  scroll={{ x: 980 }}
                  locale={{
                    emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có lớp học nào" />,
                  }}
                  pagination={{ pageSize: 10 }}
                />
              </Card>
            ),
          },
          {
            key: 'audit',
            label: <span className="admin-tab-label"><SafetyCertificateOutlined /><span>Nhật ký & Vi phạm</span></span>,
            children: (
              <div>
                <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
                  <Col xs={24} md={8}>
                    <StatCard
                      icon={<WarningOutlined />}
                      tone="red"
                      value={logCounts.cheat}
                      label="Vi phạm quy chế thi"
                      sub="Sự kiện được ghi nhận tự động"
                    />
                  </Col>
                  <Col xs={24} md={8}>
                    <StatCard
                      icon={<FileTextOutlined />}
                      tone="blue"
                      value={logCounts.import}
                      label="Lịch sử bóc tách Word/PDF"
                      sub="Tài liệu đã xử lý trên hệ thống"
                    />
                  </Col>
                  <Col xs={24} md={8}>
                    <StatCard
                      icon={<CommentOutlined />}
                      tone="amber"
                      value={logCounts.feedback}
                      label="Báo lỗi / Thắc mắc từ HS"
                      sub="Phản hồi câu hỏi từ học sinh"
                    />
                  </Col>
                </Row>

                <Card className="app-card" variant="borderless" style={{ marginBottom: 16 }} styles={{ body: { padding: 14 } }}>
                  <div className="app-toolbar">
                    <Select
                      aria-label="Lọc nhật ký theo loại hoạt động"
                      value={logType}
                      onChange={(val) => {
                        setLogType(val);
                        fetchAuditLogs(val);
                      }}
                      style={{ width: 280 }}
                      options={[
                        { label: 'Tất cả nhật ký hoạt động', value: 'all' },
                        { label: 'Chỉ vi phạm quy chế thi (CheatLog)', value: 'cheat' },
                        { label: 'Chỉ bóc tách đề (DocumentImport)', value: 'import' },
                        { label: 'Chỉ báo lỗi câu hỏi (Feedback)', value: 'feedback' },
                      ]}
                    />
                  </div>
                </Card>

                <Card
                  className="app-card"
                  variant="borderless"
                  title="Nhật ký hoạt động gần đây"
                  styles={{ body: { padding: 0 } }}
                >
                  <Table
                    className="app-table"
                    columns={logColumns}
                    dataSource={auditLogs}
                    rowKey="id"
                    loading={loadingLogs}
                    scroll={{ x: 1000 }}
                    locale={{
                      emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có nhật ký hoạt động" />,
                    }}
                    pagination={{ pageSize: 15 }}
                  />
                </Card>
              </div>
            ),
          },
          {
            key: 'settings',
            label: <span className="admin-tab-label"><SettingOutlined /><span>Cấu hình hệ thống</span></span>,
            children: (
              <Card
                className="app-card"
                variant="borderless"
                title="Cấu hình tham số vận hành toàn hệ thống"
                style={{ maxWidth: 760 }}
              >
                <Form
                  form={settingsForm}
                  layout="vertical"
                  requiredMark={false}
                  onFinish={handleSaveSettings}
                >
                  <Row gutter={16}>
                    <Col xs={24} sm={12}>
                      <Form.Item label="Tên đơn vị / Trường học" name="school_name">
                        <Input placeholder="Ví dụ: Đại học Bách Khoa" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                      <Form.Item label="Học kỳ hiện hành" name="current_semester">
                        <Input placeholder="Ví dụ: Học kỳ 1 (2026 - 2027)" />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Row gutter={16}>
                    <Col xs={24} sm={12}>
                      <Form.Item label="Dung lượng tải file tối đa (KB)" name="max_upload_size_kb">
                        <InputNumber style={{ width: '100%' }} min={1024} max={51200} step={1024} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                      <Form.Item
                        label="Thời gian ân hạn mạng khi nộp bài (giây)"
                        name="grace_period_seconds"
                      >
                        <InputNumber style={{ width: '100%' }} min={0} max={60} />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Row gutter={16}>
                    <Col xs={24} sm={12}>
                      <Form.Item
                        label="Số lần cảnh báo gian lận mặc định"
                        name="default_max_cheat_warnings"
                      >
                        <InputNumber style={{ width: '100%' }} min={1} max={10} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                      <Form.Item
                        label="Cho phép Học sinh tự tải file ôn tập"
                        name="student_practice_enabled"
                        valuePropName="checked"
                      >
                        <Switch checkedChildren="Bật" unCheckedChildren="Tắt" />
                      </Form.Item>
                    </Col>
                  </Row>

                  <Form.Item style={{ marginTop: 12, marginBottom: 0 }}>
                    <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={savingSettings} size="large">
                      Lưu Cấu Hình Toàn Hệ Thống
                    </Button>
                  </Form.Item>
                </Form>
              </Card>
            ),
          },
        ]}
      />

      <Modal
        title="Chi tiết câu hỏi đề xuất"
        className="admin-question-preview"
        open={!!previewQuestion}
        onCancel={() => setPreviewQuestion(null)}
        width={720}
        footer={[
          <Button key="close" onClick={() => setPreviewQuestion(null)}>
            Đóng
          </Button>,
          <Popconfirm
            key="reject"
            title="Từ chối câu hỏi này?"
            onConfirm={() => handleRejectQuestion(previewQuestion?.id)}
            okText="Từ chối"
            cancelText="Hủy"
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
            <Descriptions bordered size="small" column={{ xs: 1, sm: 2 }} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Môn học">
                {previewQuestion.category?.subject?.name}
              </Descriptions.Item>
              <Descriptions.Item label="Chương mục">
                {previewQuestion.category?.name}
              </Descriptions.Item>
              <Descriptions.Item label="Người đề xuất">
                {previewQuestion.creator?.full_name}
              </Descriptions.Item>
              <Descriptions.Item label="Độ khó">
                {(DIFFICULTY_META[previewQuestion.difficulty] || {}).label ||
                  previewQuestion.difficulty}
              </Descriptions.Item>
            </Descriptions>

            <div style={{ marginBottom: 16 }}>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
                Nội dung câu hỏi:
              </div>
              <div
                style={{
                  padding: '12px 14px',
                  background: '#f8fafc',
                  border: '1px solid var(--border-color)',
                  borderRadius: 10,
                }}
              >
                <MathContent content={previewQuestion.content} />
              </div>
            </div>

            <div>
              <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>
                Các phương án lựa chọn:
              </div>
              <div>
                {previewQuestion.options?.map((opt) => (
                  <div
                    key={opt.id}
                    style={{
                      padding: '10px 14px',
                      borderRadius: 10,
                      marginBottom: 8,
                      background: opt.is_correct ? 'var(--success-soft)' : '#ffffff',
                      border: opt.is_correct ? '1px solid var(--success-border)' : '1px solid var(--border-color)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <span style={{ fontWeight: 700, minWidth: 22 }}>{opt.label}.</span>
                    <div style={{ flex: 1 }}>
                      <MathContent content={opt.content} />
                    </div>
                    {opt.is_correct && <span className="app-pill app-pill--green">Đáp án đúng</span>}
                  </div>
                ))}
              </div>
            </div>

            {previewQuestion.explanation && (
              <div className="soft-banner soft-banner--blue" style={{ marginTop: 14, display: 'block' }}>
                <div style={{ fontWeight: 700, marginBottom: 4 }}>Lời giải chi tiết:</div>
                <MathContent content={previewQuestion.explanation} />
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        title={`Đổi giáo viên phụ trách lớp: ${assignModal.classroom?.name || ''}`}
        open={assignModal.visible}
        onCancel={() => setAssignModal({ visible: false, classroom: null })}
        footer={null}
      >
        <Form form={assignForm} layout="vertical" requiredMark={false} onFinish={handleAssignTeacher}>
          <Form.Item
            label="Chọn giáo viên phụ trách mới"
            name="teacher_id"
            rules={[{ required: true, message: 'Vui lòng chọn giáo viên' }]}
          >
            <Select
              showSearch
              placeholder="Tìm theo tên hoặc email"
              optionFilterProp="label"
              options={teachersList.map((t) => ({
                label: `${t.full_name} (${t.email})`,
                value: t.id,
              }))}
            />
          </Form.Item>
          <div style={{ textAlign: 'right', marginTop: 16 }}>
            <Space>
              <Button onClick={() => setAssignModal({ visible: false, classroom: null })}>
                Hủy
              </Button>
              <Button type="primary" htmlType="submit" loading={assigningTeacher}>
                Xác nhận chuyển giao
              </Button>
            </Space>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
