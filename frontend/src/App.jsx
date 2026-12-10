import { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { router } from './router';
import { getPageTitle } from './utils/pageTitle';
import antdTheme, { darkAntdTheme } from './theme/antdTheme';
import { useColorMode } from './theme/colorMode';
import { BRAND_NAME } from './components/BrandLogo';
import useMediaQuery from './hooks/useMediaQuery';

const withoutMotion = (config) => ({ ...config, token: { ...config.token, motion: false } });
const reducedMotionThemes = { light: withoutMotion(antdTheme), dark: withoutMotion(darkAntdTheme) };
const themes = { light: antdTheme, dark: darkAntdTheme };

function AppConfig({ children }) {
  const mode = useColorMode((state) => state.theme);
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  return (
    <ConfigProvider
      locale={viVN}
      table={{ scroll: { x: 800 } }}
      wave={{ disabled: reduceMotion }}
      theme={(reduceMotion ? reducedMotionThemes : themes)[mode]}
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
