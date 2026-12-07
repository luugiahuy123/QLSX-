import type React from "react";
import { useCallback, useState } from "react";

export interface TableContextMenuState<T> {
  open: boolean;
  x: number;
  y: number;
  record: T | null;
}

export function useTableContextMenu<T>() {
  const [menuState, setMenuState] = useState<TableContextMenuState<T>>({
    open: false,
    x: 0,
    y: 0,
    record: null,
  });

  const openMenu = useCallback(
    (event: React.MouseEvent<HTMLElement>, record: T) => {
      event.preventDefault();
      event.stopPropagation();
      setMenuState({
        open: true,
        x: event.clientX,
        y: event.clientY,
        record,
      });
    },
    [],
  );

  const closeMenu = useCallback(() => {
    setMenuState((prev) =>
      prev.open ? { open: false, x: 0, y: 0, record: null } : prev,
    );
  }, []);

  const getRowProps = useCallback(
    (record: T) => ({
      onContextMenu: (event: React.MouseEvent<HTMLElement>) =>
        openMenu(event, record),
      className:
        menuState.open && menuState.record === record
          ? "vg-context-row vg-row-context-active"
          : "vg-context-row",
    }),
    [menuState.open, menuState.record, openMenu],
  );

  return {
    menuState,
    openMenu,
    closeMenu,
    getRowProps,
  };
}
