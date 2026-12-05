import React, { useEffect, useMemo, useState } from "react";
import {
  Checkbox,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Tag,
  Typography,
  notification,
} from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { workshopService } from "@/services/workshopService";
import { teamService } from "@/services/teamService";
import { errorCodeService } from "@/services/errorCodeService";
import { stageService } from "@/services/stageService";
import { dataErrorService } from "@/services/dataErrorService";
import type {
  DataErrorRecord,
  ErrorCode,
  Stage,
  Team,
  Workshop,
} from "@/types/models";
import { extractAxiosErrorMessage } from "@/utils/errors";
import {
  calculateErrorQtyConverted,
  cleanTextKey,
} from "../utils/bundleConversion";

const { Text } = Typography;

interface DateErrorModalProps {
  open: boolean;
  editing: DataErrorRecord | null;
  onCancel: () => void;
  onSuccess: () => void;
}

interface FormValues {
  ngay_sx: Dayjs;
  xuong_id: number;
  to_id: number;
  don_hang: string;
  ma_hang: string;
  sl_loi: number;
  error_code_1?: string | null;
  error_stage_1?: string | null;
  error_code_2?: string | null;
  error_stage_2?: string | null;
  error_code_3?: string | null;
  error_stage_3?: string | null;
  huy: boolean;
}

