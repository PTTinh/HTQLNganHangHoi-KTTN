import { theme } from 'antd';

const antdTheme = {
  token: {
    colorPrimary: '#2653ad',
    fontSize: 14,
    controlHeight: 44,
    colorInfo: '#2653ad',
    colorLink: '#2653ad',
    colorSuccess: '#18724f',
    colorWarning: '#9a590b',
    colorError: '#bd3934',
    colorText: '#172d42',
    colorTextSecondary: '#445769',
    colorTextTertiary: '#566574',
    colorTextPlaceholder: '#566574',
    colorTextDisabled: '#566574',
    colorBgLayout: '#f6f5f1',
    colorBgContainer: '#ffffff',
    colorBgElevated: '#ffffff',
    colorBorder: '#d9dcd8',
    colorBorderSecondary: '#e8eae5',
    borderRadius: 10,
    borderRadiusLG: 14,
    borderRadiusSM: 8,
    fontFamily: "'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  components: {
    Alert: {
      colorSuccess: 'var(--success)',
      colorSuccessBg: 'var(--success-soft)',
      colorSuccessBorder: 'var(--success-border)',
    },
    Button: {
      borderRadius: 10,
      borderRadiusLG: 10,
      borderRadiusSM: 8,
      controlHeight: 44,
      controlHeightLG: 44,
      fontWeight: 600,
    },
    Input: {
      borderRadius: 10,
      controlHeight: 44,
      controlHeightLG: 44,
      activeBorderColor: '#2653ad',
      hoverBorderColor: '#60a5fa',
    },
    Select: {
      borderRadius: 10,
      controlHeight: 44,
    },
    Card: {
      borderRadiusLG: 14,
      headerBg: 'transparent',
    },
    Table: {
      headerBg: '#f2f3ef',
      headerColor: '#526581',
      headerSplitColor: 'transparent',
      borderColor: '#e9eef5',
      rowHoverBg: '#f2f5fa',
    },
    Tabs: {
      inkBarColor: '#2653ad',
      itemActiveColor: '#2653ad',
      itemSelectedColor: '#2653ad',
      itemHoverColor: '#193e8a',
    },
    Pagination: {
      borderRadius: 8,
      itemActiveBg: '#ebf0fb',
    },
    Modal: {
      borderRadiusLG: 14,
    },
    Drawer: {
      paddingLG: 24,
    },
  },
};

export default antdTheme;

export const darkAntdTheme = {
  algorithm: theme.darkAlgorithm,
  token: {
    ...antdTheme.token,
    colorPrimary: '#91b6ff',
    colorInfo: '#91b6ff',
    colorLink: '#91b6ff',
    colorSuccess: '#79d6ac',
    colorWarning: '#f5c36f',
    colorError: '#ffa6a1',
    colorText: '#edf3fa',
    colorTextSecondary: '#c2d0df',
    colorTextTertiary: '#a6b9cd',
    colorTextPlaceholder: '#a6b9cd',
    colorTextDisabled: '#8294a8',
    colorTextLightSolid: '#102033',
    colorBgBase: '#101a27',
    colorBgLayout: '#101a27',
    colorBgContainer: '#172638',
    colorBgElevated: '#1e3045',
    colorBorder: '#526b85',
    colorBorderSecondary: '#344a62',
    colorPrimaryBg: '#203c60',
    colorPrimaryBgHover: '#2a4972',
    colorBgTextHover: '#243a52',
  },
  components: {
    ...antdTheme.components,
    Input: {
      ...antdTheme.components.Input,
      activeBorderColor: '#91b6ff',
      hoverBorderColor: '#91b6ff',
    },
    Table: {
      ...antdTheme.components.Table,
      headerBg: '#1e3045',
      headerColor: '#c2d0df',
      borderColor: '#344a62',
      rowHoverBg: '#243a52',
    },
    Tabs: {
      inkBarColor: '#91b6ff',
      itemActiveColor: '#91b6ff',
      itemSelectedColor: '#91b6ff',
      itemHoverColor: '#bdd4ff',
    },
    Pagination: {
      ...antdTheme.components.Pagination,
      itemActiveBg: '#203c60',
    },
  },
};
