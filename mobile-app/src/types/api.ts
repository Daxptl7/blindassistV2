export type AppLanguage = "en" | "hi" | "gu";

export type AppThemeMode = "dark" | "light";

export type PrivacyMode = "PUBLIC" | "PRIVATE";

export type OperationState =
  | "PENDING"
  | "RUNNING"
  | "CANCEL_REQUESTED"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED"
  | "REJECTED";

export interface TerminalStatus {
  terminal_state: "IDLE" | "BUSY" | "SHUTTING_DOWN" | "CLOSED";
  active_mode: string | null;
  active_request_id: string | null;
  pending_request_count: number;
  last_operation_status: string | null;
  retained_request_count: number;
  latest_event_seq?: number;
}

export interface ModeCapability {
  exists: boolean;
  mode: string;
  enabled: boolean;
  module_loaded: boolean | null;
  dependencies_available: boolean | null;
  hardware_available: boolean | null;
  hardware_validated: boolean | null;
  interactive_input_required: boolean;
  cancellation_supported: boolean;
}

export interface CapabilitiesResponse {
  api_version: string;
  gateway_authentication: string;
  terminal: {
    modes: ModeCapability[];
    max_pending: number;
    max_records: number;
    pending_timeout_seconds: number;
    retention_seconds: number;
  };
}

export interface CommandReceipt {
  request_id: string;
  state: OperationState;
  error_code: string | null;
  mode: string | null;
  data: Record<string, unknown>;
}

export interface GatewayEvent {
  seq: number;
  timestamp: number;
  request_id: string | null;
  mode: string | null;
  event_type: "STATE_CHANGED" | "PROGRESS" | "RESULT" | "ERROR";
  data: Record<string, unknown>;
}

export type StartModeParameters =
  | { mode: "1"; lang?: "eng" | "hin" | "guj"; explain?: boolean; privacy?: PrivacyMode }
  | { mode: "2"; prompt?: string; detailed?: boolean; privacy?: PrivacyMode }
  | { mode: "3"; prompt?: string; detailed?: boolean; privacy?: PrivacyMode }
  | { mode: "4"; text?: string; from_lang?: "en" | "hi" | "gu"; to_lang?: "en" | "hi" | "gu"; privacy?: PrivacyMode }
  | { mode: "5"; max_seconds?: number; privacy?: PrivacyMode }
  | { mode: "6"; max_seconds?: number; privacy?: PrivacyMode }
  | { mode: "7"; action?: "location" | "route"; destination?: string; privacy?: PrivacyMode }
  | { mode: "8"; privacy?: PrivacyMode }
  | { mode: "9"; problem?: string; privacy?: PrivacyMode };

export interface AuthMeResponse {
  api_version: string;
  auth_type: "USER_JWT" | "PAIRED_DEVICE" | "LOCAL_BEARER";
  role: "admin" | "user" | "device";
  principal_id: string;
  username: string | null;
  device_id: string | null;
  allowed_commands: string[];
  allowed_modes: string[];
}

export interface LoginResponse {
  api_version: string;
  access_token: string;
  token_type: string;
  expires_in: number;
  user: {
    id: number;
    username: string;
    principal_id: string;
    role: "admin" | "user";
  };
}

export interface PairingClaimResponse {
  api_version: string;
  device_token: string;
  token_type: string;
  device_id: string;
  device_name: string;
  allowed_commands: string[];
  allowed_modes: string[];
  created_at: number;
}

export interface PairedDevice {
  device_id: string;
  user_id: number | null;
  device_name: string;
  allowed_commands: string[];
  allowed_modes: string[];
  revoked_at: number | null;
  created_at: number;
  last_seen_at: number | null;
}

export interface DocumentRecord {
  doc_id: string;
  filename: string;
  suffix: string;
  size_bytes: number;
  tags: Record<string, string>;
  status: "INDEXED" | "FAILED" | "DELETED";
  uploaded_by: string;
  created_at: number;
}

export interface CommandHistoryItem {
  request_id: string;
  command_type: string;
  mode: string | null;
  state: OperationState;
  error_code: string | null;
  created_at: number;
  updated_at: number;
}

export type WsServerMessage =
  | { type: "status"; terminal: TerminalStatus }
  | { type: "event"; event: GatewayEvent }
  | { type: "command"; command: CommandReceipt }
  | { type: "pong" }
  | { type: "error"; code: string };
