import React, { useCallback, useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Card,
  Tabs,
  Button,
  Alert,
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
  Pagination,
  Spin,
} from 'antd';
import {
  CheckCircleOutlined,
  CommentOutlined,
  InboxOutlined,
  FileTextOutlined,
  ReloadOutlined,
  RightOutlined,
  SaveOutlined,
  SettingOutlined,
  TeamOutlined,
  SafetyCertificateOutlined,
  SwapOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import client from '../../api/client';
import MathContent from '../../components/MathContent';
import RecordTable from '../../components/ui/RecordTable';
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

const CLASSROOM_PAGE_SIZE = 10;

function SettingsSwitch({ checked, ...props }) {
  return (
    <Space>
      <Switch {...props} checked={checked} />
      {typeof checked === 'boolean' && <span aria-hidden="true">{checked ? 'Bật' : 'Tắt'}</span>}
    </Space>
  );
}

export default function AdminSystemPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [defaultTab] = useState(() => window.matchMedia('(max-width: 991px)').matches ? 'classrooms' : 'questions');
  const requestedTab = searchParams.get('tab');
  const activeTab = ['questions', 'classrooms', 'audit', 'settings'].includes(requestedTab) ? requestedTab : defaultTab;
  const setActiveTab = (tab) => setSearchParams((current) => {
    const next = new URLSearchParams(current);
    next.set('tab', tab);
    return next;
  }, { replace: true });

  const [pendingQuestions, setPendingQuestions] = useState([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [questionPagination, setQuestionPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [previewQuestion, setPreviewQuestion] = useState(null);

  const [loadErrors, setLoadErrors] = useState({});
  const showLoadError = (key, value) => setLoadErrors(prev => ({ ...prev, [key]: value }));
  const [classrooms, setClassrooms] = useState([]);
  const [classroomPagination, setClassroomPagination] = useState({ current: 1, pageSize: CLASSROOM_PAGE_SIZE, total: 0 });
  const classroomRequestRef = useRef(0);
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
      showLoadError('questions', '');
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
        showLoadError('questions', 'Không thể tải danh sách câu hỏi chờ duyệt.');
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

  const fetchClassrooms = useCallback(async (page = 1) => {
    const requestId = ++classroomRequestRef.current;
    setLoadingClassrooms(true);
    showLoadError('classrooms', '');
    try {
      const res = await client.get('/admin/system/classrooms', { params: { page, per_page: CLASSROOM_PAGE_SIZE } });
      if (requestId !== classroomRequestRef.current) return;
      setClassrooms(res.data.data || []);
      setClassroomPagination({
        current: res.data.current_page ?? page,
        pageSize: res.data.per_page ?? CLASSROOM_PAGE_SIZE,
        total: res.data.total ?? 0,
      });
    } catch {
      if (requestId === classroomRequestRef.current) showLoadError('classrooms', 'Không thể tải danh sách lớp học toàn trường.');
    } finally {
      if (requestId === classroomRequestRef.current) setLoadingClassrooms(false);
    }
  }, []);

  const fetchTeachers = useCallback(async () => {
    showLoadError('teachers', '');
    try {
      const res = await client.get('/admin/users', { params: { role: 'teacher', teacher_approval_pending: 0, per_page: 100 } });
      setTeachersList(res.data.data || []);
    } catch {
      showLoadError('teachers', 'Không thể tải danh sách giáo viên.');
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
      fetchClassrooms(classroomPagination.current);
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể đổi giáo viên.');
    } finally {
      setAssigningTeacher(false);
    }
  };

  const fetchAuditLogs = useCallback(async (type = 'all') => {
    setLoadingLogs(true);
    showLoadError('logs', '');
    try {
      const res = await client.get('/admin/system/audit-logs', {
        params: { type, per_page: 50 },
      });
      setAuditLogs(res.data.logs || []);
      if (res.data.counts) setLogCounts(res.data.counts);
    } catch {
      showLoadError('logs', 'Không thể tải nhật ký hoạt động.');
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  const fetchSettings = useCallback(async () => {
    showLoadError('settings', '');
    try {
      const res = await client.get('/admin/system/settings');
      settingsForm.setFieldsValue(res.data);
    } catch {
      showLoadError('settings', 'Không thể tải cấu hình hệ thống.');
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
        <div className="admin-classroom-teacher">
          <span className="user-avatar-chip" aria-hidden="true" style={{ background: getAvatarColor(teacher?.email || teacher?.full_name) }}>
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
          className="admin-classroom-transfer"
          color="primary"
          variant="outlined"
          icon={<SwapOutlined aria-hidden="true" />}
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

  const previewDetails = previewQuestion && (
    <>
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
                  background: 'var(--bg-subtle)',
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
                      background: opt.is_correct ? 'var(--success-soft)' : 'var(--bg-surface)',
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
      <Space wrap>
        <Popconfirm title="Từ chối câu hỏi này?" onConfirm={() => handleRejectQuestion(previewQuestion.id)} okText="Từ chối" cancelText="Hủy">
          <Button danger>Từ chối</Button>
        </Popconfirm>
        <Button type="primary" onClick={() => handleApproveQuestion(previewQuestion.id)}>Duyệt vào kho chung</Button>
      </Space>
    </>
  );

  return (
    <div className="admin-page admin-system">
      <PageHeader
        title="Kiểm duyệt & Cấu hình"
        subtitle="Quản lý kho câu hỏi chung, điều phối lớp học và thiết lập tham số vận hành."
        extra={
          <Button className="admin-system-desktop-refresh" type="primary" icon={<ReloadOutlined />} onClick={refreshAll}>
            Làm mới
          </Button>
        }
      />

      <nav className="admin-system-mobile-nav" aria-label="Các mục kiểm duyệt và cấu hình">
        <div className="admin-system-mobile-picker">
          <Select
            aria-label="Chọn mục quản trị"
            value={activeTab}
            onChange={setActiveTab}
            virtual={false}
            options={[
              { value: 'questions', label: 'Kiểm duyệt kho chung' },
              { value: 'classrooms', label: 'Lớp học toàn trường' },
              { value: 'audit', label: 'Nhật ký & Vi phạm' },
              { value: 'settings', label: 'Cấu hình hệ thống' },
            ]}
          />
          <Button icon={<ReloadOutlined />} aria-label="Làm mới dữ liệu quản trị"
            loading={loadingQuestions || loadingClassrooms || loadingLogs} onClick={refreshAll} />
        </div>
        <Button
          className="admin-system-audit-link"
          icon={<SafetyCertificateOutlined aria-hidden="true" />}
          aria-current={activeTab === 'audit' ? 'page' : undefined}
          onClick={() => setActiveTab('audit')}
        >
          <span>Nhật ký & Vi phạm</span>
          <RightOutlined aria-hidden="true" />
        </Button>
      </nav>

      <Tabs
        className="app-tabs admin-system-tabs"
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'questions',
            label: <span className="admin-tab-label"><CheckCircleOutlined /><span>Kiểm duyệt kho chung</span><span className="admin-tab-count">{questionPagination.total}</span></span>,
            children: (
              <div className={'kttn-moderation' + (previewQuestion ? ' has-selection' : '')}>
                <Card className="app-card kttn-moderation-queue" title="Câu chờ duyệt"
                  extra={<span className="app-pill app-pill--amber">{questionPagination.total} câu chờ duyệt</span>}>
                  {loadErrors.questions ? <Alert type="error" title={loadErrors.questions}
                    action={<Button onClick={() => fetchPendingQuestions(questionPagination.current)}>Thử lại</Button>} />
                    : <Spin spinning={loadingQuestions}>
                      {pendingQuestions.map(question => <article key={question.id} className="kttn-review-item">
                        <button type="button" id={'review-choice-' + question.id} className="kttn-review-choice" aria-pressed={previewQuestion?.id === question.id}
                          onClick={() => {
                            setPreviewQuestion(question);
                            requestAnimationFrame(() => document.getElementById('moderation-detail')?.focus());
                          }}>
                          <strong>{[question.category?.subject?.name, question.category?.name].filter(Boolean).join(' · ')}</strong>
                          <span className="app-pill app-pill--slate">{DIFFICULTY_META[question.difficulty]?.label}</span>
                          <span className="kttn-review-preview"><MathContent content={question.content} /></span>
                          <small>Đề xuất bởi {question.creator?.full_name || '—'}</small>
                        </button>
                      </article>)}
                      {!pendingQuestions.length && !loadingQuestions && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có câu hỏi chờ duyệt" />}
                    </Spin>}
                  {questionPagination.total > questionPagination.pageSize && <Pagination className="kttn-pagination" {...questionPagination} showSizeChanger={false} onChange={fetchPendingQuestions} />}
                </Card>
                <section id="moderation-detail" tabIndex={-1} className="app-card kttn-moderation-detail" aria-label="Chi tiết câu hỏi">
                  {previewQuestion ? <>
                    <Button type="text" onClick={() => {
                      const id = previewQuestion.id;
                      setPreviewQuestion(null);
                      requestAnimationFrame(() => document.getElementById('review-choice-' + id)?.focus());
                    }}>Quay lại danh sách</Button>
                    {previewDetails}
                  </> : <div className="kttn-moderation-placeholder"><InboxOutlined />
                    <strong>Chọn một câu để xem chi tiết</strong>
                    <p>Nội dung, phương án, đáp án và giải thích hiện ở đây trước khi bạn duyệt hoặc từ chối.</p>
                  </div>}
                </section>
              </div>
            ),
          },
          {
            key: 'classrooms',
            label: <span className="admin-tab-label"><TeamOutlined /><span>Lớp học toàn trường</span><span className="admin-tab-count">{classroomPagination.total}</span></span>,
            children: (
              <Card
                className="app-card admin-classroom-directory"
                variant="borderless"
                title={<h2 className="admin-classroom-heading">Danh sách lớp <span>{classroomPagination.total}</span></h2>}
                styles={{ body: { padding: 0 } }}
              >
                <RecordTable error={loadErrors.classrooms} onRetry={() => fetchClassrooms(classroomPagination.current)}
                  className="app-table"
                  columns={classroomColumns}
                  dataSource={classrooms}
                  rowKey="id"
                  loading={loadingClassrooms}
                  scroll={{ x: 980 }}
                  locale={{
                    emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có lớp học nào" />,
                  }}
                  pagination={{ ...classroomPagination, onChange: fetchClassrooms, hideOnSinglePage: true, showSizeChanger: false }}
                  mobileRender={(classroom, cell) => (
                    <>
                      {cell('class_code')}
                      <h3>{classroom.name}</h3>
                      <p className="record-secondary">{[classroom.subject?.name, classroom.academic_year].filter(Boolean).join(' · ')}</p>
                      {cell('teacher')}
                      <dl className="admin-classroom-stats">
                        <div><dt>Sĩ số</dt><dd>{classroom.approved_students_count ?? 0} học sinh
                          {classroom.pending_students_count > 0 && <span className="record-secondary">+{classroom.pending_students_count} chờ duyệt</span>}
                        </dd></div>
                        <div><dt>Số đề thi</dt><dd>{classroom.exams_count ?? 0} đề thi</dd></div>
                      </dl>
                      {cell('actions')}
                    </>
                  )}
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
                  <RecordTable error={loadErrors.logs} onRetry={() => fetchAuditLogs(logType)}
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
                {loadErrors.settings && <Alert showIcon type="error" title={loadErrors.settings} action={<Button onClick={fetchSettings}>Thử lại</Button>} />}
                <Form
                  disabled={Boolean(loadErrors.settings)}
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
                        <SettingsSwitch />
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
        title={`Đổi giáo viên phụ trách lớp: ${assignModal.classroom?.name || ''}`}
        open={assignModal.visible}
        onCancel={() => setAssignModal({ visible: false, classroom: null })}
        footer={null}
      >
        {loadErrors.teachers && <Alert type="error" title={loadErrors.teachers} action={<Button onClick={fetchTeachers}>Thử lại</Button>} />}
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
