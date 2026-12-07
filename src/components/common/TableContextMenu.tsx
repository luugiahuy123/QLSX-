import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Modal } from "antd";
import type { TableContextMenuState } from "@/hooks/useTableContextMenu";

export interface ContextMenuActionItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  dividerBefore?: boolean;
  confirm?: {
    title: string;
    content?: string;
    okText?: string;
    cancelText?: string;
  };
  onClick: () => void | Promise<void>;
}

interface TableContextMenuProps<T> {
  state: TableContextMenuState<T>;
  onClose: () => void;
  items: (record: T) => ContextMenuActionItem[];
}

export function TableContextMenu<T>({
  state,
  onClose,
  items,
}: TableContextMenuProps<T>): React.ReactElement | null {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({
    left: state.x,
    top: state.y,
  });

  const actionItems =
    state.open && state.record ? items(state.record) : [];

  useLayoutEffect(() => {
    if (!state.open || actionItems.length === 0) return;
    const el = menuRef.current;
    if (!el) {
      setPos({ left: state.x, top: state.y });
      return;
    }

    const rect = el.getBoundingClientRect();
    const pad = 10;
    const maxLeft = Math.max(pad, window.innerWidth - rect.width - pad);
    const maxTop = Math.max(pad, window.innerHeight - rect.height - pad);
    setPos({
      left: Math.min(Math.max(pad, state.x), maxLeft),
      top: Math.min(Math.max(pad, state.y), maxTop),
    });
  }, [state.open, state.x, state.y, actionItems.length]);

  useEffect(() => {
    if (!state.open) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    const handleScrollOrResize = () => {
      onClose();
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);

    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [state.open, onClose]);

  if (!state.open || !state.record || actionItems.length === 0) {
    return null;
  }

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      className="vg-context-menu"
      style={{ left: pos.left, top: pos.top }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {actionItems.map((item) => {
        const handleClick = () => {
          if (item.disabled) return;
          onClose();
          if (item.confirm) {
            Modal.confirm({
              title: item.confirm.title,
              content: item.confirm.content,
              okText: item.confirm.okText ?? "Xoá",
              cancelText: item.confirm.cancelText ?? "Huỷ",
              okButtonProps: { danger: true },
              centered: true,
              onOk: item.onClick,
            });
            return;
          }
          void item.onClick();
        };

        const cls = [
          "vg-context-menu-item",
          item.danger ? "vg-context-menu-item--danger" : "",
          item.disabled ? "vg-context-menu-item--disabled" : "",
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <React.Fragment key={item.key}>
            {item.dividerBefore && <div className="vg-context-menu-divider" />}
            <button
              type="button"
              role="menuitem"
              className={cls}
              disabled={item.disabled}
              onClick={handleClick}
            >
              {item.icon && (
                <span className="vg-context-menu-icon">{item.icon}</span>
              )}
              <span>{item.label}</span>
            </button>
          </React.Fragment>
        );
      })}
    </div>,
    document.body,
  );
}
