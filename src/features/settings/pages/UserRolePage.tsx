import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Checkbox,
  Col,
  Empty,
  Input,
  Row,
  Space,
  Spin,
  Tag,
  Typography,
} from "antd";
import {
  ReloadOutlined,
  SaveOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { useSearchParams } from "react-router-dom";
import { rbacService } from "@/services/rbacService";
import type {
  RbacRoleDto,
  RbacUserDto,
  RbacUserRoleDto,
} from "@/types/rbac";
import { extractQlsxMutationError } from "@/utils/errors";
import { showToast } from "@/utils/toast";

const { Text } = Typography;

export const UserRolePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialEmployeeCode = (searchParams.get("employeeCode") || "").trim();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [users, setUsers] = useState<RbacUserDto[]>([]);
  const [roles, setRoles] = useState<RbacRoleDto[]>([]);
  const [userRoles, setUserRoles] = useState<RbacUserRoleDto[]>([]);

  const [userKeyword, setUserKeyword] = useState("");
  const [roleKeyword, setRoleKeyword] = useState("");

  const [selectedEmployeeCodes, setSelectedEmployeeCodes] = useState<string[]>(
    initialEmployeeCode ? [initialEmployeeCode] : [],
  );
  const [checkedRoleIds, setCheckedRoleIds] = useState<string[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [userList, roleList, urList] = await Promise.all([
        rbacService.getUsers(),
        rbacService.getRoles(),
        rbacService.getUserRoles(),
      ]);
      setUsers(userList.filter((u) => Boolean(u.employeeCode)));
      setRoles(roleList);
      setUserRoles(urList);
    } catch (err) {
      showToast.error({
        message: "Không thể tải dữ liệu nhân viên và Role",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const roleMap = useMemo(() => {
    const map = new Map<string, RbacRoleDto>();
    for (const r of roles) map.set(r.id, r);
    return map;
  }, [roles]);

  // employeeCode -> Map<roleId, RbacUserRoleDto[]>
  const empRoleRecordsMap = useMemo(() => {
    const map = new Map<string, Map<string, RbacUserRoleDto[]>>();
    for (const ur of userRoles) {
      if (!ur.employeeCode || !ur.roleId) continue;
      if (!map.has(ur.employeeCode)) {
        map.set(ur.employeeCode, new Map());
      }
      const inner = map.get(ur.employeeCode)!;
      const list = inner.get(ur.roleId) || [];
      list.push(ur);
      inner.set(ur.roleId, list);
    }
    return map;
  }, [userRoles]);

  // Đồng bộ các Role đang tick bên phải khi thay đổi nhân viên chọn bên trái
  useEffect(() => {
    if (selectedEmployeeCodes.length === 0) {
      setCheckedRoleIds([]);
      return;
    }

    const firstMap = empRoleRecordsMap.get(selectedEmployeeCodes[0]);
    if (!firstMap) {
      setCheckedRoleIds([]);
      return;
    }

    if (selectedEmployeeCodes.length === 1) {
      setCheckedRoleIds(Array.from(firstMap.keys()));
      return;
    }

    // Chọn nhiều nhân viên: tick sẵn các Role chung tất cả nhân viên đều đang có
    const commonRoleIds: string[] = [];
    for (const rId of firstMap.keys()) {
      const allHave = selectedEmployeeCodes.every((code) =>
        empRoleRecordsMap.get(code)?.has(rId),
      );
      if (allHave) {
        commonRoleIds.push(rId);
      }
    }
    setCheckedRoleIds(commonRoleIds);
  }, [selectedEmployeeCodes, empRoleRecordsMap]);

  const filteredUsers = useMemo(() => {
    const q = userKeyword.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.employeeCode || "").toLowerCase().includes(q) ||
        (u.displayName || "").toLowerCase().includes(q) ||
        (u.username || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q),
    );
  }, [users, userKeyword]);

  const filteredRoles = useMemo(() => {
    const q = roleKeyword.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter(
      (r) =>
        (r.name || "").toLowerCase().includes(q) ||
        (r.code || "").toLowerCase().includes(q),
    );
  }, [roles, roleKeyword]);

  const updateSelectedEmployees = (nextCodes: string[]) => {
    setSelectedEmployeeCodes(nextCodes);
    if (nextCodes.length === 1) {
      setSearchParams({ employeeCode: nextCodes[0] });
    } else {
      setSearchParams({});
    }
  };

  const toggleEmployee = (code: string) => {
    if (selectedEmployeeCodes.includes(code)) {
      updateSelectedEmployees(
        selectedEmployeeCodes.filter((c) => c !== code),
      );
    } else {
      updateSelectedEmployees([...selectedEmployeeCodes, code]);
    }
  };

  const toggleRole = (roleId: string) => {
    if (checkedRoleIds.includes(roleId)) {
      setCheckedRoleIds(checkedRoleIds.filter((id) => id !== roleId));
    } else {
      setCheckedRoleIds([...checkedRoleIds, roleId]);
    }
  };

  const filteredUserCodes = useMemo(
    () => filteredUsers.map((u) => u.employeeCode),
    [filteredUsers],
  );
  const allFilteredUsersSelected =
    filteredUserCodes.length > 0 &&
    filteredUserCodes.every((c) => selectedEmployeeCodes.includes(c));
  const someFilteredUsersSelected =
    filteredUserCodes.some((c) => selectedEmployeeCodes.includes(c)) &&
    !allFilteredUsersSelected;

  const filteredRoleIds = useMemo(
    () => filteredRoles.map((r) => r.id),
    [filteredRoles],
  );
  const allFilteredRolesChecked =
    filteredRoleIds.length > 0 &&
    filteredRoleIds.every((id) => checkedRoleIds.includes(id));
  const someFilteredRolesChecked =
    filteredRoleIds.some((id) => checkedRoleIds.includes(id)) &&
    !allFilteredRolesChecked;

  const handleSave = async () => {
    if (selectedEmployeeCodes.length === 0) {
      showToast.warning({
        message: "Chưa chọn nhân viên",
        description: "Vui lòng tick ít nhất 1 nhân viên ở cột bên trái.",
      });
      return;
    }

    const desiredRoleSet = new Set(checkedRoleIds);

    // Gom nhân viên cần cấp mới theo từng roleId
    const grantsByRole = new Map<string, string[]>();
    for (const roleId of desiredRoleSet) {
      const toGrant: string[] = [];
      for (const empCode of selectedEmployeeCodes) {
        if (!empRoleRecordsMap.get(empCode)?.has(roleId)) {
          toGrant.push(empCode);
        }
      }
      if (toGrant.length > 0) {
        grantsByRole.set(roleId, toGrant);
      }
    }

    // Gom các bản ghi cần thu hồi (những role bị bỏ tick trên nhân viên đã chọn)
    const idsToRevoke: string[] = [];
    for (const empCode of selectedEmployeeCodes) {
      const empRoles = empRoleRecordsMap.get(empCode);
      if (!empRoles) continue;
      for (const [roleId, records] of empRoles.entries()) {
        if (!desiredRoleSet.has(roleId)) {
          for (const rec of records) {
            idsToRevoke.push(rec.id);
          }
        }
      }
    }

    if (grantsByRole.size === 0 && idsToRevoke.length === 0) {
      showToast.info({ message: "Không có thay đổi nào cần lưu" });
      return;
    }

    setSaving(true);
    let okOps = 0;
    const totalOps = grantsByRole.size + idsToRevoke.length;
    const errs: string[] = [];

    try {
      for (const [roleId, empCodes] of grantsByRole.entries()) {
        try {
          await rbacService.assignUserRoles({
            employeeCodes: empCodes,
            roleId,
            moduleId: null,
            confirmBulkScope: true,
          });
          okOps += 1;
        } catch (err) {
          const rLabel = roleMap.get(roleId)?.code || `#${roleId}`;
          errs.push(`Cấp ${rLabel}: ${extractQlsxMutationError(err)}`);
        }
      }

      for (const recordId of idsToRevoke) {
        try {
          await rbacService.revokeUserRole(recordId);
          okOps += 1;
        } catch (err) {
          errs.push(`Thu hồi #${recordId}: ${extractQlsxMutationError(err)}`);
        }
      }

      const freshUserRoles = await rbacService.getUserRoles();
      setUserRoles(freshUserRoles);

      if (errs.length === 0) {
        showToast.success({
          message: "Lưu phân quyền thành công",
          description: `Đã cập nhật cho ${selectedEmployeeCodes.length} nhân viên (${grantsByRole.size} Role cấp mới, ${idsToRevoke.length} mục thu hồi).`,
        });
      } else {
        showToast.warning({
          message: `Hoàn tất ${okOps}/${totalOps} thao tác`,
          description: errs.slice(0, 3).join(" | "),
        });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Spin spinning={loading}>
      <Space direction="vertical" size={14} style={{ width: "100%" }}>
        {/* Thanh hành động trên cùng */}
        <Card
          size="small"
          style={{ background: "#f8fbfd", borderColor: "#cce6ee" }}
          styles={{ body: { padding: "10px 16px" } }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <Space wrap size={8}>
              <Text strong style={{ color: "#0b3a4b" }}>
                Đang chọn:
              </Text>
              <Tag color="blue" style={{ margin: 0, fontWeight: 600 }}>
                {selectedEmployeeCodes.length} nhân viên
              </Tag>
              <Tag color="geekblue" style={{ margin: 0, fontWeight: 600 }}>
                {checkedRoleIds.length} Role
              </Tag>
              <Text type="secondary" style={{ fontSize: 12.5 }}>
                Tick nhân viên bên trái, tick Role bên phải rồi bấm Lưu.
              </Text>
            </Space>

            <Space>
              <Button
                icon={<ReloadOutlined />}
                onClick={loadAll}
                loading={loading}
              >
                Tải lại
              </Button>
              <Button
                type="primary"
                icon={<SaveOutlined />}
                loading={saving}
                disabled={selectedEmployeeCodes.length === 0}
                onClick={handleSave}
              >
                Lưu
              </Button>
            </Space>
          </div>
        </Card>

        {/* Bố cục 2 cột: Trái Nhân viên ↔ Phải Role */}
        <Row gutter={[16, 16]} align="stretch">
          {/* Cột trái: Danh sách nhân viên */}
          <Col xs={24} lg={13}>
            <Card
              size="small"
              style={{ height: "100%" }}
              title={
                <Space size={8}>
                  <span>Danh sách nhân viên ({users.length})</span>
                  {selectedEmployeeCodes.length > 0 && (
                    <Tag color="blue" style={{ margin: 0 }}>
                      Đã chọn {selectedEmployeeCodes.length}
                    </Tag>
                  )}
                </Space>
              }
              extra={
                <Space size={8}>
                  <Checkbox
                    checked={allFilteredUsersSelected}
                    indeterminate={someFilteredUsersSelected}
                    disabled={filteredUsers.length === 0}
                    onChange={(e) => {
                      if (e.target.checked) {
                        const merged = Array.from(
                          new Set([
                            ...selectedEmployeeCodes,
                            ...filteredUserCodes,
                          ]),
                        );
                        updateSelectedEmployees(merged);
                      } else {
                        const removeSet = new Set(filteredUserCodes);
                        updateSelectedEmployees(
                          selectedEmployeeCodes.filter((c) => !removeSet.has(c)),
                        );
                      }
                    }}
                  >
                    Chọn tất cả
                  </Checkbox>
                  {selectedEmployeeCodes.length > 0 && (
                    <Button
                      type="link"
                      size="small"
                      style={{ padding: 0 }}
                      onClick={() => updateSelectedEmployees([])}
                    >
                      Bỏ chọn
                    </Button>
                  )}
                </Space>
              }
            >
              <Input
                allowClear
                prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
                placeholder="Tìm theo MSNV, họ tên, tài khoản, email…"
                value={userKeyword}
                onChange={(e) => setUserKeyword(e.target.value)}
                style={{ marginBottom: 12 }}
              />

              <div
                style={{
                  maxHeight: 520,
                  overflowY: "auto",
                  border: "1px solid #e2edf2",
                  borderRadius: 8,
                }}
              >
                {filteredUsers.length === 0 ? (
                  <div style={{ padding: 32 }}>
                    <Empty description="Không có nhân viên phù hợp" />
                  </div>
                ) : (
                  filteredUsers.map((u, idx) => {
                    const checked = selectedEmployeeCodes.includes(
                      u.employeeCode,
                    );
                    const empRoleIds = Array.from(
                      empRoleRecordsMap.get(u.employeeCode)?.keys() || [],
                    );
                    return (
                      <div
                        key={u.employeeCode}
                        role="button"
                        tabIndex={0}
                        onClick={() => toggleEmployee(u.employeeCode)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            toggleEmployee(u.employeeCode);
                          }
                        }}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          padding: "10px 12px",
                          cursor: "pointer",
                          background: checked ? "#edf8fb" : "#ffffff",
                          borderBottom:
                            idx < filteredUsers.length - 1
                              ? "1px solid #eef2f6"
                              : "none",
                          transition: "background 120ms ease",
                        }}
                      >
                        <Checkbox
                          checked={checked}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => toggleEmployee(u.employeeCode)}
                        />
                        <div
                          style={{
                            minWidth: 0,
                            flex: 1,
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          <Tag
                            color="blue"
                            className="tabular-nums"
                            style={{ margin: 0 }}
                          >
                            {u.employeeCode}
                          </Tag>
                          <span
                            style={{
                              fontWeight: 600,
                              color: "#0f172a",
                              whiteSpace: "normal",
                              wordBreak: "break-word",
                            }}
                          >
                            {u.displayName || u.username || "—"}
                          </span>
                          <Tag
                            color={empRoleIds.length > 0 ? "green" : "default"}
                            className="tabular-nums"
                            style={{ margin: 0, marginLeft: "auto" }}
                          >
                            {empRoleIds.length} Role
                          </Tag>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </Col>

          {/* Cột phải: Danh sách Role */}
          <Col xs={24} lg={11}>
            <Card
              size="small"
              style={{ height: "100%" }}
              title={
                <Space size={8}>
                  <span>Danh sách Role ({roles.length})</span>
                  {checkedRoleIds.length > 0 && (
                    <Tag color="geekblue" style={{ margin: 0 }}>
                      Đang tick {checkedRoleIds.length}
                    </Tag>
                  )}
                </Space>
              }
              extra={
                <Space size={8}>
                  <Checkbox
                    checked={allFilteredRolesChecked}
                    indeterminate={someFilteredRolesChecked}
                    disabled={
                      filteredRoles.length === 0 ||
                      selectedEmployeeCodes.length === 0
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setCheckedRoleIds(
                          Array.from(
                            new Set([...checkedRoleIds, ...filteredRoleIds]),
                          ),
                        );
                      } else {
                        const removeSet = new Set(filteredRoleIds);
                        setCheckedRoleIds(
                          checkedRoleIds.filter((id) => !removeSet.has(id)),
                        );
                      }
                    }}
                  >
                    Chọn tất cả
                  </Checkbox>
                  {checkedRoleIds.length > 0 && (
                    <Button
                      type="link"
                      size="small"
                      style={{ padding: 0 }}
                      onClick={() => setCheckedRoleIds([])}
                    >
                      Bỏ chọn
                    </Button>
                  )}
                </Space>
              }
            >
              <Input
                allowClear
                prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
                placeholder="Tìm tên hoặc mã Role…"
                value={roleKeyword}
                onChange={(e) => setRoleKeyword(e.target.value)}
                style={{ marginBottom: 12 }}
              />

              <div
                style={{
                  maxHeight: 520,
                  overflowY: "auto",
                  border: "1px solid #e2edf2",
                  borderRadius: 8,
                }}
              >
                {filteredRoles.length === 0 ? (
                  <div style={{ padding: 32 }}>
                    <Empty description="Không có Role phù hợp" />
                  </div>
                ) : (
                  filteredRoles.map((r, idx) => {
                    const checked = checkedRoleIds.includes(r.id);
                    const disabled = selectedEmployeeCodes.length === 0;
                    return (
                      <div
                        key={r.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          if (!disabled) toggleRole(r.id);
                        }}
                        onKeyDown={(e) => {
                          if (!disabled && (e.key === "Enter" || e.key === " ")) {
                            e.preventDefault();
                            toggleRole(r.id);
                          }
                        }}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 10,
                          padding: "10px 12px",
                          cursor: disabled ? "not-allowed" : "pointer",
                          opacity: disabled ? 0.65 : 1,
                          background: checked ? "#edf8fb" : "#ffffff",
                          borderBottom:
                            idx < filteredRoles.length - 1
                              ? "1px solid #eef2f6"
                              : "none",
                          transition: "background 120ms ease",
                        }}
                      >
                        <Space size={10} style={{ minWidth: 0, flex: 1 }}>
                          <Checkbox
                            checked={checked}
                            disabled={disabled}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggleRole(r.id)}
                          />
                          <span
                            style={{
                              fontWeight: 600,
                              color: "#0f172a",
                              whiteSpace: "normal",
                              wordBreak: "break-word",
                            }}
                          >
                            {r.name}
                          </span>
                        </Space>
                        <Tag color="geekblue" style={{ margin: 0, flexShrink: 0 }}>
                          {r.code}
                        </Tag>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </Col>
        </Row>
      </Space>
    </Spin>
  );
};

export default UserRolePage;