export const DateErrorModal: React.FC<DateErrorModalProps> = ({
  open,
  editing,
  onCancel,
  onSuccess,
}) => {
  const [form] = Form.useForm<FormValues>();
  const [lookupsLoaded, setLookupsLoaded] = useState(false);
  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [errorCodes, setErrorCodes] = useState<ErrorCode[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const xuongId = Form.useWatch("xuong_id", form);
  const maHang = Form.useWatch("ma_hang", form);
  const slLoi = Form.useWatch("sl_loi", form);

  useEffect(() => {
    if (!open || lookupsLoaded) return;
    Promise.all([
      workshopService.listAll(),
      teamService.listAll(),
      errorCodeService.listAll(),
      stageService.listAll(),
    ])
      .then(([ws, tm, ec, st]) => {
        setWorkshops(ws);
        setTeams(tm);
        setErrorCodes(ec);
        setStages(st);
        setLookupsLoaded(true);
      })
      .catch((err) => {
        notification.error({
          message: "Không thể tải danh mục",
          description: extractAxiosErrorMessage(err),
        });
      });
  }, [open, lookupsLoaded]);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      form.setFieldsValue({
        ngay_sx: editing.production_date
          ? dayjs(editing.production_date)
          : dayjs(),
        xuong_id: editing.workshop_id,
        to_id: editing.team_id,
        don_hang: editing.order_no || "",
        ma_hang: editing.item_code || "",
        sl_loi: Number(editing.error_qty ?? 0),
        error_code_1: editing.error_code_1 || undefined,
        error_stage_1: editing.error_stage_1 || undefined,
        error_code_2: editing.error_code_2 || undefined,
        error_stage_2: editing.error_stage_2 || undefined,
        error_code_3: editing.error_code_3 || undefined,
        error_stage_3: editing.error_stage_3 || undefined,
        huy: Boolean(editing.is_scrapped),
      });
    } else {
      form.setFieldsValue({
        ngay_sx: dayjs(),
        xuong_id: undefined as unknown as number,
        to_id: undefined as unknown as number,
        don_hang: "",
        ma_hang: "",
        sl_loi: 0,
        error_code_1: undefined,
        error_stage_1: undefined,
        error_code_2: undefined,
        error_stage_2: undefined,
        error_code_3: undefined,
        error_stage_3: undefined,
        huy: false,
      });
    }
  }, [open, editing, form]);

  const filteredTeams = useMemo(() => {
    if (!xuongId) return teams;
    return teams.filter((t) => Number(t.workshop_id) === Number(xuongId));
  }, [teams, xuongId]);

  const convertedPreview = useMemo(
    () => calculateErrorQtyConverted(slLoi, maHang),
    [slLoi, maHang],
  );

  const errorCodeOptions = useMemo(
    () =>
      errorCodes.map((e) => ({
        label: `${e.code} — ${e.name}`,
        value: e.code,
      })),
    [errorCodes],
  );

  const stageOptions = useMemo(
    () =>
      stages.map((s) => ({
        label: `${s.name} (${s.code})`,
        value: s.code,
      })),
    [stages],
  );

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      const payload = {
        production_date: values.ngay_sx.format("YYYY-MM-DD"),
        workshop_id: Number(values.xuong_id),
        team_id: Number(values.to_id),
        order_no: cleanTextKey(values.don_hang),
        item_code: cleanTextKey(values.ma_hang),
        error_qty: Number(values.sl_loi ?? 0),
        error_code_1: values.error_code_1 || null,
        error_stage_1: values.error_stage_1 || null,
        error_code_2: values.error_code_2 || null,
        error_stage_2: values.error_stage_2 || null,
        error_code_3: values.error_code_3 || null,
        error_stage_3: values.error_stage_3 || null,
        is_scrapped: Boolean(values.huy),
      };

      setSubmitting(true);
      if (editing?.id) {
        await dataErrorService.update(editing.id, payload);
        notification.success({ message: "Cập nhật dữ liệu lỗi thành công" });
      } else {
        await dataErrorService.create(payload);
        notification.success({ message: "Thêm dữ liệu lỗi thành công" });
      }
      onSuccess();
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      notification.error({
        message: "Lưu dữ liệu lỗi thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={editing ? "Cập nhật dữ liệu lỗi" : "Thêm dữ liệu lỗi"}
      open={open}
      onOk={handleOk}
      onCancel={onCancel}
      confirmLoading={submitting}
      okText="Lưu"
      cancelText="Huỷ"
      width={760}
      destroyOnClose
    >
      <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
        <Row gutter={12}>
          <Col xs={24} sm={8}>
            <Form.Item
              name="ngay_sx"
              label="Ngày sản xuất"
              rules={[
                { required: true, message: "Vui lòng chọn ngày" },
                {
                  validator(_, val: Dayjs | null) {
                    if (val && val.isAfter(dayjs(), "day")) {
                      return Promise.reject(
                        new Error("Không được chọn ngày tương lai"),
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
                disabledDate={(c) => Boolean(c && c.isAfter(dayjs().endOf("day")))}
              />
            </Form.Item>
          </Col>

          <Col xs={24} sm={8}>
            <Form.Item
              name="xuong_id"
              label="Xưởng"
              rules={[{ required: true, message: "Vui lòng chọn xưởng" }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="Chọn xưởng"
                onChange={() => form.setFieldValue("to_id", undefined)}
                options={workshops.map((w) => ({
                  label: `${w.name} (${w.code})`,
                  value: w.id,
                }))}
              />
            </Form.Item>
          </Col>

          <Col xs={24} sm={8}>
            <Form.Item
              name="to_id"
              label="Tổ/nhóm"
              rules={[{ required: true, message: "Vui lòng chọn tổ" }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="Chọn tổ"
                options={filteredTeams.map((t) => ({
                  label: `${t.name} (${t.code})`,
                  value: t.id,
                }))}
              />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item
              name="don_hang"
              label="Đơn hàng"
              rules={[
                { required: true, whitespace: true, message: "Nhập đơn hàng" },
              ]}
            >
              <Input placeholder="Nhập số đơn hàng" />
            </Form.Item>
          </Col>

          <Col xs={24} sm={12}>
            <Form.Item
              name="ma_hang"
              label="Mã hàng"
              rules={[
                { required: true, whitespace: true, message: "Nhập mã hàng" },
              ]}
            >
              <Input placeholder="Nhập mã hàng" />
            </Form.Item>
          </Col>

          <Col xs={24} sm={10}>
            <Form.Item
              name="sl_loi"
              label="SL lỗi"
              rules={[{ required: true, message: "Nhập số lượng lỗi" }]}
            >
              <InputNumber min={0} style={{ width: "100%" }} />
            </Form.Item>
          </Col>

          <Col xs={24} sm={8} style={{ display: "flex", alignItems: "center" }}>
            <div>
              <Text type="secondary" style={{ fontSize: 12, display: "block" }}>
                SL quy đổi dự kiến (bộ → cái)
              </Text>
              <Tag color="blue" style={{ marginTop: 4, fontSize: 13 }}>
                {convertedPreview.toLocaleString("vi-VN")}
              </Tag>
            </div>
          </Col>

          <Col xs={24} sm={6} style={{ display: "flex", alignItems: "center" }}>
            <Form.Item name="huy" valuePropName="checked" style={{ marginBottom: 0 }}>
              <Checkbox>Hàng hủy</Checkbox>
            </Form.Item>
          </Col>
        </Row>

        {[1, 2, 3].map((idx) => (
          <Row gutter={12} key={idx}>
            <Col xs={24} sm={12}>
              <Form.Item
                name={`error_code_${idx}` as keyof FormValues}
                label={`Mã lỗi ${idx}`}
              >
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder={`Chọn mã lỗi ${idx}`}
                  options={errorCodeOptions}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name={`error_stage_${idx}` as keyof FormValues}
                label={`Công đoạn phát sinh ${idx}`}
              >
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder={`Chọn công đoạn PS ${idx}`}
                  options={stageOptions}
                />
              </Form.Item>
            </Col>
          </Row>
        ))}
      </Form>
    </Modal>
  );
};
