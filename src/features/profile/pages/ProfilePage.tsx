import React, { useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Col,
  Row,
  Segmented,
  Space,
  Spin,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import { useQuery } from "@tanstack/react-query";
import { showToast } from "@/utils/toast";
import {
  Award,
  Briefcase,
  Building2,
  Hash,
  KeyRound,
  Layers,
  Mail,
  RefreshCw,
  UserCircle,
} from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { hrProfileService } from "@/services/hrProfileService";
import { resolveHrAvatarUrl, resolveStoragePath } from "@/utils/storage";
import { PageHeader } from "@/components/common/PageHeader";
import {
  dedupeAndSortRoles,
  groupPermissionsByCategory,
  groupPermissionsByModule,
  type PermissionCategoryGroup,
} from "@/utils/permissionLabels";
import defaultAvatar from "@/assets/images/avatar.png";

const { Text } = Typography;

type CategoryFilter = "all" | PermissionCategoryGroup["categoryKey"];

interface InfoTileProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  tabular?: boolean;
}

const InfoTile: React.FC<InfoTileProps> = ({
  icon,
  label,
  value,
  tabular = false,
}) => (
  <div
    style={{
      display: "flex",
      alignItems: "flex-start",
      gap: 12,
      padding: "11px 14px",
      background: "#f8fbfd",
      border: "1px solid #e2edf2",
      borderRadius: 10,
      height: "100%",
    }}
  >
    <div
      style={{
        width: 34,
        height: 34,
        borderRadius: 9,
        background: "#e8f5f9",
        color: "#0e6481",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {icon}
    </div>
    <div style={{ minWidth: 0, flex: 1 }}>
      <div
        style={{
          fontSize: 12,
          fontWeight: 600,
          color: "#64748b",
          marginBottom: 2,
        }}
      >
        {label}
      </div>
      <div
        className={tabular ? "tabular-nums" : undefined}
        style={{
          fontSize: 13.5,
          fontWeight: 600,
          color: "#0f172a",
          lineHeight: 1.4,
          whiteSpace: "normal",
          wordBreak: "break-word",
        }}
      >
        {value}
      </div>
    </div>
  </div>
);

export const ProfilePage: React.FC = () => {
  const me = useAuthStore((s) => s.user);
  const authUser = useAuthStore((s) => s.authUser);
  const authorization = useAuthStore((s) => s.authorization);
  const roles = useAuthStore((s) => s.rolesList);
  const permissionCodes = useAuthStore((s) => s.permissionCodeList);
  const isAdmin = useAuthStore((s) => s.isAdmin());
  const hydrateSession = useAuthStore((s) => s.hydrateSession);
  const [refreshing, setRefreshing] = useState(false);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");

  const uniqueRoles = useMemo(() => dedupeAndSortRoles(roles), [roles]);

  const groupedPermissions = useMemo(
    () => groupPermissionsByModule(permissionCodes, authorization),
    [permissionCodes, authorization],
  );

  const categorizedPermissions = useMemo(
    () => groupPermissionsByCategory(groupedPermissions),
    [groupedPermissions],
  );

  const visibleCategories = useMemo(() => {
    if (activeCategory === "all") return categorizedPermissions;
    const filtered = categorizedPermissions.filter(
      (c) => c.categoryKey === activeCategory,
    );
    return filtered.length > 0 ? filtered : categorizedPermissions;
  }, [activeCategory, categorizedPermissions]);

  const employeeCode = (
    authorization?.employeeCode ||
    authUser?.employeeCode ||
    authUser?.employee_code ||
    authUser?.employeeRef ||
    authUser?.employee_ref ||
    authUser?.msnv ||
    me?.msnv ||
    ""
  ).trim();

  const {
    data: hrProfile,
    isLoading: hrLoading,
    isError: hrError,
    refetch: refetchHr,
  } = useQuery({
    queryKey: ["hr-employee-profile", employeeCode],
    queryFn: () => hrProfileService.getEmployeeByCode(employeeCode),
    enabled: Boolean(employeeCode),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const avatarSrc =
    resolveHrAvatarUrl(hrProfile?.avatarPath) ||
    resolveStoragePath(me?.avatar_url || me?.avatar) ||
    defaultAvatar;

  const displayName =
    hrProfile?.fullName ||
    authUser?.displayName ||
    me?.name ||
    authUser?.email ||
    "—";
  const displayEmployeeCode = hrProfile?.employeeCode || employeeCode || "—";
  const displayEmail = hrProfile?.companyEmail || authUser?.email || me?.email || "—";

  const effectiveCompanyId =
    hrProfile?.companyId ??
    authUser?.activeCompanyId ??
    authorization?.companyId ??
    null;

  const companyDisplay = (() => {
    const matchedCompany = (authUser?.companies || []).find(
      (c) => Number(c.companyId) === Number(effectiveCompanyId),
    );
    const companyName =
      (matchedCompany?.companyName as string | undefined) ||
      (effectiveCompanyId === authUser?.activeCompanyId
        ? authUser?.activeCompanyName
        : null) ||
      null;
    const companyCode =
      (matchedCompany?.companyCode as string | undefined) ||
      (effectiveCompanyId === authUser?.activeCompanyId
        ? authUser?.activeCompanyCode
        : null) ||
      null;

    if (companyName) {
      return companyCode ? `${companyName} (${companyCode})` : companyName;
    }
    return effectiveCompanyId != null ? `Công ty #${effectiveCompanyId}` : "—";
  })();

  const orgUnitName = hrProfile?.currentAssignment?.orgUnitName || "—";
  const jobTitleName = hrProfile?.currentAssignment?.jobTitleName || "—";
  const jobPositionName = hrProfile?.currentAssignment?.jobPositionName || "—";

  const heroSubtitle =
    [jobPositionName, orgUnitName]
      .filter((v) => v && v !== "—")
      .join(" · ") || displayEmail;

  const handleRefreshSession = async () => {
    setRefreshing(true);
    try {
      const ok = await hydrateSession({ force: true });
      if (employeeCode) {
        await refetchHr();
      }
      if (ok) {
        showToast.success({
          message: "Đã đồng bộ thông tin cá nhân và phân quyền",
        });
      } else {
        showToast.error({
          message: "Phiên đăng nhập không còn hiệu lực",
        });
      }
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="vg-page-shell">
      <PageHeader
        title="Thông tin cá nhân"
        subtitle="Hồ sơ nhân sự từ hệ thống HR và quyền hiệu lực tại QLSX"
        icon={<UserCircle size={20} />}
        actions={
          <Button
            icon={<RefreshCw size={15} />}
            loading={refreshing || hrLoading}
            onClick={handleRefreshSession}
          >
            Làm mới thông tin
          </Button>
        }
      />

      {!employeeCode && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Tài khoản chưa gắn mã nhân viên (employeeCode)"
          description="Hệ thống đang hiển thị thông tin từ tài khoản đăng nhập. Nếu là tài khoản nhân viên, vui lòng liên hệ quản trị để cập nhật employeeRef."
        />
      )}

      {Boolean(employeeCode) && hrError && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={`Không tải được hồ sơ HR cho mã nhân viên ${employeeCode}`}
          description="Đang hiển thị thông tin tài khoản hiện có. Kiểm tra kết nối Gateway HR hoặc quyền truy cập hồ sơ nhân viên."
        />
      )}

      <Spin spinning={hrLoading}>
        <Space direction="vertical" size={16} style={{ width: "100%" }}>
          {/* Khối 1: Hồ sơ nhân sự (Hero + 6 ô thông tin HR không trùng lặp) */}
          <Card className="vg-card" size="small">
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 16,
                padding: "14px 16px",
                marginBottom: 16,
                background:
                  "linear-gradient(135deg, #f0f8fb 0%, #f8fbfd 60%, #ffffff 100%)",
                border: "1px solid #d9ebf2",
                borderRadius: 10,
              }}
            >
              <Avatar
                size={72}
                src={avatarSrc}
                style={{
                  border: "3px solid #ffffff",
                  boxShadow: "0 4px 14px rgba(14, 100, 129, 0.16)",
                  background: "#ffffff",
                  flexShrink: 0,
                }}
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "6px 10px",
                  }}
                >
                  <span
                    style={{
                      fontSize: 20,
                      fontWeight: 700,
                      color: "#0b3a4b",
                      lineHeight: 1.25,
                      whiteSpace: "normal",
                      wordBreak: "break-word",
                    }}
                  >
                    {displayName}
                  </span>
                  <Tag
                    color={isAdmin ? "cyan" : "blue"}
                    style={{
                      fontWeight: 600,
                      borderRadius: 999,
                      padding: "2px 12px",
                      margin: 0,
                    }}
                  >
                    {isAdmin
                      ? "Quản trị hệ thống (System Admin)"
                      : "Nhân viên QLSX"}
                  </Tag>
                </div>
                <Text
                  type="secondary"
                  style={{
                    display: "block",
                    marginTop: 4,
                    fontSize: 13.5,
                    whiteSpace: "normal",
                    wordBreak: "break-word",
                  }}
                >
                  {heroSubtitle}
                </Text>
              </div>
            </div>

            <Row gutter={[12, 12]}>
              <Col xs={24} sm={12} lg={8}>
                <InfoTile
                  icon={<Hash size={17} />}
                  label="Mã số nhân viên"
                  value={displayEmployeeCode}
                  tabular
                />
              </Col>
              <Col xs={24} sm={12} lg={8}>
                <InfoTile
                  icon={<Mail size={17} />}
                  label="Email công ty"
                  value={displayEmail}
                />
              </Col>
              <Col xs={24} sm={12} lg={8}>
                <InfoTile
                  icon={<Building2 size={17} />}
                  label="Công ty"
                  value={companyDisplay}
                />
              </Col>
              <Col xs={24} sm={12} lg={8}>
                <InfoTile
                  icon={<Layers size={17} />}
                  label="Phòng ban"
                  value={orgUnitName}
                />
              </Col>
              <Col xs={24} sm={12} lg={8}>
                <InfoTile
                  icon={<Award size={17} />}
                  label="Chức danh"
                  value={jobTitleName}
                />
              </Col>
              <Col xs={24} sm={12} lg={8}>
                <InfoTile
                  icon={<Briefcase size={17} />}
                  label="Vị trí công việc"
                  value={jobPositionName}
                />
              </Col>
            </Row>
          </Card>

          {/* Khối 2: Vai trò & Quyền hiệu lực tại QLSX */}
          <Card
            title="Vai trò & Quyền hiệu lực tại QLSX"
            extra={
              <Text
                type="secondary"
                className="tabular-nums"
                style={{ fontSize: 12.5, fontWeight: 500 }}
              >
                {uniqueRoles.length} vai trò · {groupedPermissions.length} chức năng ·{" "}
                {permissionCodes.length} quyền
              </Text>
            }
            className="vg-card"
            size="small"
          >
            <Space direction="vertical" size={14} style={{ width: "100%" }}>
              {/* Phần A: Vai trò được phân quyền */}
              <div
                style={{
                  padding: "11px 14px",
                  background: "#f8fbfd",
                  border: "1px solid #e2edf2",
                  borderRadius: 10,
                }}
              >
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#64748b",
                    marginBottom: 8,
                  }}
                >
                  Vai trò được phân quyền ({uniqueRoles.length})
                </div>
                <Space wrap size={[6, 6]}>
                  {uniqueRoles.length > 0 ? (
                    uniqueRoles.map((r) => {
                      const tag = (
                        <Tag
                          key={`${r.id}-${r.code}`}
                          style={{
                            borderRadius: 999,
                            margin: 0,
                            whiteSpace: "normal",
                            background: "#eef6f9",
                            borderColor: "#cde2eb",
                            color: "#0b4d63",
                          }}
                        >
                          {r.name}
                        </Tag>
                      );
                      return r.code && r.code !== r.name ? (
                        <Tooltip key={`${r.id}-${r.code}`} title={r.code}>
                          {tag}
                        </Tooltip>
                      ) : (
                        tag
                      );
                    })
                  ) : (
                    <Text type="secondary" style={{ fontSize: 13 }}>
                      {isAdmin
                        ? "Toàn quyền quản trị hệ thống"
                        : "Chưa gán vai trò cụ thể"}
                    </Text>
                  )}
                </Space>
              </div>

              {/* Phần B: Quyền hiệu lực theo chức năng (lưới 2 cột + lọc nhanh) */}
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    flexWrap: "wrap",
                    marginBottom: 12,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: 12.5,
                      fontWeight: 600,
                      color: "#475569",
                    }}
                  >
                    <KeyRound size={14} color="#0e6481" />
                    <span>
                      Quyền hiệu lực theo chức năng ({permissionCodes.length})
                    </span>
                  </div>

                  {categorizedPermissions.length > 1 && (
                    <Segmented
                      size="small"
                      value={activeCategory}
                      onChange={(val) => setActiveCategory(val as CategoryFilter)}
                      options={[
                        { label: "Tất cả", value: "all" },
                        ...categorizedPermissions.map((c) => ({
                          label: `${c.categoryLabel} (${c.modules.length})`,
                          value: c.categoryKey,
                        })),
                      ]}
                    />
                  )}
                </div>

                {visibleCategories.length > 0 ? (
                  <Space direction="vertical" size={14} style={{ width: "100%" }}>
                    {visibleCategories.map((category) => (
                      <div key={category.categoryKey}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            marginBottom: 8,
                            fontSize: 12,
                            fontWeight: 700,
                            color: "#0e6481",
                          }}
                        >
                          <span>{category.categoryLabel}</span>
                          <span
                            className="tabular-nums"
                            style={{
                              color: "#64748b",
                              fontWeight: 500,
                            }}
                          >
                            · {category.modules.length} chức năng
                          </span>
                        </div>
                        <Row gutter={[10, 10]}>
                          {category.modules.map((group) => (
                            <Col key={group.moduleKey} xs={24} lg={12}>
                              <div
                                style={{
                                  padding: "10px 12px",
                                  background: "#f8fbfd",
                                  border: "1px solid #e2edf2",
                                  borderRadius: 8,
                                  height: "100%",
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "baseline",
                                    gap: 8,
                                    marginBottom: 8,
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: 13,
                                      fontWeight: 600,
                                      color: "#0f172a",
                                      whiteSpace: "normal",
                                      wordBreak: "break-word",
                                    }}
                                  >
                                    {group.moduleLabel}
                                  </span>
                                  <span
                                    className="tabular-nums"
                                    style={{
                                      fontSize: 11.5,
                                      color: "#64748b",
                                      flexShrink: 0,
                                    }}
                                  >
                                    {group.items.length} quyền
                                  </span>
                                </div>
                                <Space wrap size={[5, 5]}>
                                  {group.items.map((item) => (
                                    <Tooltip key={item.code} title={item.code}>
                                      <Tag
                                        style={{
                                          borderRadius: 6,
                                          margin: 0,
                                          whiteSpace: "normal",
                                          background: "#ffffff",
                                          borderColor: "#d6e4ea",
                                          color: "#334155",
                                        }}
                                      >
                                        {item.actionLabel}
                                      </Tag>
                                    </Tooltip>
                                  ))}
                                </Space>
                              </div>
                            </Col>
                          ))}
                        </Row>
                      </div>
                    ))}
                  </Space>
                ) : (
                  <Text type="secondary" style={{ fontSize: 13 }}>
                    {isAdmin
                      ? "System Admin có toàn bộ quyền truy cập."
                      : "Chưa có quyền hiệu lực nào được phân quyền."}
                  </Text>
                )}
              </div>
            </Space>
          </Card>
        </Space>
      </Spin>
    </div>
  );
};

export default ProfilePage;
