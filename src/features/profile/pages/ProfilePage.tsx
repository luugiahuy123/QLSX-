import React, { useState } from "react";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Col,
  Divider,
  Row,
  Space,
  Spin,
  Tag,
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
  ShieldCheck,
  UserCircle,
} from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { hrProfileService } from "@/services/hrProfileService";
import { resolveHrAvatarUrl, resolveStoragePath } from "@/utils/storage";
import { PageHeader } from "@/components/common/PageHeader";
import defaultAvatar from "@/assets/images/avatar.png";

const { Text } = Typography;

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
      padding: "12px 14px",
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
          fontSize: 14,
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
      return companyCode
        ? `${companyName} (${companyCode}) — ID: ${effectiveCompanyId}`
        : `${companyName} — ID: ${effectiveCompanyId}`;
    }
    return effectiveCompanyId != null ? `Công ty #${effectiveCompanyId}` : "—";
  })();

  const orgUnitName = hrProfile?.currentAssignment?.orgUnitName || "—";
  const jobTitleName = hrProfile?.currentAssignment?.jobTitleName || "—";
  const jobPositionName = hrProfile?.currentAssignment?.jobPositionName || "—";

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
        <Row gutter={[16, 16]} align="stretch">
          <Col xs={24} lg={9} xl={8}>
            <Card
              className="vg-card"
              style={{ height: "100%", overflow: "hidden" }}
              styles={{ body: { padding: 0 } }}
            >
              {/* Cover Banner */}
              <div
                style={{
                  height: 96,
                  background:
                    "linear-gradient(135deg, #0b4d63 0%, #0e6481 55%, #1687ab 100%)",
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background:
                      "radial-gradient(circle at 85% 25%, rgba(255,255,255,0.16) 0%, transparent 55%)",
                  }}
                />
              </div>

              <div style={{ padding: "0 22px 22px" }}>
                {/* Avatar & Identity */}
                <div style={{ textAlign: "center" }}>
                  <Avatar
                    size={104}
                    src={avatarSrc}
                    style={{
                      marginTop: -52,
                      border: "4px solid #ffffff",
                      boxShadow: "0 8px 20px rgba(14, 100, 129, 0.22)",
                      background: "#ffffff",
                    }}
                  />
                  <div
                    style={{
                      marginTop: 12,
                      fontSize: 20,
                      fontWeight: 700,
                      color: "#0b3a4b",
                      lineHeight: 1.3,
                      whiteSpace: "normal",
                      wordBreak: "break-word",
                    }}
                  >
                    {displayName}
                  </div>
                  <Text
                    type="secondary"
                    style={{
                      display: "block",
                      marginTop: 4,
                      marginBottom: 4,
                      fontSize: 13.5,
                      whiteSpace: "normal",
                      wordBreak: "break-word",
                    }}
                  >
                    {jobPositionName !== "—"
                      ? jobPositionName
                      : jobTitleName !== "—"
                        ? jobTitleName
                        : displayEmail}
                  </Text>
                  {orgUnitName !== "—" && (
                    <Text
                      type="secondary"
                      style={{
                        display: "block",
                        marginBottom: 12,
                        fontSize: 12.5,
                        whiteSpace: "normal",
                        wordBreak: "break-word",
                      }}
                    >
                      {orgUnitName}
                    </Text>
                  )}

                  <Space
                    wrap
                    style={{ justifyContent: "center", marginTop: 8, marginBottom: 8 }}
                  >
                    <Tag
                      color={isAdmin ? "cyan" : "blue"}
                      style={{
                        fontWeight: 600,
                        borderRadius: 999,
                        padding: "2px 12px",
                      }}
                    >
                      {isAdmin ? "System Admin" : "QLSX User"}
                    </Tag>
                    {roles.map((r) => (
                      <Tag
                        key={`${r.id}-${r.code}`}
                        style={{ borderRadius: 999, padding: "2px 10px" }}
                      >
                        {r.name}
                      </Tag>
                    ))}
                  </Space>
                </div>

                <Divider style={{ margin: "18px 0 14px" }} />

                <div style={{ fontSize: 12.5, color: "#475569" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: 6,
                    }}
                  >
                    <span>Mã nhân viên</span>
                    <strong className="tabular-nums">{displayEmployeeCode}</strong>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                    }}
                  >
                    <span>Mã ứng dụng</span>
                    <strong className="tabular-nums">
                      {authorization?.applicationCode || "QLSX"} (ID:{" "}
                      {authorization?.applicationId ?? 7})
                    </strong>
                  </div>
                </div>
              </div>
            </Card>
          </Col>

          <Col xs={24} lg={15} xl={16}>
            <Space direction="vertical" size={16} style={{ width: "100%" }}>
              <Card
                title="Thông tin nhân sự (HR)"
                className="vg-card"
                size="small"
              >
                <Row gutter={[14, 14]}>
                  <Col xs={24} sm={12}>
                    <InfoTile
                      icon={<Hash size={17} />}
                      label="Mã số nhân viên"
                      value={displayEmployeeCode}
                      tabular
                    />
                  </Col>
                  <Col xs={24} sm={12}>
                    <InfoTile
                      icon={<UserCircle size={17} />}
                      label="Họ và tên"
                      value={displayName}
                    />
                  </Col>
                  <Col xs={24} sm={12}>
                    <InfoTile
                      icon={<Mail size={17} />}
                      label="Email công ty"
                      value={displayEmail}
                    />
                  </Col>
                  <Col xs={24} sm={12}>
                    <InfoTile
                      icon={<Building2 size={17} />}
                      label="Công ty"
                      value={companyDisplay}
                    />
                  </Col>
                  <Col xs={24} sm={12}>
                    <InfoTile
                      icon={<Layers size={17} />}
                      label="Phòng ban"
                      value={orgUnitName}
                    />
                  </Col>
                  <Col xs={24} sm={12}>
                    <InfoTile
                      icon={<Award size={17} />}
                      label="Chức danh"
                      value={jobTitleName}
                    />
                  </Col>
                  <Col xs={24} sm={12}>
                    <InfoTile
                      icon={<Briefcase size={17} />}
                      label="Vị trí công việc"
                      value={jobPositionName}
                    />
                  </Col>
                  <Col xs={24} sm={12}>
                    <InfoTile
                      icon={<ShieldCheck size={17} />}
                      label="Loại tài khoản"
                      value={
                        isAdmin
                          ? "Quản trị hệ thống (System Admin)"
                          : "Nhân viên QLSX"
                      }
                    />
                  </Col>
                </Row>
              </Card>

              <Card
                title="Role & Permission hiệu lực tại QLSX"
                className="vg-card"
                size="small"
              >
                <Row gutter={[14, 14]}>
                  <Col xs={24}>
                    <div
                      style={{
                        padding: "12px 14px",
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
                        Vai trò được phân quyền ({roles.length})
                      </div>
                      <Space wrap size={[6, 6]}>
                        {roles.length > 0 ? (
                          roles.map((r) => (
                            <Tag
                              key={`${r.id}-${r.code}`}
                              color="blue"
                              style={{ borderRadius: 999, margin: 0 }}
                            >
                              {r.name}
                              {r.code && r.code !== r.name ? ` (${r.code})` : ""}
                            </Tag>
                          ))
                        ) : (
                          <Text type="secondary" style={{ fontSize: 13 }}>
                            {isAdmin
                              ? "Toàn quyền quản trị hệ thống"
                              : "Chưa gán vai trò cụ thể"}
                          </Text>
                        )}
                      </Space>
                    </div>
                  </Col>

                  <Col xs={24}>
                    <div
                      style={{
                        padding: "12px 14px",
                        background: "#f8fbfd",
                        border: "1px solid #e2edf2",
                        borderRadius: 10,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          fontSize: 12,
                          fontWeight: 600,
                          color: "#64748b",
                          marginBottom: 8,
                        }}
                      >
                        <KeyRound size={14} color="#0e6481" />
                        <span>
                          Danh sách Permission hiệu lực ({permissionCodes.length})
                        </span>
                      </div>
                      <Space wrap size={[6, 6]}>
                        {permissionCodes.length > 0 ? (
                          permissionCodes.map((code) => (
                            <Tag
                              key={code}
                              color="geekblue"
                              style={{ borderRadius: 6, margin: 0 }}
                            >
                              {code}
                            </Tag>
                          ))
                        ) : (
                          <Text type="secondary" style={{ fontSize: 13 }}>
                            {isAdmin
                              ? "System Admin có toàn bộ quyền truy cập."
                              : "Không có permissionCode trả về từ /api/authorization/me."}
                          </Text>
                        )}
                      </Space>
                    </div>
                  </Col>
                </Row>
              </Card>
            </Space>
          </Col>
        </Row>
      </Spin>
    </div>
  );
};

export default ProfilePage;
