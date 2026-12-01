import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { router } from './router';
import antdTheme from './theme/antdTheme';

export default function App() {
  return (
    <ConfigProvider
      locale={viVN}
      table={{ scroll: { x: 800 } }}
      theme={antdTheme}
    >
      <RouterProvider router={router} />
    </ConfigProvider>
  );
}
