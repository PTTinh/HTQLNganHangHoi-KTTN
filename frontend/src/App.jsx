import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { router } from './router';
import { getPageTitle } from './utils/pageTitle';
import antdTheme, { darkAntdTheme } from './theme/antdTheme';
import { useColorMode } from './theme/colorMode';
import { BRAND_NAME } from './components/BrandLogo';

function AppConfig({ children }) {
  const mode = useColorMode((state) => state.theme);
  return (
    <ConfigProvider
      locale={viVN}
      table={{ scroll: { x: 800 } }}
      theme={mode === 'dark' ? darkAntdTheme : antdTheme}
    >
      {children}
    </ConfigProvider>
  );
}

// Static Ant Design messages, notifications and confirmations use a separate root.
ConfigProvider.config({ holderRender: (children) => <AppConfig>{children}</AppConfig> });

export default function App() {
  useEffect(() => {
    const updateTitle = ({ location }) => {
      document.title = `${getPageTitle(location.pathname, location.search)} · ${BRAND_NAME}`;
    };
    updateTitle(router.state);
    return router.subscribe(updateTitle);
  }, []);

  return (
    <AppConfig>
      <RouterProvider router={router} />
    </AppConfig>
  );
}
