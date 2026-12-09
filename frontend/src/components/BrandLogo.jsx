export const BRAND_NAME = 'Ngân hàng câu hỏi & Kiểm tra trắc nghiệm';

export function BrandMark({ size = 40 }) {
  return <img className="brand-logo-mark" src="/brand-book.png" width={size} height={size} alt="" />;
}

export default function BrandLogo({ dark = false, collapsed = false, role }) {
  return (
    <span className={dark ? 'brand-logo brand-logo--dark' : 'brand-logo'} role={collapsed ? 'img' : undefined} aria-label={collapsed ? BRAND_NAME : undefined}>
      <BrandMark />
      {!collapsed && (
        <span className="brand-logo-type">
          <span className="brand-logo-name">Ngân hàng câu hỏi &amp;<br />Kiểm tra trắc nghiệm</span>
          {role && <span className="brand-logo-description">{role}</span>}
        </span>
      )}
    </span>
  );
}
