import React, { useEffect, useState } from "react";
import axios from "axios";
import { Alert, Modal, Space, Tag, Typography } from "antd";
import { ExclamationCircleOutlined } from "@ant-design/icons";
import { useAuthStore } from "@/stores/authStore";
import {
  extractAxiosErrorMessage,
  extractQlsxMutationError,
} from "@/utils/errors";
import { showToast } from "@/utils/toast";

const { Text } = Typography;

export interface RbacCascadeCountItem {
  key: string;
  label: string;
  count: number;
}

export interface RbacCascadeConflictInfo {
  message: string;
  counts: RbacCascadeCountItem[];
}

const CASCADE_FIELD_LABELS: Record<string, string> = {
  permissions: "Quyền (Permission)",
  permissionCount: "Quyền (Permission)",
  permissionsCount: "Quyền (Permission)",
  rolePermissions: "Phân quyền Role",
  rolePermissionCount: "Phân quyền Role",
  rolePermissionsCount: "Phân quyền Role",
  userRoles: "Gán Role cho người dùng",
  userRoleCount: "Gán Role cho người dùng",
  userRolesCount: "Gán Role cho người dùng",
  modules: "Module",
  moduleCount: "Module",
  roles: "Role",
  roleCount: "Role",
};

function formatCascadeLabel(key: string): string {
  return CASCADE_FIELD_LABELS[key] || key;
}

function collectCountItems(
  source: unknown,
  out: RbacCascadeCountItem[],
  seenKeys: Set<string>,
): void {
  if (!source || typeof source !== "object" || Array.isArray(source)) return;
  for (const [key, val] of Object.entries(source as Record<string, unknown>)) {
    const num = Number(val);
    if (typeof val === "number" || (typeof val === "string" && val.trim() !== "" && Number.isFinite(num))) {
      if (Number.isFinite(num) && num > 0 && !seenKeys.has(key)) {
        seenKeys.add(key);
        out.push({
          key,
          label: formatCascadeLabel(key),
          count: num,
        });
      }
    }
  }
}

export function parseRbacCascadeConflict(
  err: unknown,
): RbacCascadeConflictInfo | null {
  if (!axios.isAxiosError(err) || err.response?.status !== 409) {
    return null;
  }
  const data = err.response.data as Record<string, unknown> | undefined;
  if (!data || typeof data !== "object") {
    return null;
  }
  const code = String(data.code ?? data.errorCode ?? "").trim().toUpperCase();
  if (code !== "RBAC_DELETE_CONFIRM_REQUIRED") {
    return null;
  }

  const message =
    typeof data.message === "string" && data.message.trim()
      ? data.message.trim()
      : "Dữ liệu này đang được liên kết với các bản ghi khác. Vui lòng xác nhận nếu muốn xóa toàn bộ dữ liệu liên quan.";

  const counts: RbacCascadeCountItem[] = [];
  const seenKeys = new Set<string>();

  for (const nestedKey of [
    "affected",
    "counts",
    "dependencies",
    "related",
    "relatedCounts",
    "details",
  ]) {
    collectCountItems(data[nestedKey], counts, seenKeys);
  }

  for (const [key, val] of Object.entries(data)) {
    if (/count$/i.test(key) && typeof val === "number" && val > 0 && !seenKeys.has(key)) {
      seenKeys.add(key);
      counts.push({
        key,
        label: formatCascadeLabel(key),
        count: val,
      });
    }
  }

  return { message, counts };
}

interface RbacHardDeleteModalProps {
  open: boolean;
  targetName: string;
  supportsCascade?: boolean;
  onExecute: (confirmCascade: boolean) => Promise<unknown>;
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}

export const RbacHardDeleteModal: React.FC<RbacHardDeleteModalProps> = ({
  open,
  targetName,
  supportsCascade = true,
  onExecute,
  onClose,
  onSuccess,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [cascadeConflict, setCascadeConflict] =
    useState<RbacCascadeConflictInfo | null>(null);

  useEffect(() => {
    if (!open) {
      setSubmitting(false);
      setCascadeConflict(null);
    }
  }, [open, targetName]);

  const handleConfirm = async () => {
    if (submitting) return;
    const confirmCascade = Boolean(supportsCascade && cascadeConflict);
    setSubmitting(true);
    try {
      await onExecute(confirmCascade);
      showToast.success({ message: "Đã xóa vĩnh viễn" });
      onClose();
      await onSuccess();
      void useAuthStore.getState().hydrateSession({ force: true });
    } catch (err) {
      if (supportsCascade && !confirmCascade) {
        const conflict = parseRbacCascadeConflict(err);
        if (conflict) {
          setCascadeConflict(conflict);
          return;
        }
      }

      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        if (status === 403) {
          showToast.error({
            message: "Bạn không có quyền xóa vĩnh viễn",
            description: extractAxiosErrorMessage(err),
          });
          onClose();
          return;
        }
        if (status === 404) {
          showToast.error({
            message: "Dữ liệu không tồn tại hoặc đã bị xóa",
            description: extractAxiosErrorMessage(err),
          });
          onClose();
          await onSuccess();
          return;
        }
        if (status === 409) {
          showToast.error({
            message: "Không thể xóa vĩnh viễn",
            description: extractAxiosErrorMessage(err),
          });
          return;
        }
      }

      showToast.error({
        message: "Xóa vĩnh viễn thất bại",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={
        <Space size={8}>
          <ExclamationCircleOutlined style={{ color: "#dc2626" }} />
          <span>
            {cascadeConflict
              ? "Xác nhận xóa dữ liệu liên kết"
              : "Xác nhận xóa vĩnh viễn"}
          </span>
        </Space>
      }
      okText={
        cascadeConflict ? "Xác nhận xóa kèm dữ liệu liên kết" : "Xóa vĩnh viễn"
      }
      cancelText="Huỷ"
      okButtonProps={{ danger: true }}
      cancelButtonProps={{ disabled: submitting }}
      confirmLoading={submitting}
      maskClosable={false}
      closable={!submitting}
      onOk={() => void handleConfirm()}
      onCancel={() => {
        if (!submitting) onClose();
      }}
      destroyOnClose
    >
      {cascadeConflict ? (
        <Space direction="vertical" size={12} style={{ width: "100%" }}>
          <Alert
            type="warning"
            showIcon
            message="Cảnh báo dữ liệu liên kết bị ảnh hưởng"
            description={cascadeConflict.message}
          />
          {cascadeConflict.counts.length > 0 && (
            <div>
              <Text strong style={{ display: "block", marginBottom: 6 }}>
                Dữ liệu liên quan sẽ bị xóa cùng:
              </Text>
              <Space wrap size={[6, 6]}>
                {cascadeConflict.counts.map((c) => (
                  <Tag color="red" key={c.key} style={{ margin: 0 }}>
                    {c.label}: <strong>{c.count}</strong>
                  </Tag>
                ))}
              </Space>
            </div>
          )}
          <Text type="danger">
            Hành động này sẽ xóa vĩnh viễn{" "}
            <strong>{targetName}</strong> và toàn bộ dữ liệu liên kết nêu trên.
          </Text>
        </Space>
      ) : (
        <Space direction="vertical" size={8} style={{ width: "100%" }}>
          <Text strong>
            Bạn có chắc chắn muốn xóa vĩnh viễn {targetName}?
          </Text>
          <Text type="secondary">
            Dữ liệu sau khi xóa sẽ không thể khôi phục. Thao tác này có thể ảnh
            hưởng đến các quyền và người dùng liên quan.
          </Text>
        </Space>
      )}
    </Modal>
  );
};
