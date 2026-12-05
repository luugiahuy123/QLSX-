import React, { useEffect } from "react";
import { Button, Card, Col, Drawer, Form, Input, Row, Select, Space, Switch } from "antd";
import type { Department, Position } from "@/types/models";

export interface UserFormRow {
  id: number | null;
  name: string;
  email: string;
  msnv: string;
  phone: string;
  address: string;
  position?: number;
  positionDetail: string;
  department?: number;
  unit: string;
  isAdmin: boolean;
}

interface UserFormDrawerProps {
  open: boolean;
  initialValue: UserFormRow | null;
  departments: Department[];
  positions: Position[];
  submitting: boolean;
  onClose: () => void;
  onSubmit: (values: UserFormRow) => void;
}

export const UserFormDrawer: React.FC<UserFormDrawerProps> = ({
  open,
  initialValue,
  departments,
  positions,
  submitting,
  onClose,
  onSubmit,
}) => {
  const [form] = Form.useForm<UserFormRow>();

  useEffect(() => {
    if (!open) return;
    if (initialValue) {
      form.setFieldsValue(initialValue);
    } else {
      form.setFieldsValue({
        id: null,
        name: "",
        email: "",
        msnv: "",
        phone: "",
        address: "",
        position: undefined,
        positionDetail: "",
        department: undefined,
        unit: "",
        isAdmin: false,
      });
    }
  }, [open, initialValue, form]);

  const handleFinish = (values: UserFormRow) => {
    onSubmit({
      ...values,
      id: initialValue?.id ?? null,
    });
  };

  return (
    <Drawer
      title={initialValue?.id ? "Cập nhật người dùng" : "Thêm người dùng mới"}
      width={720}
      open={open}
      onClose={onClose}
      destroyOnClose
      extra={
        <Space>
          <Button onClick={onClose}>Huỷ</Button>
          <Button
            type="primary"
            loading={submitting}
            onClick={() => form.submit()}
          >
            {initialValue?.id ? "Lưu thay đổi" : "Tạo mới"}
          </Button>
        </Space>
      }
    >
      <Form form={form} layout="vertical" onFinish={handleFinish}>
        <Card
          title="Thông tin cơ bản"
          size="small"
          style={{ marginBottom: 16 }}
        >
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="name"
                label="Họ và tên"
                rules={[
                  { required: true, message: "Vui lòng nhập họ tên" },
                  { min: 2, message: "Tối thiểu 2 ký tự" },
                ]}
              >
                <Input placeholder="Nguyễn Văn A" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name="msnv"
                label="MSNV"
                rules={[
                  { required: true, message: "Vui lòng nhập MSNV" },
                  {
                    pattern: /^[A-Za-z0-9\-_.]{3,}$/,
                    message: "MSNV tối thiểu 3 ký tự (chữ, số, -, _, .)",
                  },
                ]}
              >
                <Input placeholder="VD: VG001" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="phone" label="Số điện thoại">
                <Input placeholder="090xxxxxxx" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name="email"
                label="Email"
                rules={[
                  { required: true, message: "Vui lòng nhập email" },
                  { type: "email", message: "Email không hợp lệ" },
                ]}
              >
                <Input placeholder="user@vinhgiapottery.com" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="address" label="Địa chỉ">
                <Input.TextArea rows={2} placeholder="Nhập địa chỉ" />
              </Form.Item>
            </Col>
          </Row>
        </Card>

        <Card title="Thông tin công việc" size="small">
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="position"
                label="Chức vụ"
                rules={[{ required: true, message: "Vui lòng chọn chức vụ" }]}
              >
                <Select
                  showSearch
                  optionFilterProp="label"
                  placeholder="Chọn chức vụ"
                  options={positions.map((p) => ({
                    label: p.name,
                    value: p.id,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name="positionDetail"
                label="Chi tiết chức vụ"
                rules={[
                  { required: true, message: "Vui lòng nhập chi tiết chức vụ" },
                ]}
              >
                <Input placeholder="VD: Tổ trưởng tổ 1" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name="department"
                label="Phòng ban"
                rules={[{ required: true, message: "Vui lòng chọn phòng ban" }]}
              >
                <Select
                  showSearch
                  optionFilterProp="label"
                  placeholder="Chọn phòng ban"
                  options={departments.map((d) => ({
                    label: d.name,
                    value: d.id,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name="unit"
                label="Bộ phận"
                rules={[{ required: true, message: "Vui lòng nhập bộ phận" }]}
              >
                <Input placeholder="Nhập bộ phận / division" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item
                name="isAdmin"
                label="Quyền quản trị (Admin)"
                valuePropName="checked"
              >
                <Switch checkedChildren="Admin" unCheckedChildren="User" />
              </Form.Item>
            </Col>
          </Row>
        </Card>
      </Form>
    </Drawer>
  );
};
