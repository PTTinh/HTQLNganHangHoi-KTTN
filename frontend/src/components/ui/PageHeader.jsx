import React from 'react';
import { ArrowLeftOutlined } from '@ant-design/icons';

export default function PageHeader({
  title,
  subtitle,
  extra,
  backText,
  onBack,
  style,
}) {
  return (
    <div className="page-header" style={style}>
      <div className="page-header-main">
        {backText && onBack && (
          <button type="button" onClick={onBack} className="page-header-back">
            <ArrowLeftOutlined style={{ fontSize: 11 }} />
            <span>{backText}</span>
          </button>
        )}
        <h1 className="page-header-title">{title}</h1>
        {subtitle && <p className="page-header-subtitle">{subtitle}</p>}
      </div>

      {extra && <div className="page-header-actions">{extra}</div>}
    </div>
  );
}
