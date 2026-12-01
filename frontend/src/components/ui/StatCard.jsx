import React from 'react';
import { RightOutlined } from '@ant-design/icons';
import IconTile from './IconTile';

export default function StatCard({
  icon,
  tone = 'blue',
  value,
  label,
  sub,
  onClick,
  extra,
}) {
  return (
    <div
      className={`kpi-card${onClick ? ' kpi-card--clickable' : ''}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <IconTile tone={tone}>{icon}</IconTile>
      <div className="kpi-body">
        <div className="kpi-label">{label}</div>
        <div className="kpi-value">{value}</div>
        {sub ? <div className="kpi-sub">{sub}</div> : null}
      </div>
      {extra ? <div style={{ flexShrink: 0 }}>{extra}</div> : onClick ? <RightOutlined className="kpi-chevron" aria-hidden="true" /> : null}
    </div>
  );
}
