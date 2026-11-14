export default function NoticeBanner({ tone = 'blue', icon, title, children, action }) {
  return (
    <div className={`soft-banner soft-banner--${tone}`} role={tone === 'red' ? 'alert' : 'status'}>
      <div className="soft-banner-content">
        {icon && <span className="soft-banner-icon" aria-hidden="true">{icon}</span>}
        <div><div className="notice-title">{title}</div>{children && <div className="notice-description">{children}</div>}</div>
      </div>
      {action}
    </div>
  );
}
