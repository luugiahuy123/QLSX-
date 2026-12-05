import type { ThemeConfig } from "antd";
import { tokens } from "./tokens";

export const antdTheme: ThemeConfig = {
  token: {
    colorPrimary: tokens.color.primary,
    colorLink: tokens.color.primary,
    colorLinkHover: tokens.color.primaryHover,
    colorSuccess: tokens.color.success,
    colorWarning: tokens.color.warning,
    colorError: tokens.color.error,
    colorInfo: tokens.color.info,
    colorBgLayout: tokens.color.bgPage,
    colorBgContainer: tokens.color.bgSurface,
    colorBorder: tokens.color.border,
    colorBorderSecondary: "#eaf1f4",
    colorText: tokens.color.textPrimary,
    colorTextSecondary: tokens.color.textSecondary,
    borderRadius: tokens.radius.md,
    borderRadiusLG: tokens.radius.lg,
    fontFamily: tokens.font.family,
    fontSize: 13.5,
  },
  components: {
    Layout: {
      siderBg: tokens.color.bgSidebar,
      headerBg: tokens.color.bgSurface,
      bodyBg: tokens.color.bgPage,
      triggerBg: "#0a141a",
    },
    Menu: {
      darkItemBg: tokens.color.bgSidebar,
      darkSubMenuItemBg: "#0a141a",
      darkItemSelectedBg: tokens.color.primary,
      darkItemSelectedColor: "#ffffff",
      darkItemColor: "#cbd5e1",
      darkItemHoverColor: "#ffffff",
    },
    Table: {
      headerBg: tokens.color.bgSubtle,
      headerColor: tokens.color.textPrimary,
      headerSplitColor: tokens.color.border,
      rowHoverBg: tokens.color.primarySoft,
      borderColor: tokens.color.border,
      cellPaddingBlock: 10,
      cellPaddingInline: 12,
    },
    Card: {
      borderRadiusLG: tokens.radius.lg,
      paddingLG: 18,
    },
    Button: {
      borderRadius: tokens.radius.md,
      controlHeight: 34,
    },
    Input: {
      borderRadius: tokens.radius.md,
      controlHeight: 34,
    },
    Select: {
      borderRadius: tokens.radius.md,
      controlHeight: 34,
    },
    DatePicker: {
      borderRadius: tokens.radius.md,
      controlHeight: 34,
    },
    Tabs: {
      inkBarColor: tokens.color.primary,
      itemSelectedColor: tokens.color.primary,
      itemHoverColor: tokens.color.primaryHover,
    },
  },
};
