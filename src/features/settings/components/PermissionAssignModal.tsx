import React, { useCallback, useEffect, useState } from "react";
import { Checkbox, Form, Modal, Select, Spin } from "antd";
import { showToast } from "@/utils/toast";
import { roleService } from "@/services/roleService";
import { moduleService } from "@/services/moduleService";
import { permissionService } from "@/services/permissionService";
import type { PermissionItem, Role, UserModule } from "@/types/models";
import { extractAxiosErrorMessage } from "@/utils/errors";

interface PermissionAssignModalProps {
  open: boolean;
  initialRoleId?: string | null;
  initialModuleId?: string | null;
  onClose: () => void;
  onDone: () => void;
}

export const PermissionAssignModal: React.FC<PermissionAssignModalProps> = ({
  open,
  initialRoleId,
  initialModuleId,
  onClose,
  onDone,
}) => {
  const [roles, setRoles] = useState<Role[]>([]);
  const [modules, setModules] = useState<UserModule[]>([]);
  const [roleId, setRoleId] = useState<string | undefined>();
  const [moduleId, setModuleId] = useState<string | undefined>();
  const [modulePermissions, setModulePermissions] = useState<PermissionItem[]>(
    [],
  );
  const [selectedPermissionIds, setSelectedPermissionIds] = useState<string[]>(
    [],
  );
  const [loadingPerms, setLoadingPerms] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadLookups = useCallback(async () => {
    try {
      const [rRes, mRes] = await Promise.all([
        roleService.list(),
        moduleService.list(),
      ]);
      setRoles(Array.isArray(rRes.data) ? rRes.data : []);
      setModules(Array.isArray(mRes.data) ? mRes.data : []);
    } catch (err) {
      showToast.error({
        message: "Không thể tải vai trò / module",
        description: extractAxiosErrorMessage(err),
      });
    }
  }, []);

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    if (!open) return;
    if (roles.length === 0 || modules.length === 0) {
      loadLookups();
    }
    setRoleId(initialRoleId ?? undefined);
    setModuleId(initialModuleId ?? undefined);
    setModulePermissions([]);
    setSelectedPermissionIds([]);
  }, [open, initialRoleId, initialModuleId, roles.length, modules.length, loadLookups]);

  useEffect(() => {
    if (!open || !roleId || !moduleId) {
      setModulePermissions([]);
      setSelectedPermissionIds([]);
      return;
    }

    let cancelled = false;
    setLoadingPerms(true);
    Promise.all([
      permissionService.permissionsByModule(moduleId),
      permissionService.rolePermissions(),
    ])
      .then(([permRes, rpRes]) => {
        if (cancelled) return;
        const perms = Array.isArray(permRes.data) ? permRes.data : [];
        const allRp = Array.isArray(rpRes.data) ? rpRes.data : [];
        const checked = allRp
          .filter(
            (rp) =>
              String(rp.role_id) === String(roleId) &&
              String(rp.permission?.module_id ?? "") === String(moduleId),
          )
          .map((rp) => rp.permission_id);
        setModulePermissions(perms);
        setSelectedPermissionIds(checked);
      })
      .catch((err) => {
        if (!cancelled) {
          showToast.error({
            message: "Không thể tải danh sách quyền",
            description: extractAxiosErrorMessage(err),
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPerms(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, roleId, moduleId]);

  const handleSave = async () => {
    if (!roleId || !moduleId) {
      showToast.warning({
        message: "Thiếu thông tin",
        description: "Vui lòng chọn đầy đủ Vai trò và Module.",
      });
      return;
    }
    setSaving(true);
    try {
      await permissionService.updateRolePermission(
        String(roleId),
        String(moduleId),
        selectedPermissionIds,
      );
      showToast.success({ message: "Cập nhật phân quyền thành công" });
      onDone();
      onClose();
    } catch (err) {
      showToast.error({
        message: "Cập nhật phân quyền thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Gán quyền cho Vai trò & Module"
      open={open}
      onOk={handleSave}
      onCancel={onClose}
      confirmLoading={saving}
      okText="Lưu quyền"
      cancelText="Huỷ"
      width={560}
      destroyOnClose
    >
      <Form layout="vertical" style={{ marginTop: 12 }}>
        <Form.Item label="Vai trò" required>
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Chọn vai trò"
            value={roleId}
            onChange={(v) => setRoleId(v)}
            options={roles.map((r) => ({ label: r.name, value: r.id }))}
          />
        </Form.Item>

        <Form.Item label="Module" required>
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Chọn module"
            value={moduleId}
            onChange={(v) => setModuleId(v)}
            options={modules.map((m) => ({
              label: `${m.name} (${m.code})`,
              value: m.id,
            }))}
          />
        </Form.Item>

        <Form.Item label="Quyền (Actions)">
          {loadingPerms ? (
            <Spin size="small" />
          ) : !roleId || !moduleId ? (
            <span style={{ color: "#64748b", fontSize: 13 }}>
              Vui lòng chọn Vai trò và Module để hiển thị danh sách quyền.
            </span>
          ) : modulePermissions.length === 0 ? (
            <span style={{ color: "#64748b", fontSize: 13 }}>
              Module này chưa có quyền nào được khai báo.
            </span>
          ) : (
            <Checkbox.Group
              value={selectedPermissionIds}
              onChange={(vals) => setSelectedPermissionIds(vals.map((v) => String(v)))}
              options={modulePermissions.map((p) => ({
                label:
                  p.action?.name ||
                  p.action?.code ||
                  p.code ||
                  `Permission #${p.id}`,
                value: p.id,
              }))}
            />
          )}
        </Form.Item>
      </Form>
    </Modal>
  );
};
