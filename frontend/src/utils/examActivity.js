export const activityLabel = (type) => ({
  tab_switch: 'Trang thi chuyển sang nền', exit_fullscreen: 'Thoát toàn màn hình',
  window_blur: 'Mất tiêu điểm', viewport_reduced: 'Vùng hiển thị thu nhỏ',
  copy_paste: 'Thao tác clipboard trong đề',
}[type] || type);

export const decisionLabel = (type) => ({
  needs_review: 'Cần giám thị xem xét', time_added: 'Được cộng giờ', reminder: 'Nhắc nhở riêng',
  submitted: 'Đã nộp bài', auto_submitted: 'Hệ thống tự nộp', violated: 'Đình chỉ',
  force_submit: 'Giám thị kết thúc lượt', collected: 'Giáo viên thu bài', suspended: 'Đình chỉ do vi phạm',
  continue: 'Cho tiếp tục thi', collect: 'Đình chỉ do vi phạm', transfer_requested: 'Yêu cầu chuyển máy',
  approve_transfer: 'Duyệt chuyển máy', reject_transfer: 'Từ chối chuyển máy',
  explanation: 'Giải trình', cancelled: 'Đã hủy lượt để thi lại',
}[type] || type);

// A departure ends only when the room is visible, focused and back in the
// required fullscreen state. Different browser events can describe the same exit.
export function createDepartureTracker() {
  let away = false;
  return {
    leave() {
      if (away) return false;
      away = true;
      return true;
    },
    returned(ready) {
      if (ready) away = false;
    },
  };
}

export function watchReducedViewport(report, win = window, doc = document) {
  const baselines = new Map();
  let timer;
  let reported = false;
  const sample = () => {
    win.clearTimeout(timer);
    if (doc.hidden || doc.activeElement?.closest('textarea,input:not([type=radio]):not([type=checkbox]),[contenteditable=true]')
      || (win.visualViewport && Math.abs(win.visualViewport.scale - 1) > 0.05)) return;
    const orientation = win.screen.orientation?.type ?? win.orientation ?? 'default';
    const width = doc.documentElement.clientWidth;
    const height = doc.documentElement.clientHeight;
    const base = baselines.get(orientation) || { width, height };
    baselines.set(orientation, { width: Math.max(width, base.width), height: Math.max(height, base.height) });
    if (width >= base.width * 0.7 && height >= base.height * 0.65) {
      reported = false;
      return;
    }
    if (!reported) timer = win.setTimeout(() => {
      if (doc.hidden || doc.activeElement?.closest('textarea,input:not([type=radio]):not([type=checkbox]),[contenteditable=true]')) return;
      reported = true;
      report();
    }, 4000);
  };
  sample();
  win.addEventListener('resize', sample);
  win.visualViewport?.addEventListener('resize', sample);
  doc.addEventListener('visibilitychange', sample);
  return () => {
    win.clearTimeout(timer);
    win.removeEventListener('resize', sample);
    win.visualViewport?.removeEventListener('resize', sample);
    doc.removeEventListener('visibilitychange', sample);
  };
}
