import React from "react";
import { Alert, Button, Space, Tag, Typography } from "antd";
import { ExclamationCircleOutlined, ReloadOutlined } from "@ant-design/icons";

const { Text } = Typography;

export interface ProductivityIssueRow {
  item_code: string;
  layout_key11?: string | null;
  _std_coefficient?: number | null;
  std_coefficient?: number | null;
  standard_coefficient?: number | null;
  stdCoeff?: number | null;
  layout_ratio?: number | null;
  ratio?: number | null;
  reason?: string | null;
  qty_layout_output?: string | number | null;
  qty_actual?: number | null;
  missing_standard?: boolean;
  missing_layout?: boolean;
  row_count?: number;
}

interface ProductivityIssuesPanelProps {
  stdMissingList: ProductivityIssueRow[];
  missingLayoutList?: ProductivityIssueRow[];
  layoutIssueList: ProductivityIssueRow[];
  issuesError?: string | null;
  onOpenModal?: () => void;
  onRetry?: () => void;
}

export const ProductivityIssuesPanel: React.FC<ProductivityIssuesPanelProps> = ({
  stdMissingList,
  missingLayoutList = [],
  layoutIssueList,
  issuesError,
  onOpenModal,
  onRetry,
}) => {
  if (issuesError) {
    return (
      <Alert
        type="error"
        showIcon
        message="Không thể kiểm tra danh sách mã hàng thiếu hệ số"
        description={issuesError}
        action={
          onRetry ? (
            <Button size="small" icon={<ReloadOutlined />} onClick={onRetry}>
              Thử lại
            </Button>
          ) : undefined
        }
      />
    );
  }

  const totalCount =
    stdMissingList.length + missingLayoutList.length + layoutIssueList.length;

  if (totalCount === 0) return null;

  return (
    <Alert
      type="warning"
      showIcon
      icon={<ExclamationCircleOutlined />}
      message={
        <Space wrap size={8}>
          <Text strong>Phát hiện mã hàng thiếu hoặc có vấn đề hệ số:</Text>
          {stdMissingList.length > 0 && (
            <Tag color="red">Thiếu HS chuẩn: {stdMissingList.length}</Tag>
          )}
          {missingLayoutList.length > 0 && (
            <Tag color="orange">Thiếu HS Layout: {missingLayoutList.length}</Tag>
          )}
          {layoutIssueList.length > 0 && (
            <Tag color="volcano">Vấn đề Layout: {layoutIssueList.length}</Tag>
          )}
        </Space>
      }
      action={
        onOpenModal ? (
          <Button size="small" type="primary" onClick={onOpenModal}>
            Xem danh sách mã thiếu ({totalCount})
          </Button>
        ) : undefined
      }
    />
  );
};
