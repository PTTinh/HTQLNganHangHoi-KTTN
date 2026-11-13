import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { router } from './router';

export default function App() {
  return (
    <ConfigProvider
      locale={viVN}
      table={{ scroll: { x: 800 } }}
      theme={{
        token: {
          colorPrimary: '#2563eb',
          colorInfo: '#2563eb',
          colorSuccess: '#16a34a',
          colorWarning: '#d97706',
          colorError: '#dc2626',
          colorText: '#0f172a',
          colorTextSecondary: '#64748b',
          colorBgLayout: '#f8fafc',
          colorBgContainer: '#ffffff',
          colorBorder: '#e2e8f0',
          colorBorderSecondary: '#e2e8f0',
          borderRadius: 8,
          borderRadiusLG: 12,
          borderRadiusSM: 6,
          fontFamily: "'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        },
        components: {
          Button: {
            borderRadius: 8,
            controlHeight: 38,
            controlHeightLG: 44,
            fontWeight: 600,
          },
          Input: {
            borderRadius: 8,
            controlHeight: 40,
            controlHeightLG: 44,
          },
          Select: {
            borderRadius: 8,
            controlHeight: 40,
          },
          Card: {
            borderRadiusLG: 12,
          },
          Table: {
            headerBg: '#f8fafc',
            headerColor: '#64748b',
            headerSplitColor: 'transparent',
            borderColor: '#e2e8f0',
            rowHoverBg: '#f8fafc',
          },
          Modal: {
            borderRadiusLG: 12,
          },
          Drawer: {
            paddingLG: 24,
          },
        },
      }}
    >
      <RouterProvider router={router} />
    </ConfigProvider>
  );
}
