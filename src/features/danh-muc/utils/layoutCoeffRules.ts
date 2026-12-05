export function canEditLayoutDimensions(itemCode?: string | null): boolean {
  const code = String(itemCode ?? "").trim().toUpperCase();
  if (code.length < 10) return false;
  return code[9] === "0" || code.slice(9, 11) === "S1";
}
