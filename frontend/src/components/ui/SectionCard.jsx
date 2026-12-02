import { Card } from 'antd';

export default function SectionCard({ icon, title, children, className = '', ...props }) {
  return (
    <Card variant="borderless" className={`app-card section-card ${className}`}
      title={<div className="section-card-title">{icon && <span aria-hidden="true">{icon}</span>}{title}</div>}
      {...props}>
      {children}
    </Card>
  );
}
