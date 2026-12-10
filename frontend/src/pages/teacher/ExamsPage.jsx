import RecordActions from '../../components/ui/RecordActions';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Pagination,
  Spin,
  Button,
  Space,
  Input,
  message,
  Modal,
  Drawer,
  Descriptions,
  Empty,
  Select,
} from 'antd';
import {
  MoreOutlined,
  CheckOutlined,
  ExclamationCircleOutlined,
  LockOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import api from '../../api/client';
import MathContent from '../../components/MathContent';
import PageHeader from '../../components/PageHeader';
import useDebouncedValue from '../../hooks/useDebouncedValue';

const STATUS_META = {
  published: { label: 'Đang phát hành', cls: 'app-pill--green' },
  draft: { label: 'Bản nháp', cls: 'app-pill--slate' },
  closed: { label: 'Đã đóng', cls: 'app-pill--red' },
};

const DIFFICULTY_LABELS = {
  remember: 'Nhận biết',
  understand: 'Thông hiểu',
  apply: 'Vận dụng',
  high_apply: 'Vận dụng cao',
};

const FILTER_OPTIONS = [
  { key: '', label: 'Tất cả' },
  { key: 'published', label: 'Đang mở' },
  { key: 'draft', label: 'Bản nháp' },
  { key: 'closed', label: 'Đã đóng' },
];

export default function ExamsPage() {
  const [exams, setExams] = useState([]);
  const [examCounts, setExamCounts] = useState(null);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const examRequest = useRef(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [previewExam, setPreviewExam] = useState(null);
  const [previewLoadingId, setPreviewLoadingId] = useState(null);
  const [mutatingId, setMutatingId] = useState(null);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const reports = params.get('tab') === 'reports';

  const handlePreview = async (id) => {
    setPreviewLoadingId(id);
    try {
      const res = await api.get(`/teacher/exams/${id}/preview`);
      setPreviewExam(res.data);
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể xem trước đề thi.');
    } finally {
      setPreviewLoadingId(null);
    }
  };

  const fetchExams = useCallback(
    async (page = 1) => {
      examRequest.current?.abort();
      const request = new AbortController();
      examRequest.current = request;
      setLoading(true);
      setErrorMsg('');
      try {
        const res = await api.get('/teacher/exams', {
          signal: request.signal,
          params: {
            page,
            per_page: 10,
            search: debouncedSearch || undefined,
            status: statusFilter || undefined,
          },
        });
        if (request.signal.aborted) return;
        const now = Date.now();
        setExams((res.data.data || []).map(exam => ({ ...exam, scheduled: exam.status === 'published' && Date.parse(exam.start_time) > now })));
        setPagination({ current: res.data.current_page, pageSize: 10, total: res.data.total });
      } catch (err) {
        if (!request.signal.aborted) {
          const msg = err.response?.data?.message || 'Không thể tải danh sách đề thi.';
          setErrorMsg(msg);
          message.error(msg);
        }
      } finally {
        if (!request.signal.aborted) setLoading(false);
      }
    },
    [debouncedSearch, statusFilter]
  );

  useEffect(() => {
    const load = setTimeout(() => {
      fetchExams();
    }, 0);
    return () => { clearTimeout(load); examRequest.current?.abort(); };
  }, [fetchExams]);

  const handlePublish = async (id) => {
    setMutatingId(id);
    try {
      await api.post(`/teacher/exams/${id}/publish`);
      message.success('Đã phát hành đề thi!');
      fetchExams(pagination.current);
      void refreshCounts();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể phát hành đề thi.');
    } finally {
      setMutatingId(null);
    }
  };

  const handleClose = async (id) => {
    setMutatingId(id);
    try {
      await api.post(`/teacher/exams/${id}/close`);
      message.success('Đã đóng đề thi!');
      fetchExams(pagination.current);
      void refreshCounts();
    } catch {
      message.error('Thao tác thất bại.');
    } finally {
      setMutatingId(null);
    }
  };

  const handleDelete = async (id) => {
    setMutatingId(id);
    try {
      await api.delete(`/teacher/exams/${id}`);
      message.success('Đã xóa kỳ thi.');
      fetchExams(pagination.current);
      void refreshCounts();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể xóa kỳ thi.');
    } finally {
      setMutatingId(null);
    }
  };

  const handleDuplicate = async (id) => {
    setMutatingId(id);
    try {
      const res = await api.post(`/teacher/exams/${id}/duplicate`);
      message.success(res.data.message);
      fetchExams(pagination.current);
      void refreshCounts();
    } catch (err) {
      message.error(err.response?.data?.message || 'Không thể nhân bản đề thi.');
    } finally {
      setMutatingId(null);
    }
  };

  const refreshCounts = useCallback(async () => {
    const counts = await Promise.allSettled(['published', 'draft', 'closed'].map(status =>
      api.get('/teacher/exams', { params: { status, per_page: 1 } })
    ));
    setExamCounts(counts.map(result => result.status === 'fulfilled' ? result.value.data.total : null));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => { void refreshCounts(); }, 0);
    return () => clearTimeout(timer);
  }, [refreshCounts]);

  return (
    <div className={`teacher-page teacher-exams${previewExam ? ' has-sidepanel' : ''}`}>
      <PageHeader
        title={reports ? "Báo cáo & Giám sát" : "Quản lý đề thi"}
        subtitle={reports ? "Chọn kỳ thi để xem báo cáo hoặc giám sát." : "Phát hành, đóng, xem thử và theo dõi kỳ thi."}
        extra={
          <Space wrap>
            <Button
              icon={<ReloadOutlined />}
              loading={loading}
              onClick={() => { void fetchExams(pagination.current); void refreshCounts(); }}
            >
              Làm mới
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate('/teacher/exams/create')}
            >
              Tạo kỳ thi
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
          <Button size="small" onClick={() => fetchExams(1)}>
            Thử lại
          </Button>
        </div>
      )}

      {!reports && <dl className="kttn-exam-totals">
        {[
          ['Tổng số kỳ thi', examCounts?.every(value => Number.isFinite(value)) ? examCounts.reduce((sum, value) => sum + value, 0) : null],
          ['Đã phát hành', examCounts?.[0]], ['Bản nháp', examCounts?.[1]], ['Đã đóng', examCounts?.[2]],
        ].map(([label, value]) => <div key={label} className="app-card"><dt>{label}</dt><dd>{value ?? '—'}</dd></div>)}
      </dl>}
      <section className="app-card kttn-list-card" aria-label="Danh sách kỳ thi">
        <div className="kttn-filter-card kttn-exam-filter">
          <div><label htmlFor="teacher-exam-search">Tìm kỳ thi</label>
            <Input id="teacher-exam-search" placeholder="Tên kỳ thi hoặc mã phòng" prefix={<SearchOutlined />}
              value={search} onChange={event => setSearch(event.target.value)} allowClear />
          </div>
          <Button className="mobile-filter-toggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>Bộ lọc ({Number(Boolean(statusFilter))})</Button>
          <div className={'record-filter-fields' + (filtersOpen ? ' is-open' : '')}><div><label htmlFor="teacher-exam-status">Trạng thái</label>
            <Select id="teacher-exam-status" value={statusFilter} onChange={setStatusFilter}
              options={FILTER_OPTIONS.map(({ key, label }) => ({ value: key, label: key ? label : 'Tất cả trạng thái' }))} />
          </div>
          <Button onClick={() => setStatusFilter('')}>Xóa bộ lọc</Button>
          </div>
        </div>
        <Spin spinning={loading}>
          {exams.map(exam => {
            const status = exam.scheduled ? { label: 'Đã lên lịch', cls: 'app-pill--blue' } : STATUS_META[exam.status];
            const date = value => value ? new Date(value).toLocaleString('vi-VN', { hour12: false, dateStyle: 'short', timeStyle: 'short' }) : '—';
            return <article className="kttn-list-record" key={exam.id}>
              <header><div className="kttn-list-heading"><h2>{exam.title}</h2>
                {status && <span className={'app-pill ' + status.cls}><span className="app-pill-dot" />{status.label}</span>}
              </div>
              <div className="kttn-exam-facts">
                <span>Mã phòng <code>{exam.exam_code}</code></span><span>{exam.subject?.name}</span>
                <span>{exam.classrooms?.map(classroom => classroom.name).join(', ') || (exam.classrooms_count ? exam.classrooms_count + ' lớp được giao' : 'Chưa giao lớp')}</span>
                <span>{date(exam.start_time)} → {date(exam.end_time)}</span>
                <span>{exam.duration_minutes} phút · {exam.exam_type === 'fixed' ? (exam.exam_questions_count ?? 0) + ' câu · Đề cố định' : 'Ma trận'}</span>
                {exam.has_password && <span><LockOutlined /> Có mật khẩu</span>}
                <span>Lượt hợp lệ {exam.valid_attempts_count ?? 0}</span>
              </div></header>
              <div className="record-heading record-exam-actions">
                <Button type="primary" onClick={() => {
                  if (exam.status === 'draft' || exam.scheduled) navigate('/teacher/exams/' + exam.id + '/edit');
                  else navigate('/teacher/exams/' + exam.id + '/report' + (exam.status === 'published' ? '?tab=4' : ''));
                }}>
                  {exam.status === 'draft' ? 'Tiếp tục soạn' : exam.scheduled ? 'Xem cấu hình' : exam.status === 'published' ? 'Giám sát' : 'Xem báo cáo'}
                </Button>
                <RecordActions trigger={['click']} menu={{ items: [
                  { key: 'preview', label: 'Xem thử', disabled: previewLoadingId === exam.id, onClick: () => handlePreview(exam.id) },
                  { key: 'edit', label: 'Chỉnh sửa', onClick: () => navigate('/teacher/exams/' + exam.id + '/edit') },
                  { key: 'duplicate', label: 'Nhân bản đề thi', disabled: mutatingId === exam.id, onClick: () => handleDuplicate(exam.id) },
                  { key: 'report', label: 'Xem báo cáo', onClick: () => navigate('/teacher/exams/' + exam.id + '/report') },
                  { type: 'divider' },
                  { key: 'status', label: exam.status === 'published' ? 'Đóng kỳ thi' : 'Phát hành kỳ thi',
                    disabled: mutatingId === exam.id,
                    onClick: () => Modal.confirm({
                      title: (exam.status === 'published' ? 'Đóng' : 'Phát hành') + ' kỳ thi “' + exam.title + '”?',
                      okText: exam.status === 'published' ? 'Đóng kỳ thi' : 'Phát hành', cancelText: 'Hủy',
                      onOk: () => exam.status === 'published' ? handleClose(exam.id) : handlePublish(exam.id),
                    }) },
                  ...(exam.attempts_count === 0 ? [{ key: 'delete', label: 'Xóa kỳ thi', danger: true,
                    disabled: mutatingId === exam.id, onClick: () => Modal.confirm({
                      title: 'Xóa kỳ thi “' + exam.title + '”?', okText: 'Xóa', cancelText: 'Hủy',
                      okButtonProps: { danger: true }, onOk: () => handleDelete(exam.id),
                    }) }] : []),
                ] }}>
                  <Button icon={<MoreOutlined />} aria-label={'Thao tác với ' + exam.title}>Thao tác</Button>
                </RecordActions>
              </div>
            </article>;
          })}
          {!loading && !errorMsg && !exams.length && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có đề thi nào phù hợp" />}
        </Spin>
        {pagination.total > pagination.pageSize && <Pagination className="kttn-pagination" {...pagination} showSizeChanger={false} onChange={fetchExams} />}
      </section>

      <Drawer
        rootClassName="teacher-docked-panel exam-preview-panel"
        getContainer={false}
        mask={false}
        title={`Xem thử đề thi: ${previewExam?.exam?.title || ''}`}
        open={Boolean(previewExam)}
        onClose={() => setPreviewExam(null)}
        size="min(520px, 100vw)"
        footer={[
          <Button key="close" type="primary" onClick={() => setPreviewExam(null)}>
            Đóng
          </Button>,
        ]}
      >
        {previewExam && (
          <div>
            <Descriptions
              bordered
              size="small"
              column={{ xs: 1, sm: 2 }}
              styles={{ label: { whiteSpace: 'nowrap', width: 112 } }}
              style={{ marginBottom: 18 }}
            >
              <Descriptions.Item label="Mã đề">
                <span className="classroom-code-pill">{previewExam.exam.exam_code}</span>
              </Descriptions.Item>
              <Descriptions.Item label="Thời lượng">
                {previewExam.exam.duration_minutes} phút
              </Descriptions.Item>
              <Descriptions.Item label="Tổng số câu">
                {previewExam.total_questions} câu
              </Descriptions.Item>
              <Descriptions.Item label="Thang điểm">
                {previewExam.exam.total_score_scale} điểm
              </Descriptions.Item>
              <Descriptions.Item label="Hình thức">
                <span
                  className={`app-pill ${
                    previewExam.exam.exam_type === 'fixed' ? 'app-pill--blue' : 'app-pill--purple'
                  }`}
                >
                  {previewExam.exam.exam_type === 'fixed' ? 'Đề cố định' : 'Đề ma trận'}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="Môn">{previewExam.exam.subject?.name}</Descriptions.Item>
            </Descriptions>

            <h3 className="teacher-panel-section-heading">Danh sách câu hỏi</h3>
            <div className="teacher-preview-questions">
              {previewExam.questions.map((q) => (
                <div
                  key={q.question_id || q.order}
                  style={{
                    padding: 16,
                    marginBottom: 14,
                    border: '1px solid var(--border-color)',
                    borderRadius: 12,
                    background: 'var(--bg-subtle)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                      marginBottom: 10,
                    }}
                  >
                    <strong style={{ color: 'var(--text-primary)' }}>
                      Câu {q.order} ({q.score} điểm)
                    </strong>
                    <Space size={6} wrap style={{ maxWidth: '100%' }}>
                      <span className="app-pill app-pill--blue">
                        {DIFFICULTY_LABELS[q.difficulty] || q.difficulty}
                      </span>
                      {q.category && <span className="app-pill app-pill--slate app-pill--wrap">{q.category}</span>}
                    </Space>
                  </div>

                  <div style={{ marginBottom: 10, color: 'var(--text-primary)', fontWeight: 500 }}>
                    <MathContent content={q.content} />
                  </div>

                  <div className="option-grid-2">
                    {q.options.map((opt) => (
                      <div
                        key={opt.id}
                        className={`option-mini-box ${opt.is_correct ? 'is-correct' : ''}`}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <strong>{opt.display_label}. </strong>
                          <MathContent content={opt.content} />
                        </div>
                        {opt.is_correct && <CheckOutlined style={{ flexShrink: 0, marginTop: 3 }} />}
                      </div>
                    ))}
                  </div>

                  {q.explanation && (
                    <div className="explanation-box">
                      <strong>Giải thích: </strong>
                      <MathContent content={q.explanation} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
