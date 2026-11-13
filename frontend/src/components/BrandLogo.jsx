import React from 'react';

export default function BrandLogo({ dark = false, collapsed = false }) {
  const strokeColor = dark ? '#ffffff' : '#2563eb';
  const fillBg = dark ? 'rgba(37, 99, 235, 0.18)' : '#eff6ff';
  const textColor = dark ? '#ffffff' : '#0f172a';

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: 8,
          background: fillBg,
          border: `1.5px solid ${dark ? 'rgba(96, 165, 250, 0.45)' : '#bfdbfe'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="4" y="3" width="16" height="18" rx="3" stroke={strokeColor} strokeWidth="2" />
          <path d="M8 8.5H16" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <path d="M8 12.5H16" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          <path d="M8 16.5H12.5" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
      {!collapsed && (
        <span
          style={{
            fontSize: 15,
            fontWeight: 700,
            color: textColor,
            letterSpacing: '-0.01em',
            whiteSpace: 'nowrap',
          }}
        >
          Thi Trắc Nghiệm
        </span>
      )}
    </div>
  );
}
