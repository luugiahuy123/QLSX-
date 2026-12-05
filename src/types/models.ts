export interface UserModule {
  id: number;
  name: string;
  code: string;
  description?: string;
}

export interface Role {
  id: number;
  name: string;
  code: string;
}

export interface Department {
  id: number;
  name: string;
  code: string;
  description?: string | null;
}

export interface Position {
  id: number;
  name: string;
}

export interface User {
  id: number;
  name: string;
  full_name?: string;
  msnv?: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  department_id?: number | null;
  position_id?: number | null;
  position_detail?: string | null;
  division?: string | null;
  is_admin?: boolean | number | string;
  is_first_password_changed?: boolean | number | string;
  avatar?: string | null;
  avatar_url?: string | null;
  signature?: string | null;
  signature_url?: string | null;
  department?: Department | null;
  position?: Position | null;
  roles?: Role[];
  modules?: UserModule[];
}

export interface UserModuleWithRoles extends UserModule {
  roles?: Role[];
}

export interface ActionItem {
  id: number;
  name: string;
  code: string;
}

export interface PermissionItem {
  id: number;
  module_id: number;
  action_id: number;
  code?: string;
  module?: UserModule;
  action?: ActionItem;
}

export interface RolePermissionRecord {
  id: number;
  role_id: number;
  permission_id: number;
  role?: Role;
  permission?: PermissionItem;
}

export interface UserRoleRecord {
  id: number;
  user_id: number;
  role_id: number;
  module_id: number | null;
}

export interface Workshop {
  id: number;
  name: string;
  code: string;
}

export interface Team {
  id: number;
  name: string;
  code: string;
  workshop_id: number;
  workshop?: Workshop | null;
}

export interface Stage {
  id: number;
  name: string;
  code: string;
  abbr?: string | null;
}

export interface ErrorCode {
  id: number;
  code: string;
  name: string;
}

export interface StandardCoefficient {
  id: number;
  item_code: string;
  coefficient: number | string;
}

export interface LayoutCoefficient {
  id: number;
  item_code: string;
  bundle?: string | number | null;
  L?: number | string | null;
  W?: number | string | null;
  H?: number | string | null;
  coefficient?: number | string | null;
  layout_ratio?: number | string | null;
}

export interface StandardDailyProductivity {
  team_id: number;
  std_qty: number | null;
  updated_by?: string | null;
  updated_at?: string | null;
  team?: Team | null;
}

export interface LayoutStandardProductivity {
  team_id: number;
  layout_std_qty: number | null;
  updated_by?: string | null;
  updated_at?: string | null;
  team?: Team | null;
}

export interface StandardProductArea {
  id: number;
  standard_area: number;
  is_selected: boolean | number;
  updated_by?: string | null;
  updated_at?: string | null;
}

export interface ProductivityEntry {
  id: number;
  production_date: string;
  work_date?: string;
  working_date?: string;
  entry_date?: string;
  report_date?: string;
  date?: string;
  workshop_id: number;
  team_id: number;
  order_no: string;
  item_code: string;
  qty_actual: number;
  qty_actual_converted?: number | null;
  qty_standard_product?: number | null;
  qty_standard_output?: number | null;
  qty_layout_output?: number | null;
  created_by_name?: string | null;
  created_at?: string | null;
  workshop?: Workshop | null;
  team?: Team | null;
}

export interface DataErrorRecord {
  id: number;
  production_date: string;
  workshop_id: number;
  team_id: number;
  order_no: string;
  item_code: string;
  error_qty: number;
  error_qty_converted?: number | null;
  error_code_1?: string | null;
  error_stage_1?: string | null;
  error_type_1?: string | null;
  error_code_2?: string | null;
  error_stage_2?: string | null;
  error_type_2?: string | null;
  error_code_3?: string | null;
  error_stage_3?: string | null;
  error_type_3?: string | null;
  is_scrapped?: boolean | number;
  created_at?: string | null;
  workshop?: Workshop | null;
  team?: Team | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  current_page?: number;
  last_page?: number;
  total?: number;
  per_page?: number;
  meta?: {
    current_page?: number;
    last_page?: number;
    total?: number;
    per_page?: number;
  };
}
