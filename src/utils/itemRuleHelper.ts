export interface ItemRuleValidationResult {
  ok: boolean;
  group: string;
  rule: string;
  errors: string[];
}

const ALLOWED_SLBXF_RULES: Record<string, Set<string>> = {
  S: new Set(["S1", "S2", "S3", "S4", "S5", "S6"]),
  L: new Set(["L2", "L3", "L4", "L5"]),
  B: new Set(["B2", "B3", "B4", "B5"]),
  X: new Set(["X1", "X2", "X3", "X4", "X5", "X6"]),
  F: new Set(["F1"]),
};

export function validateItemCodeRule(
  itemCode?: string | null,
): ItemRuleValidationResult {
  const s = String(itemCode ?? "").trim();
  const errors: string[] = [];

  if (s.length < 11) {
    errors.push("Mã hàng phải có tối thiểu 11 ký tự.");
    return { ok: false, group: "", rule: "", errors };
  }

  const group = s[9];
  const allowedGroups = new Set(["0", "S", "L", "B", "X", "F"]);
  if (!allowedGroups.has(group)) {
    errors.push(
      `Ký tự thứ 10 ('${group}') không hợp lệ. Chỉ chấp nhận 0, S, L, B, X, F.`,
    );
    return { ok: false, group, rule: s.slice(9, 11), errors };
  }

  if (group === "0") {
    const ch11 = s[10];
    const ruleToken = `0${ch11}`;
    if (!/^[1-6]$/.test(ch11)) {
      errors.push(
        `Mã nhóm '0' yêu cầu ký tự thứ 11 từ '1' đến '6' (nhận '${ch11}').`,
      );
    }
    return { ok: errors.length === 0, group, rule: ruleToken, errors };
  }

  const ruleToken = s.slice(9, 11);
  if (!/^[SLBXF][0-9]$/.test(ruleToken)) {
    errors.push(`Cặp ký tự 10–11 ('${ruleToken}') không đúng định dạng.`);
  } else if (!ALLOWED_SLBXF_RULES[group]?.has(ruleToken)) {
    errors.push(`Quy tắc '${ruleToken}' không được phép cho nhóm '${group}'.`);
  }

  return { ok: errors.length === 0, group, rule: ruleToken, errors };
}

export function isRulePresent(itemCode?: string | null): boolean {
  return validateItemCodeRule(itemCode).ok;
}
