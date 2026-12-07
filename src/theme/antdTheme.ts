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
    borderRadius: 8,
    borderRadiusLG: 14,
    fontFamily: tokens.font.family,
    fontSize: 13.5,
  },
  components: {
    Layout: {
      siderBg: tokens.color.bgSidebar,
      headerBg: tokens.color.bgSurface,
      bodyBg: tokens.color.bgPage,
      triggerBg: "#093d4f",
    },
    Menu: {
      darkItemBg: tokens.color.bgSidebar,
      darkSubMenuItemBg: "#0b465a",
      darkItemSelectedBg: tokens.color.primary,
      darkItemSelectedColor: "#ffffff",
      darkItemColor: "#cbd5e1",
      darkItemHoverColor: "#ffffff",
    },
    Table: {
      headerBg: "#eef6f9",
      headerColor: "#0b4a60",
      headerSplitColor: "rgba(14, 100, 129, 0.14)",
      rowHoverBg: "#eef7fa",
      borderColor: "#e2edf2",
      cellPaddingBlock: 11,
      cellPaddingInline: 14,
      headerBorderRadius: 10,
    },
    Card: {
      borderRadiusLG: 14,
      paddingLG: 18,
      headerFontSize: 15,
      headerFontSizeSM: 14,
    },
    Button: {
      borderRadius: 8,
      controlHeight: 36,
    },
    Input: {
      borderRadius: 8,
      controlHeight: 36,
    },
    Select: {
      borderRadius: 8,
      controlHeight: 36,
    },
    DatePicker: {
      borderRadius: 8,
      controlHeight: 36,
    },
    Pagination: {
      itemActiveBg: tokens.color.primary,
      borderRadius: 8,
    },
    Modal: {
      borderRadiusLG: 14,
    },
    Tabs: {
      inkBarColor: tokens.color.primary,
      itemSelectedColor: tokens.color.primary,
      itemHoverColor: tokens.color.primaryHover,
    },
  },
};
