import { useRef, useState } from 'react';
import { Button, Dropdown } from 'antd';
import { DesktopOutlined, MoonOutlined, SunOutlined } from '@ant-design/icons';
import { useColorMode } from '../theme/colorMode';

const options = [
  { key: 'system', label: 'Theo hệ thống', icon: <DesktopOutlined aria-hidden="true" /> },
  { key: 'light', label: 'Sáng', icon: <SunOutlined aria-hidden="true" /> },
  { key: 'dark', label: 'Tối', icon: <MoonOutlined aria-hidden="true" /> },
];

export default function ColorModeControl({ iconOnly = false }) {
  const preference = useColorMode((state) => state.preference);
  const theme = useColorMode((state) => state.theme);
  const setPreference = useColorMode((state) => state.setPreference);
  const triggerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const selected = options.find(({ key }) => key === preference);
  const displayIcon = iconOnly ? options.find(({ key }) => key === theme).icon : selected.icon;

  return (
    <Dropdown
      autoFocus
      open={open}
      onOpenChange={setOpen}
      trigger={['click']}
      placement="bottomRight"
      classNames={{ menu: 'color-mode-menu' }}
      menu={{
        items: options.map((option) => ({
          ...option,
          role: 'menuitemradio',
          'aria-checked': option.key === preference,
        })),
        selectable: true,
        selectedKeys: [preference],
        onClick: ({ key }) => {
          setPreference(key);
          setOpen(false);
          requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
        },
      }}
    >
      <Button
        ref={triggerRef}
        className="color-mode-control"
        icon={displayIcon}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Giao diện · ${selected.label}`}
        title={`Giao diện · ${selected.label}`}
      >
        {!iconOnly && <span className="color-mode-label">Giao diện</span>}
      </Button>
    </Dropdown>
  );
}
