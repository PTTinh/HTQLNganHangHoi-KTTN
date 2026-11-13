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
    <div
      className="page-header"
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 16,
        marginBottom: 20,
        flexWrap: 'wrap',
        ...style,
      }}
    >
      <div style={{ minWidth: 0 }}>
        {backText && onBack && (
          <button
            type="button"
            onClick={onBack}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'none',
              border: 'none',
              padding: 0,
              marginBottom: 6,
              fontSize: 12,
              fontWeight: 500,
              color: '#64748b',
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            <ArrowLeftOutlined style={{ fontSize: 11 }} />
            <span>{backText}</span>
          </button>
        )}
        <h1
          style={{
            margin: 0,
            fontSize: 22,
            fontWeight: 700,
            lineHeight: 1.3,
            color: '#0f172a',
            letterSpacing: '-0.015em',
          }}
        >
          {title}
        </h1>
        {subtitle && (
          <p
            style={{
              margin: '4px 0 0',
              fontSize: 13,
              color: '#64748b',
              lineHeight: 1.45,
            }}
          >
            {subtitle}
          </p>
        )}
      </div>

      {extra && (
        <div className="page-header-actions" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {extra}
        </div>
      )}
    </div>
  );
}
