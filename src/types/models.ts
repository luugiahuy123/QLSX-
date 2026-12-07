export interface UserModule {
  id: string;
  name: string;
  code: string;
  description?: string;
}

export interface Role {
  id: string;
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
  id: string;
  name: string;
  code: string;
}

export interface PermissionItem {
  id: string;
  module_id: string;
  action_id: string;
  code?: string;
  module?: UserModule;
  action?: ActionItem;
}

export interface RolePermissionRecord {
  id: string;
  role_id: string;
  permission_id: string;
  role?: Role;
  permission?: PermissionItem;
}

export interface UserRoleRecord {
  id: string;
  user_id: number;
  role_id: string;
  module_id: string | null;
}

export interface Workshop {
  id: string;
  name: string;
  code: string;
  created_at?: string | null;
  updated_at?: string | null;
  is_active?: boolean;
}

export interface Team {
  id: string;
  name: string;
  code: string;
  workshop_id: string;
  created_at?: string | null;
  updated_at?: string | null;
  is_active?: boolean;
  workshop?: Workshop | null;
}

export interface Stage {
  id: string;
  name: string;
  code: string;
  abbr?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface ErrorCode {
  id: string;
  code: string;
  name: string;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface StandardCoefficient {
  id: string;
  item_code: string;
  coefficient: number | string;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface LayoutCoefficient {
  id: string;
  item_code: string;
  bundle?: string | number | null;
  L?: number | string | null;
  W?: number | string | null;
  H?: number | string | null;
  coefficient?: number | string | null;
  layout_ratio?: number | string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface StandardDailyProductivity {
  id?: string;
  team_id: string;
  std_qty: string | number | null;
  updated_by?: string | null;
  updated_by_user_id?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
  team?: Team | null;
}

export interface LayoutStandardProductivity {
  id?: string;
  team_id: string;
  layout_std_qty: string | number | null;
  updated_by?: string | null;
  updated_by_user_id?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
  team?: Team | null;
}

export interface StandardProductArea {
  id: string;
  standard_area: string | number | null;
  is_selected: boolean;
  updated_by?: string | null;
  updated_by_user_id?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface ProductivityCalculationInfo {
  standard_coefficient?: number | null;
  layout_ratio?: number | null;
  layout_key11?: string | null;
  qty_standard_product_calculated?: number | null;
  qty_layout_output_calculated?: number | null;
  missing_standard?: boolean;
  missing_layout?: boolean;
}

export interface ProductivityEntry {
  id: string;
  production_date: string;
  work_date?: string;
  working_date?: string;
  entry_date?: string;
  report_date?: string;
  date?: string;
  workshop_id: string;
  team_id: string;
  order_no: string;
  item_code: string;
  qty_actual: number;
  qty_actual_converted?: string | number | null;
  qty_standard_product?: string | number | null;
  qty_standard_output?: string | number | null;
  qty_layout_output?: string | number | null;
  created_by_name?: string | null;
  created_by_user_id?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
  calculation?: ProductivityCalculationInfo | null;
  workshop?: Workshop | null;
  team?: Team | null;
}

export interface DataErrorRecord {
  id: string;
  production_date: string;
  workshop_id: string;
  team_id: string;
  order_no: string;
  item_code: string;
  error_qty: number;
  error_qty_converted?: string | number | null;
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
  updated_at?: string | null;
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
