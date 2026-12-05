import React, { useEffect, useMemo } from "react";
import { DatePicker, Form, Input, InputNumber, Modal, Select } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import type { ProductivityEntry, Team, Workshop } from "@/types/models";

interface ProductivityModalProps {
  open: boolean;
  editing: ProductivityEntry | null;
  workshops: Workshop[];
  teams: Team[];
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (payload: {
    production_date: string;
    workshop_id: number;
    team_id: number;
    order_no: string;
    item_code: string;
    qty_actual: number;
  }) => void;
}

interface FormValues {
  production_date: Dayjs;
  workshop_id: number;
  team_id: number;
  order_no: string;
  item_code: string;
  qty_actual: number;
}

export const ProductivityModal: React.FC<ProductivityModalProps> = ({
  open,
  editing,
  workshops,
  teams,
  submitting,
  onCancel,
  onSubmit,
}) => {
  const [form] = Form.useForm<FormValues>();
  const workshopId = Form.useWatch("workshop_id", form);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      form.setFieldsValue({
        production_date: editing.production_date
          ? dayjs(editing.production_date)
          : dayjs(),
        workshop_id: editing.workshop_id,
        team_id: editing.team_id,
        order_no: editing.order_no || "",
        item_code: editing.item_code || "",
        qty_actual: Number(editing.qty_actual ?? 0),
      });
    } else {
      form.setFieldsValue({
        production_date: dayjs(),
        workshop_id: undefined as unknown as number,
        team_id: undefined as unknown as number,
        order_no: "",
        item_code: "",
        qty_actual: 0,
      });
    }
  }, [open, editing, form]);

  const filteredTeams = useMemo(() => {
    if (!workshopId) return teams;
    return teams.filter((t) => Number(t.workshop_id) === Number(workshopId));
  }, [teams, workshopId]);

  const handleWorkshopChange = (wid: number) => {
    const currTeamId = form.getFieldValue("team_id");
    if (currTeamId) {
      const t = teams.find((x) => Number(x.id) === Number(currTeamId));
      if (t && Number(t.workshop_id) !== Number(wid)) {
        form.setFieldValue("team_id", undefined);
      }
    }
  };

  const handleTeamChange = (tid: number) => {
    const t = teams.find((x) => Number(x.id) === Number(tid));
    if (t && t.workshop_id) {
      form.setFieldValue("workshop_id", t.workshop_id);
    }
  };

  const handleOk = async () => {
    const values = await form.validateFields();
    onSubmit({
      production_date: values.production_date.format("YYYY-MM-DD"),
      workshop_id: Number(values.workshop_id),
      team_id: Number(values.team_id),
      order_no: values.order_no.trim(),
      item_code: values.item_code.trim(),
      qty_actual: Number(values.qty_actual ?? 0),
    });
  };

  return (
    <Modal
      title={editing ? "Cập nhật dữ liệu năng suất" : "Thêm dữ liệu năng suất"}
      open={open}
      onOk={handleOk}
      onCancel={onCancel}
      confirmLoading={submitting}
      okText="Lưu"
      cancelText="Huỷ"
      width={560}
      destroyOnClose
    >
      <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
        <Form.Item
          name="production_date"
          label="Ngày sản xuất"
          rules={[
            { required: true, message: "Vui lòng chọn ngày sản xuất" },
            {
              validator(_, val: Dayjs | null) {
                if (val && val.isAfter(dayjs(), "day")) {
                  return Promise.reject(
                    new Error("Không được chọn ngày trong tương lai"),
                  );
                }
                return Promise.resolve();
              },
            },
          ]}
        >
          <DatePicker
            format="DD/MM/YYYY"
            style={{ width: "100%" }}
            disabledDate={(current) =>
              Boolean(current && current.isAfter(dayjs().endOf("day")))
            }
          />
        </Form.Item>

        <Form.Item
          name="workshop_id"
          label="Xưởng"
          rules={[{ required: true, message: "Vui lòng chọn xưởng" }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Chọn xưởng"
            onChange={handleWorkshopChange}
            options={workshops.map((w) => ({
              label: `${w.name} (${w.code})`,
              value: w.id,
            }))}
          />
        </Form.Item>

        <Form.Item
          name="team_id"
          label="Tổ"
          rules={[{ required: true, message: "Vui lòng chọn tổ" }]}
        >
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Chọn tổ"
            onChange={handleTeamChange}
            options={filteredTeams.map((t) => ({
              label: `${t.name} (${t.code})`,
              value: t.id,
            }))}
          />
        </Form.Item>

        <Form.Item
          name="order_no"
          label="Đơn hàng"
          rules={[
            {
              required: true,
              whitespace: true,
              message: "Vui lòng nhập đơn hàng",
            },
          ]}
        >
          <Input placeholder="Nhập số đơn hàng" />
        </Form.Item>

        <Form.Item
          name="item_code"
          label="Mã hàng"
          rules={[
            {
              required: true,
              whitespace: true,
              message: "Vui lòng nhập mã hàng",
            },
          ]}
        >
          <Input placeholder="Nhập mã hàng" />
        </Form.Item>

        <Form.Item
          name="qty_actual"
          label="SL thực tế"
          rules={[{ required: true, message: "Vui lòng nhập số lượng thực tế" }]}
        >
          <InputNumber
            min={0}
            step={1}
            style={{ width: "100%" }}
            placeholder="0"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};
