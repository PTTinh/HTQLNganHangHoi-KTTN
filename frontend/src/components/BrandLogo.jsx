import React from 'react';

export function ExamCapSvg({ size = 34, color = '#2269eb', accent = '#60a5fa' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path d="M20 6L3 14.5L20 23L37 14.5L20 6Z" fill={accent} />
      <path d="M9.5 19.8V27.6C9.5 30.8 14.2 33.5 20 33.5C25.8 33.5 30.5 30.8 30.5 27.6V19.8L20 25L9.5 19.8Z" fill={color} />
      <path d="M33.5 16.5V27" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="33.5" cy="28.2" r="2.2" fill={accent} />
    </svg>
  );
}

export default function BrandLogo({ dark = false, collapsed = false, showTagline = true, size = 'md' }) {
  const isLg = size === 'lg';
  const examColor = dark ? '#ffffff' : '#10223d';
  const systemColor = dark ? '#60a5fa' : '#2269eb';
  const taglineColor = dark ? 'rgba(203, 213, 225, 0.78)' : '#64748b';
  const capColor = dark ? '#2269eb' : '#2269eb';
  const capAccent = dark ? '#60a5fa' : '#3b82f6';

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: isLg ? 12 : 10, minWidth: 0 }}>
      <ExamCapSvg size={isLg ? 40 : 34} color={capColor} accent={capAccent} />
      {!collapsed && (
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15, minWidth: 0 }}>
          <div
            style={{
              fontSize: isLg ? 19 : 15.5,
              fontWeight: 800,
              letterSpacing: '0.02em',
              whiteSpace: 'nowrap',
            }}
          >
            <span style={{ color: examColor }}>EXAM </span>
            <span style={{ color: systemColor }}>SYSTEM</span>
          </div>
          {showTagline && (
            <span
              style={{
                fontSize: isLg ? 12 : 10.5,
                fontWeight: 500,
                color: taglineColor,
                marginTop: 2,
                whiteSpace: 'nowrap',
              }}
            >
              Tri thức tạo nên tương lai
            </span>
          )}
        </div>
      )}
    </div>
  );
}
