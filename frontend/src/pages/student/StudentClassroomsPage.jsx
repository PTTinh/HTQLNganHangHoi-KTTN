import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Row,
  Col,
  Button,
  Modal,
  Input,
  Spin,
  Drawer,
  message,
  Empty,
  Space,
} from 'antd';
import {
  ArrowRightOutlined,
  CopyOutlined,
  DesktopOutlined,
  DatabaseOutlined,
  CodeOutlined,
  ExperimentOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import RecordTable from '../../components/ui/RecordTable';
import PageHeader from '../../components/PageHeader';
import { requestAppFullscreen } from '../../utils/fullscreen';
import { getAvatarColor, getInitials } from '../../utils/ui';

const CARD_ACCENTS = ['var(--brand-primary)', 'var(--purple)', 'var(--success)', 'var(--warning)'];
const CLASS_ICONS = [DesktopOutlined, DatabaseOutlined, CodeOutlined, ExperimentOutlined];

export default function StudentClassroomsPage() {
  const [memberships, setMemberships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [isJoinOpen, setIsJoinOpen] = useState(false);
  const [classCode, setClassCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [joining, setJoining] = useState(false);

  const [selectedClass, setSelectedClass] = useState(null);
  const [exams, setExams] = useState([]);
  const [examsLoading, setExamsLoading] = useState(false);
  const [examsError, setExamsError] = useState('');

  const navigate = useNavigate();

  const fetchClassrooms = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/student/classrooms');
      setMemberships(Array.isArray(res.data) ? res.data : res.data?.data || []);
    } catch (err) {
      const msg = err.response?.data?.message || 'Không thể tải danh sách lớp học.';
      setError(msg);
      message.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = setTimeout(() => {
      void fetchClassrooms();
    }, 0);
    return () => clearTimeout(load);
  }, [fetchClassrooms]);

  const handleJoinClass = async () => {
    const normalized = classCode.trim().toUpperCase();
    if (!normalized) {
      setJoinError('Vui lòng nhập mã lớp học do giáo viên cung cấp.');
      return;
    }
    setJoinError('');
    setJoining(true);
    try {
      const res = await api.post('/student/classrooms/join', { class_code: normalized });
      message.success(res.data.message);
      setIsJoinOpen(false);
      setClassCode('');
      void fetchClassrooms();
    } catch (err) {
      const msg = err.response?.data?.message || 'Không thể tham gia lớp học.';
      setJoinError(msg);
      message.error(msg);
    } finally {
      setJoining(false);
    }
  };

  const handleOpenExams = async (classroom) => {
    setSelectedClass(classroom);
    setExams([]);
    setExamsError('');
    setExamsLoading(true);
    try {
      const res = await api.get(`/student/classrooms/${classroom.id}/exams`);
      setExams(res.data.exams || []);
    } catch (err) {
      const msg = err.response?.data?.message || 'Không thể tải danh sách bài thi của lớp.';
      setExamsError(msg);
      message.error(msg);
    } finally {
      setExamsLoading(false);
    }
  };

  const handleCopyCode = async (code) => {
    if (!code) return;
    try {
      await navigator.clipboard?.writeText(code);
      message.success(`Đã sao chép mã lớp ${code}`);
    } catch {
      message.info(`Mã lớp: ${code}`);
    }
  };

  const approvedCount = useMemo(
    () => memberships.filter((m) => m.status === 'approved').length,
    [memberships],
  );
  const pendingCount = memberships.length - approvedCount;

  const filteredMemberships = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return memberships.filter((m) => {
      if (statusFilter === 'approved' && m.status !== 'approved') return false;
      if (statusFilter === 'pending' && m.status === 'approved') return false;
      if (!q) return true;
      const c = m.classroom || {};
      return (
        (c.name || '').toLowerCase().includes(q)
        || (c.class_code || '').toLowerCase().includes(q)
        || (c.subject?.name || '').toLowerCase().includes(q)
        || (c.teacher?.full_name || '').toLowerCase().includes(q)
      );
    });
  }, [memberships, searchTerm, statusFilter]);

  const examColumns = [
    {
      title: 'Tên kỳ thi',
      dataIndex: 'title',
      key: 'title',
      render: (t, r) => (
        <div>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{t}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            Thời gian: {r.duration_minutes} phút · Thang điểm: {r.total_score_scale}
          </div>
        </div>
      ),
    },
    {
      title: 'Hạn chót',
      dataIndex: 'end_time',
      key: 'end_time',
      width: 155,
      render: (t) => (
        <span style={{ color: 'var(--text-secondary)' }}>
          {t ? new Date(t).toLocaleString('vi-VN') : 'Không giới hạn'}
        </span>
      ),
    },
    {
      title: 'Kết quả',
      key: 'result',
      width: 145,
      render: (_, r) => {
        if (!r.latest_attempt) {
          return <span className="app-pill app-pill--slate">Chưa làm bài</span>;
        }
        if (r.latest_attempt.status === 'in_progress') {
          return (
            <span className="app-pill app-pill--amber">
              <span className="app-pill-dot" />
              Đang làm dở
            </span>
          );
        }
        if (r.review_mode === 'no_review' || r.latest_attempt.total_score == null) {
          return <span className="app-pill app-pill--blue">Đã nộp (Ẩn điểm)</span>;
        }
        return (
          <span className="app-pill app-pill--green">
            Đạt: {Number(r.latest_attempt.total_score).toFixed(2)} đ
          </span>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 135,
      align: 'right',
      render: (_, r) => {
        if (r.latest_attempt && r.latest_attempt.status === 'in_progress') {
          return (
            <button
              type="button"
              className="pill-btn pill-btn--amber"
              onClick={() => {
                void requestAppFullscreen();
                navigate(`/student/exam-room/${r.id}`, { state: { examTitle: r.title } });
              }}
            >
              Tiếp tục thi
            </button>
          );
        }
        if (r.can_take) {
          return (
            <button
              type="button"
              className="pill-btn pill-btn--blue"
              onClick={() => {
                void requestAppFullscreen();
                navigate(`/student/exam-room/${r.id}`, { state: { examTitle: r.title } });
              }}
            >
              Vào thi ngay
            </button>
          );
        }
        if (r.latest_attempt && r.review_mode === 'no_review') return 'Kết quả được ẩn';
        if (r.latest_attempt) {
          return (
            <button
              type="button"
              className="pill-btn pill-btn--green"
              onClick={() => navigate(`/student/exam-result/${r.latest_attempt.id}`)}
            >
              Xem kết quả
            </button>
          );
        }
        return <span className="app-pill app-pill--slate">Chưa mở</span>;
      },
    },
  ];

  return (
    <div className="student-page student-classrooms">
      <PageHeader
        title="Lớp học của tôi"
        subtitle="Lớp bạn đã tham gia hoặc đang chờ giáo viên duyệt."
        extra={
          <Space wrap>
            <Button icon={<ReloadOutlined />} loading={loading} onClick={fetchClassrooms}>
              Làm mới
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setJoinError('');
                setIsJoinOpen(true);
              }}
            >
              Tham gia bằng Mã lớp
            </Button>
          </Space>
        }
      />

      {error ? (
        <div
          className="soft-banner soft-banner--red"
          style={{
            marginBottom: 16,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <span>{error}</span>
          <Button size="small" icon={<ReloadOutlined />} onClick={fetchClassrooms}>
            Thử lại
          </Button>
        </div>
      ) : null}

      <div className="app-card" style={{ padding: '14px 16px', marginBottom: 18 }}>
        <div className="app-toolbar" style={{ marginBottom: 0 }}>
          <div className="app-toolbar-filters">
            <Input
              allowClear
              aria-label="Tìm lớp học"
              prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
              placeholder="Tìm tên lớp, mã lớp, môn học, giảng viên..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: 280 }}
            />
          </div>
          <div className="filter-pills">
            {[
              { key: 'all', label: `Tất cả (${memberships.length})` },
              { key: 'approved', label: `Đã duyệt (${approvedCount})` },
              { key: 'pending', label: `Chờ duyệt (${pendingCount})` },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                className={`filter-pill-btn${statusFilter === item.key ? ' is-active' : ''}`}
                aria-pressed={statusFilter === item.key}
                onClick={() => setStatusFilter(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <Spin spinning={loading}>
        {filteredMemberships.length === 0 && !loading ? (
          <div className="app-card" style={{ padding: 48, textAlign: 'center' }}>
            <Empty
              description={
                memberships.length === 0
                  ? "Bạn chưa tham gia lớp học nào. Hãy bấm 'Tham gia bằng Mã lớp' để bắt đầu."
                  : 'Không tìm thấy lớp học phù hợp với bộ lọc hiện tại.'
              }
            >
              {memberships.length === 0 ? (
                <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsJoinOpen(true)}>
                  Tham gia lớp học ngay
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    setSearchTerm('');
                    setStatusFilter('all');
                  }}
                >
                  Xóa bộ lọc
                </Button>
              )}
            </Empty>
          </div>
        ) : (
          <Row gutter={[18, 18]}>
            {filteredMemberships.map((m, idx) => {
              const c = m.classroom || {};
              const isApproved = m.status === 'approved';
              const accentColor = isApproved
                ? CARD_ACCENTS[idx % CARD_ACCENTS.length]
                : 'var(--warning)';
              const teacherName = c.teacher?.full_name || 'Giảng viên';
              const ClassIcon = CLASS_ICONS[idx % CLASS_ICONS.length];

              return (
                <Col xs={24} md={12} xl={8} key={m.id}>
                  <div className="classroom-card" style={{ '--class-accent': accentColor }}>

                    <div className="classroom-card-body">
                      <div className="student-class-heading">
                        <span className="student-class-icon" aria-hidden="true"><ClassIcon /></span>
                        <div>
                          <h2>{c.name}</h2>
                          <span className={`app-pill ${isApproved ? 'app-pill--green' : 'app-pill--amber'}`}>
                            <span className="app-pill-dot" />{isApproved ? 'Đã duyệt' : 'Chờ duyệt'}
                          </span>
                        </div>
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14 }}>
                        Môn học:{' '}
                        <strong style={{ color: 'var(--text-primary)' }}>
                          {c.subject?.name || 'Chưa phân môn'}
                        </strong>
                        {c.subject?.code ? ` (${c.subject.code})` : ''}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          className="user-avatar-chip"
                          style={{ background: getAvatarColor(teacherName), width: 32, height: 32, fontSize: 12 }}
                        >
                          {getInitials(teacherName)}
                        </span>
                        <div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Giảng viên phụ trách</div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                            {teacherName}
                          </div>
                        </div>
                      </div>
                      <div className="student-class-code">
                        <span>Mã lớp</span>
                        <button type="button" onClick={() => handleCopyCode(c.class_code)} aria-label={`Sao chép mã lớp ${c.class_code || ''}`}>
                          {c.class_code || '—'} <CopyOutlined />
                        </button>
                      </div>
                    </div>

                    <div className="classroom-card-footer">
                      {isApproved ? (
                        <Button
                          block
                          onClick={() => handleOpenExams(c)}
                        >
                          Mở lớp <ArrowRightOutlined />
                        </Button>
                      ) : (
                        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                          Giáo viên sẽ duyệt yêu cầu. Bạn sẽ thấy kỳ thi của lớp sau khi được duyệt.
                        </span>
                      )}
                    </div>
                  </div>
                </Col>
              );
            })}
          </Row>
        )}
      </Spin>

      <Modal
        title="Tham gia lớp học mới"
        open={isJoinOpen}
        onCancel={() => {
          if (!joining) setIsJoinOpen(false);
        }}
        onOk={handleJoinClass}
        confirmLoading={joining}
        okText="Tham gia ngay"
        cancelText="Đóng"
      >
        <p style={{ color: 'var(--text-secondary)', marginBottom: 12 }}>
          Nhập mã lớp học (ví dụ: <strong>MMT001</strong>) do giảng viên cung cấp:
        </p>
        {joinError ? (
          <div className="soft-banner soft-banner--red" style={{ marginBottom: 12, padding: '8px 12px', fontSize: 13 }}>
            {joinError}
          </div>
        ) : null}
        <label className="student-field-label" htmlFor="join-class-code">Mã lớp</label>
        <Input
          id="join-class-code"
          placeholder="Ví dụ: MMT001"
          size="large"
          value={classCode}
          onChange={(e) => {
            setClassCode(e.target.value.toUpperCase());
            if (joinError) setJoinError('');
          }}
          onPressEnter={handleJoinClass}
          maxLength={10}
          status={joinError ? 'error' : ''}
          style={{
            textTransform: 'uppercase',
            letterSpacing: 3,
            fontWeight: 700,
            textAlign: 'center',
          }}
        />
      </Modal>

      <Drawer
        title={
          selectedClass ? (
            <div>
              <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                Đề thi lớp: {selectedClass.name}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 400, marginTop: 2 }}>
                Mã lớp: {selectedClass.class_code} · {selectedClass.subject?.name || 'Môn học'}
              </div>
            </div>
          ) : (
            'Đề thi lớp học'
          )
        }
        size="min(760px, 100vw)"
        open={Boolean(selectedClass)}
        onClose={() => setSelectedClass(null)}
      >
        {examsError ? (
          <div
            className="soft-banner soft-banner--red"
            style={{
              marginBottom: 14,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <span>{examsError}</span>
            <Button size="small" onClick={() => selectedClass && handleOpenExams(selectedClass)}>
              Thử lại
            </Button>
          </div>
        ) : null}

        <RecordTable
          className="app-table"
          dataSource={exams}
          columns={examColumns}
          rowKey="id"
          loading={examsLoading}
          pagination={false}
          scroll={{ x: 'max-content' }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Lớp học này chưa có bài thi nào được giao."
              />
            ),
          }}
        />
      </Drawer>
    </div>
  );
}
