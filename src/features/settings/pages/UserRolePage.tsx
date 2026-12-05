import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Button,
  Card,
  Select,
  Space,
  Spin,
  Transfer,
  Typography,
  notification,
} from "antd";
import type { TransferProps } from "antd";
import { SaveOutlined } from "@ant-design/icons";
import { permissionService } from "@/services/permissionService";
import { userService } from "@/services/userService";
import type { User, UserModule, UserRoleRecord } from "@/types/models";
import { extractAxiosErrorMessage } from "@/utils/errors";

const { Text } = Typography;

interface TransferItem {
  key: string;
  title: string;
  raw: User;
}

export const UserRolePage: React.FC = () => {
  const [roleOptions, setRoleOptions] = useState<
    Array<{ label: string; value: number }>
  >([]);
  const [moduleOptions, setModuleOptions] = useState<
    Array<{ label: string; value: number }>
  >([]);
  const [users, setUsers] = useState<TransferItem[]>([]);
  const [pivotRows, setPivotRows] = useState<UserRoleRecord[]>([]);

  const [roleId, setRoleId] = useState<number | undefined>();
  const [selectedModuleIds, setSelectedModuleIds] = useState<number[]>([]);
  const [targetKeys, setTargetKeys] = useState<string[]>([]);

  const [loadingInit, setLoadingInit] = useState(false);
  const [loadingModules, setLoadingModules] = useState(false);
  const [saving, setSaving] = useState(false);

  const roleModulesCache = useRef<Map<number, UserModule[]>>(new Map());

  const loadPivot = useCallback(async () => {
    const { data } = await permissionService.listUserRoles();
    const list = Array.isArray(data) ? data : [];
    const normalized = list.map((r) => ({
      id: r.id,
      user_id: Number(r.user_id),
      role_id: Number(r.role_id),
      module_id: r.module_id == null ? null : Number(r.module_id),
    }));
    setPivotRows(normalized);
    return normalized;
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingInit(true);
    Promise.all([
      permissionService.rolePermissions(),
      userService.list(),
      permissionService.listUserRoles(),
    ])
      .then(([rpRes, userRes, urRes]) => {
        if (cancelled) return;
        const rpList = Array.isArray(rpRes.data) ? rpRes.data : [];
        const uniqueRoleMap = new Map<number, string>();
        for (const item of rpList) {
          if (item.role_id && !uniqueRoleMap.has(item.role_id)) {
            uniqueRoleMap.set(
              item.role_id,
              item.role?.name || `Vai trò #${item.role_id}`,
            );
          }
        }
        setRoleOptions(
          Array.from(uniqueRoleMap.entries()).map(([value, label]) => ({
            value,
            label,
          })),
        );

        const userList = Array.isArray(userRes.data) ? userRes.data : [];
        setUsers(
          userList.map((u) => ({
            key: String(u.id),
            title: `${u.full_name || u.name || u.email} — ${u.email || ""}`.trim(),
            raw: u,
          })),
        );

        const urList = Array.isArray(urRes.data) ? urRes.data : [];
        setPivotRows(
          urList.map((r) => ({
            id: r.id,
            user_id: Number(r.user_id),
            role_id: Number(r.role_id),
            module_id: r.module_id == null ? null : Number(r.module_id),
          })),
        );
      })
      .catch((err) => {
        if (!cancelled) {
          notification.error({
            message: "Không thể tải dữ liệu phân quyền",
            description: extractAxiosErrorMessage(err),
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingInit(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const recomputeTargetKeys = useCallback(
    (
      rid: number | undefined,
      mids: number[],
      pivot: UserRoleRecord[],
    ): string[] => {
      if (!rid || mids.length === 0) return [];
      const userModulesMap = new Map<number, Set<number>>();
      for (const r of pivot) {
        if (r.role_id !== rid || r.module_id == null) continue;
        if (!userModulesMap.has(r.user_id)) {
          userModulesMap.set(r.user_id, new Set());
        }
        userModulesMap.get(r.user_id)!.add(r.module_id);
      }
      const nextKeys: string[] = [];
      for (const [uid, modSet] of userModulesMap.entries()) {
        if (mids.every((m) => modSet.has(m))) {
          nextKeys.push(String(uid));
        }
      }
      return nextKeys;
    },
    [],
  );

  const handleRoleChange = async (nextRoleId?: number) => {
    setRoleId(nextRoleId);
    setSelectedModuleIds([]);
    setTargetKeys([]);
    setModuleOptions([]);
    if (!nextRoleId) return;

    const cached = roleModulesCache.current.get(nextRoleId);
    if (cached) {
      setModuleOptions(cached.map((m) => ({ label: m.name, value: m.id })));
      return;
    }

    setLoadingModules(true);
    try {
      const { data } = await permissionService.roleModules(nextRoleId);
      const list = Array.isArray(data) ? data : [];
      roleModulesCache.current.set(nextRoleId, list);
      setModuleOptions(list.map((m) => ({ label: m.name, value: m.id })));
    } catch (err) {
      notification.error({
        message: "Không thể tải danh sách module của vai trò",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setLoadingModules(false);
    }
  };

  const handleModulesChange = (mids: number[]) => {
    setSelectedModuleIds(mids);
    setTargetKeys(recomputeTargetKeys(roleId, mids, pivotRows));
  };

  const canSave = useMemo(
    () => Boolean(roleId && selectedModuleIds.length > 0),
    [roleId, selectedModuleIds],
  );

  const handleSave = async () => {
    if (!roleId || selectedModuleIds.length === 0) return;
    setSaving(true);
    try {
      const freshPivot = await loadPivot();
      const midSet = new Set(selectedModuleIds);
      const desiredUserIds = new Set(targetKeys.map((k) => Number(k)));

      const scopedRows = freshPivot.filter(
        (r) =>
          r.role_id === roleId &&
          r.module_id != null &&
          midSet.has(r.module_id),
      );

      const toRemove = scopedRows.filter((r) => !desiredUserIds.has(r.user_id));
      if (toRemove.length > 0) {
        await Promise.all(
          toRemove.map((r) => permissionService.removeUserRole(r.id)),
        );
      }

      const existingPairs = new Set(
        scopedRows.map((r) => `${r.user_id}::${r.module_id}`),
      );
      const toAdd: Array<{ uid: number; mid: number }> = [];
      for (const uid of desiredUserIds) {
        for (const mid of selectedModuleIds) {
          if (!existingPairs.has(`${uid}::${mid}`)) {
            toAdd.push({ uid, mid });
          }
        }
      }

      for (const item of toAdd) {
        await permissionService.addUserRole(item.uid, roleId, item.mid);
      }

      const updatedPivot = await loadPivot();
      setTargetKeys(recomputeTargetKeys(roleId, selectedModuleIds, updatedPivot));
      notification.success({
        message: "Lưu phân quyền người dùng thành công",
      });
    } catch (err) {
      notification.error({
        message: "Lưu thay đổi thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTransferChange: TransferProps["onChange"] = (nextTargetKeys) => {
    setTargetKeys(nextTargetKeys.map(String));
  };

  return (
    <Spin spinning={loadingInit}>
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <Card
          size="small"
          style={{ position: "sticky", top: 76, zIndex: 5 }}
          styles={{ body: { padding: "12px 16px" } }}
        >
          <Space wrap align="center" style={{ width: "100%", justifyContent: "space-between" }}>
            <Space wrap>
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Chọn vai trò"
                value={roleId}
                onChange={handleRoleChange}
                options={roleOptions}
                style={{ width: 240 }}
              />
              {roleId && (
                <Select
                  mode="multiple"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="Chọn module áp dụng"
                  loading={loadingModules}
                  value={selectedModuleIds}
                  onChange={handleModulesChange}
                  options={moduleOptions}
                  style={{ minWidth: 300, maxWidth: 480 }}
                />
              )}
            </Space>

            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={saving}
              disabled={!canSave || saving}
              onClick={handleSave}
            >
              Lưu thay đổi
            </Button>
          </Space>
        </Card>

        <Card size="small">
          <Transfer
            dataSource={users}
            targetKeys={targetKeys}
            onChange={handleTransferChange}
            showSearch
            filterOption={(input, item) =>
              item.title.toLowerCase().includes(input.toLowerCase())
            }
            titles={["Chưa gán", "Đã gán"]}
            locale={{
              searchPlaceholder: "Tìm người dùng...",
              itemUnit: "người dùng",
              itemsUnit: "người dùng",
            }}
            render={(item) => item.title}
            listStyle={{
              width: "100%",
              height: 440,
            }}
            footer={(props) => (
              <div style={{ padding: "6px 12px" }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {props.dataSource.length} users
                </Text>
              </div>
            )}
          />
        </Card>
      </Space>
    </Spin>
  );
};

export default UserRolePage;
