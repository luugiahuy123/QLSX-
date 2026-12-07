import hrApiClient from "./api/hrApiClient";

export interface HrCurrentAssignment {
  orgUnitName: string | null;
  jobTitleName: string | null;
  jobPositionName: string | null;
}

export interface HrEmployeeProfile {
  employeeCode: string;
  fullName: string;
  companyEmail: string | null;
  companyId: number | null;
  avatarPath: string | null;
  currentAssignment: HrCurrentAssignment | null;
}

function asTrimmedString(val: unknown): string | null {
  if (typeof val !== "string") return null;
  const clean = val.trim();
  return clean || null;
}

function asNullableNumber(val: unknown): number | null {
  if (val === undefined || val === null || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

/**
 * Chỉ trích xuất đúng 8 trường cần thiết cho QLSX, loại bỏ toàn bộ dữ liệu nhân sự nhạy cảm.
 */
export function pickHrEmployeeProfile(raw: unknown): HrEmployeeProfile | null {
  if (!raw || typeof raw !== "object") return null;
  const envelope = raw as Record<string, unknown>;
  const source =
    envelope.data && typeof envelope.data === "object"
      ? (envelope.data as Record<string, unknown>)
      : envelope;

  const employeeCode = asTrimmedString(source.employeeCode);
  const fullName = asTrimmedString(source.fullName);
  if (!employeeCode && !fullName) return null;

  const rawAssign =
    source.currentAssignment && typeof source.currentAssignment === "object"
      ? (source.currentAssignment as Record<string, unknown>)
      : null;

  const currentAssignment: HrCurrentAssignment | null = rawAssign
    ? {
        orgUnitName: asTrimmedString(rawAssign.orgUnitName),
        jobTitleName: asTrimmedString(rawAssign.jobTitleName),
        jobPositionName: asTrimmedString(rawAssign.jobPositionName),
      }
    : null;

  return {
    employeeCode: employeeCode || "",
    fullName: fullName || "",
    companyEmail: asTrimmedString(source.companyEmail),
    companyId: asNullableNumber(source.companyId),
    avatarPath: asTrimmedString(source.avatarPath),
    currentAssignment,
  };
}

export const hrProfileService = {
  async getEmployeeByCode(
    employeeCode: string,
  ): Promise<HrEmployeeProfile | null> {
    const cleanCode = employeeCode.trim();
    if (!cleanCode) return null;
    const { data } = await hrApiClient.get<unknown>(
      `/Employees/by-code/${encodeURIComponent(cleanCode)}`,
    );
    return pickHrEmployeeProfile(data);
  },
};
