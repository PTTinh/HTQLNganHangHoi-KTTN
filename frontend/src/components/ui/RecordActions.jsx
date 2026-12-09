import { cloneElement, useCallback, useEffect, useId, useRef, useState } from 'react';
import { Button, Divider } from 'antd';

export default function RecordActions({ menu, children }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const positionFrameRef = useRef(null);
  const popoverRef = useRef(null);
  const menuId = useId();
  const title = children.props['aria-label'] || 'Thao tác';

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const popup = popoverRef.current;
    if (!trigger || !popup?.matches(':popover-open')) return;
    const rect = trigger.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= window.innerHeight || rect.right <= 0 || rect.left >= window.innerWidth) {
      popup.hidePopover();
      return;
    }
    const margin = 12;
    const gap = 6;
    const below = window.innerHeight - rect.bottom - margin - gap;
    const above = rect.top - margin - gap;
    const preferredHeight = Math.min(popup.scrollHeight, window.innerHeight - margin * 2);
    const placeAbove = below < preferredHeight && above > below;
    popup.style.maxHeight = Math.max(44, placeAbove ? above : below) + 'px';
    const height = popup.offsetHeight;
    const width = popup.offsetWidth;
    popup.style.left = Math.max(margin, Math.min(rect.right - width, window.innerWidth - width - margin)) + 'px';
    popup.style.top = Math.max(margin, placeAbove ? rect.top - height - gap : rect.bottom + gap) + 'px';
  }, []);

  useEffect(() => {
    if (!open) return;
    const reposition = event => {
      if (event.target instanceof Node && popoverRef.current?.contains(event.target)) return;
      cancelAnimationFrame(positionFrameRef.current);
      positionFrameRef.current = requestAnimationFrame(updatePosition);
    };
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    const observer = new ResizeObserver(updatePosition);
    observer.observe(triggerRef.current);
    return () => {
      cancelAnimationFrame(positionFrameRef.current);
      observer.disconnect();
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
    };
  }, [open, updatePosition]);

  return <span ref={triggerRef} className="record-action-menu">
    {cloneElement(children, { popoverTarget: menuId, 'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-controls': menuId })}
    <div ref={popoverRef} id={menuId} popover="auto" className="record-desktop-menu" role="menu" aria-label={title}
      onToggle={event => {
        const visible = (event.newState || event.nativeEvent.newState) === 'open';
        setOpen(visible);
        if (visible) {
          updatePosition();
          event.currentTarget.querySelector('button:not(:disabled)')?.focus();
        }
      }}
      onKeyDown={event => {
        const buttons = [...event.currentTarget.querySelectorAll('button:not(:disabled)')];
        const index = buttons.indexOf(document.activeElement);
        let next;
        switch (event.key) {
          case 'ArrowDown': next = (index + 1) % buttons.length; break;
          case 'ArrowUp': next = (index - 1 + buttons.length) % buttons.length; break;
          case 'Home': next = 0; break;
          case 'End': next = buttons.length - 1; break;
          default: return;
        }
        event.preventDefault();
        buttons[next]?.focus();
      }}>
      <div className="record-action-sheet">
        {menu.items.map((item, index) => item.type === 'divider' ? <Divider key={'divider-' + index} /> : (
          <Button key={item.key} type="text" block danger={item.danger} disabled={item.disabled} role="menuitem"
            icon={item.icon && <span aria-hidden="true">{item.icon}</span>}
            onClick={event => {
              popoverRef.current.hidePopover();
              item.onClick?.({ key: item.key, domEvent: event });
            }}>
            {item.label}
          </Button>
        ))}
      </div>
    </div>
  </span>;
}
