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
          colorPrimary: '#2269eb',
          colorInfo: '#2269eb',
          colorLink: '#2269eb',
          colorSuccess: '#16a34a',
          colorWarning: '#d97706',
          colorError: '#dc2626',
          colorText: '#10223d',
          colorTextSecondary: '#526581',
          colorTextTertiary: '#64748b',
          colorBgLayout: '#f5f7fb',
          colorBgContainer: '#ffffff',
          colorBgElevated: '#ffffff',
          colorBorder: '#e2e8f0',
          colorBorderSecondary: '#eef2f7',
          borderRadius: 10,
          borderRadiusLG: 14,
          borderRadiusSM: 8,
          fontFamily: "'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        },
        components: {
          Button: {
            borderRadius: 10,
            borderRadiusLG: 10,
            borderRadiusSM: 8,
            controlHeight: 38,
            controlHeightLG: 44,
            fontWeight: 600,
          },
          Input: {
            borderRadius: 10,
            controlHeight: 40,
            controlHeightLG: 44,
            activeBorderColor: '#2269eb',
            hoverBorderColor: '#60a5fa',
          },
          Select: {
            borderRadius: 10,
            controlHeight: 40,
          },
          Card: {
            borderRadiusLG: 14,
            headerBg: 'transparent',
          },
          Table: {
            headerBg: '#f8fafc',
            headerColor: '#526581',
            headerSplitColor: 'transparent',
            borderColor: '#e9eef5',
            rowHoverBg: '#f8fbff',
          },
          Tabs: {
            inkBarColor: '#2269eb',
            itemActiveColor: '#2269eb',
            itemSelectedColor: '#2269eb',
            itemHoverColor: '#1a56cc',
          },
          Pagination: {
            borderRadius: 8,
            itemActiveBg: '#2269eb',
          },
          Modal: {
            borderRadiusLG: 14,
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
