import React from "react";
import { Button, Popconfirm, Space, Tooltip } from "antd";
import {
  CalculatorOutlined,
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
} from "@ant-design/icons";

interface TableActionButtonsProps {
  showView?: boolean;
  showEdit?: boolean;
  showDelete?: boolean;
  showSave?: boolean;
  showCancel?: boolean;
  showCompute?: boolean;
  confirmOnDelete?: boolean;
  confirmTitle?: string;
  confirmOkText?: string;
  confirmCancelText?: string;
  onView?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onSave?: () => void;
  onCancel?: () => void;
  onCompute?: () => void;
}

export const TableActionButtons: React.FC<TableActionButtonsProps> = ({
  showView = false,
  showEdit = true,
  showDelete = true,
  showSave = false,
  showCancel = false,
  showCompute = false,
  confirmOnDelete = true,
  confirmTitle = "Xoá bản ghi này?",
  confirmOkText = "Xoá",
  confirmCancelText = "Huỷ",
  onView,
  onEdit,
  onDelete,
  onSave,
  onCancel,
  onCompute,
}) => {
  return (
    <Space size={4}>
      {showView && (
        <Tooltip title="Xem chi tiết">
          <Button
            type="text"
            size="small"
            icon={<EyeOutlined />}
            onClick={onView}
          />
        </Tooltip>
      )}
      {showCompute && (
        <Tooltip title="Tính & Lưu tính toán">
          <Button
            type="text"
            size="small"
            icon={<CalculatorOutlined style={{ color: "#2563eb" }} />}
            onClick={onCompute}
          />
        </Tooltip>
      )}
      {showEdit && (
        <Tooltip title="Chỉnh sửa">
          <Button
            type="text"
            size="small"
            icon={<EditOutlined style={{ color: "#0e6481" }} />}
            onClick={onEdit}
          />
        </Tooltip>
      )}
      {showSave && (
        <Tooltip title="Lưu">
          <Button
            type="text"
            size="small"
            icon={<CheckOutlined style={{ color: "#16a34a" }} />}
            onClick={onSave}
          />
        </Tooltip>
      )}
      {showCancel && (
        <Tooltip title="Huỷ">
          <Button
            type="text"
            size="small"
            icon={<CloseOutlined />}
            onClick={onCancel}
          />
        </Tooltip>
      )}
      {showDelete &&
        (confirmOnDelete ? (
          <Popconfirm
            title={confirmTitle}
            okText={confirmOkText}
            cancelText={confirmCancelText}
            okButtonProps={{ danger: true }}
            onConfirm={onDelete}
          >
            <Tooltip title="Xoá">
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
              />
            </Tooltip>
          </Popconfirm>
        ) : (
          <Tooltip title="Xoá">
            <Button
              type="text"
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={onDelete}
            />
          </Tooltip>
        ))}
    </Space>
  );
};
