import React, { useState } from "react";
import {
  Avatar,
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Row,
  Space,
  Tag,
  Typography,
  Upload,
  notification,
} from "antd";
import type { UploadProps } from "antd";
import { UploadOutlined } from "@ant-design/icons";
import { useAuthStore, isAdminFlag } from "@/stores/authStore";
import { userService } from "@/services/userService";
import { resolveStoragePath } from "@/utils/storage";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { PageHeader } from "@/components/common/PageHeader";
import defaultAvatar from "@/assets/images/avatar.png";

const { Title, Text } = Typography;

const ALLOWED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
];

function validateImageFile(file: File): boolean {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    notification.warning({
      message: "Định dạng không hỗ trợ",
      description: "Vui lòng chọn ảnh PNG, JPG, JPEG hoặc WEBP.",
    });
    return false;
  }
  if (file.size > 2 * 1024 * 1024) {
    notification.warning({
      message: "Tệp quá lớn",
      description: "Dung lượng ảnh tối đa là 2MB.",
    });
    return false;
  }
  return true;
}

export const ProfilePage: React.FC = () => {
  const me = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const isAdmin = isAdminFlag(me?.is_admin);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingSignature, setUploadingSignature] = useState(false);

  const avatarSrc =
    resolveStoragePath(me?.avatar_url || me?.avatar) || defaultAvatar;
  const signatureSrc = resolveStoragePath(
    me?.signature_url || me?.signature,
  );

  const refreshMe = async () => {
    if (!me?.id) return;
    const { data } = await userService.show(me.id);
    setUser(data);
  };

  const handleUploadAvatar: UploadProps["customRequest"] = async ({
    file,
    onSuccess,
    onError,
  }) => {
    const f = file as File;
    if (!validateImageFile(f)) {
      onError?.(new Error("Invalid file"));
      return;
    }
    setUploadingAvatar(true);
    try {
      await userService.uploadAvatar(f);
      await refreshMe();
      notification.success({ message: "Cập nhật ảnh đại diện thành công" });
      onSuccess?.({});
    } catch (err) {
      notification.error({
        message: "Tải ảnh đại diện thất bại",
        description: extractAxiosErrorMessage(err),
      });
      onError?.(err as Error);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleUploadSignature: UploadProps["customRequest"] = async ({
    file,
    onSuccess,
    onError,
  }) => {
    const f = file as File;
    if (!validateImageFile(f)) {
      onError?.(new Error("Invalid file"));
      return;
    }
    setUploadingSignature(true);
    try {
      await userService.uploadSignature(f);
      await refreshMe();
      notification.success({ message: "Cập nhật chữ ký thành công" });
      onSuccess?.({});
    } catch (err) {
      notification.error({
        message: "Tải chữ ký thất bại",
        description: extractAxiosErrorMessage(err),
      });
      onError?.(err as Error);
    } finally {
      setUploadingSignature(false);
    }
  };

  return (
    <div className="vg-page-shell">
      <PageHeader
        title="Thông tin cá nhân"
        subtitle="Xem hồ sơ tài khoản, ảnh đại diện và chữ ký số cá nhân"
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={9} xl={8}>
          <Card title="Hồ sơ" className="vg-card">
            <div style={{ textAlign: "center" }}>
              <Avatar
                size={96}
                src={avatarSrc}
                style={{ border: "2px solid #b8e1e9", marginBottom: 12 }}
              />
              <Title level={5} style={{ margin: 0 }}>
                {me?.name || "—"}
              </Title>
              <Text type="secondary" style={{ display: "block", marginBottom: 8 }}>
                {me?.position?.name || "Chưa cập nhật chức vụ"}
                {me?.position_detail ? ` · ${me.position_detail}` : ""}
              </Text>

              <Space wrap style={{ justifyContent: "center", marginBottom: 14 }}>
                <Tag color={isAdmin ? "green" : "blue"}>
                  {isAdmin ? "Admin" : "User"}
                </Tag>
                {(me?.roles || []).map((r) => (
                  <Tag key={r.id}>{r.name}</Tag>
                ))}
              </Space>

              <div>
                <Upload
                  accept=".png,.jpg,.jpeg,.webp"
                  showUploadList={false}
                  customRequest={handleUploadAvatar}
                >
                  <Button icon={<UploadOutlined />} loading={uploadingAvatar}>
                    Tải ảnh đại diện
                  </Button>
                </Upload>
              </div>
            </div>

            <Divider />

            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 10,
                }}
              >
                <Text strong>Chữ ký</Text>
                <Upload
                  accept=".png,.jpg,.jpeg,.webp"
                  showUploadList={false}
                  customRequest={handleUploadSignature}
                >
                  <Button
                    size="small"
                    icon={<UploadOutlined />}
                    loading={uploadingSignature}
                  >
                    Tải chữ ký
                  </Button>
                </Upload>
              </div>
              <div
                style={{
                  minHeight: 96,
                  border: "1px dashed #cbd5e1",
                  borderRadius: 8,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "#f8fafc",
                  padding: 8,
                }}
              >
                {signatureSrc ? (
                  <img
                    src={signatureSrc}
                    alt="Chữ ký cá nhân"
                    style={{ maxHeight: 84, maxWidth: "100%", objectFit: "contain" }}
                  />
                ) : (
                  <Text type="secondary">Chưa có chữ ký</Text>
                )}
              </div>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={15} xl={16}>
          <Space direction="vertical" size={16} style={{ width: "100%" }}>
            <Card title="Liên hệ" className="vg-card">
              <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
                <Descriptions.Item label="MSNV">
                  {me?.msnv || "—"}
                </Descriptions.Item>
                <Descriptions.Item label="Email">
                  {me?.email || "—"}
                </Descriptions.Item>
                <Descriptions.Item label="Số điện thoại">
                  {me?.phone || "—"}
                </Descriptions.Item>
                <Descriptions.Item label="Địa chỉ">
                  {me?.address || "—"}
                </Descriptions.Item>
              </Descriptions>
            </Card>

            <Card title="Tổ chức" className="vg-card">
              <Descriptions column={{ xs: 1, sm: 2 }} bordered size="small">
                <Descriptions.Item label="Phòng ban">
                  {me?.department?.name || "—"}
                </Descriptions.Item>
                <Descriptions.Item label="Bộ phận / Division">
                  {me?.division || "—"}
                </Descriptions.Item>
                <Descriptions.Item label="Chức vụ">
                  {me?.position?.name || "—"}
                </Descriptions.Item>
                <Descriptions.Item label="Chi tiết chức vụ">
                  {me?.position_detail || "—"}
                </Descriptions.Item>
              </Descriptions>
            </Card>
          </Space>
        </Col>
      </Row>
    </div>
  );
};

export default ProfilePage;
