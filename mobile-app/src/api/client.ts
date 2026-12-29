import {
  AuthMeResponse,
  CapabilitiesResponse,
  CommandHistoryItem,
  CommandReceipt,
  DocumentRecord,
  GatewayEvent,
  LoginResponse,
  PairedDevice,
  PairingClaimResponse,
  StartModeParameters,
  TerminalStatus,
} from "../types/api";
import { normalizeBaseUrl } from "../storage/authStore";

export class ApiClientError extends Error {
  code: string;
  status: number;

  constructor(code: string, status: number) {
    super(code);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
  }
}

export interface UploadFileAsset {
  uri: string;
  name: string;
  mimeType?: string | null;
  file?: File;
}

export function createRequestId(prefix = "rn"): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

export class BlindAssistApiClient {
  private readonly baseUrl: string;
  private readonly token?: string;

  constructor(baseUrl: string, token?: string) {
    this.baseUrl = normalizeBaseUrl(baseUrl);
    this.token = token;
  }

  private async requestJson<T>(
    path: string,
    options: {
      method?: "GET" | "POST" | "DELETE";
      body?: unknown;
      timeoutMs?: number;
      requireAuth?: boolean;
    } = {},
  ): Promise<T> {
    const { method = "GET", body, timeoutMs = 8000, requireAuth = true } = options;
    const headers: Record<string, string> = {};
    if (requireAuth && this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      const text = await response.text();
      let payload: any = {};
      if (text) {
        try {
          payload = JSON.parse(text);
        } catch {
          payload = {};
        }
      }

      if (!response.ok) {
        const errCode =
          payload?.error?.code ||
          payload?.command?.error_code ||
          `HTTP_${response.status}`;
        throw new ApiClientError(errCode, response.status);
      }
      return payload as T;
    } catch (error: any) {
      if (error instanceof ApiClientError) {
        throw error;
      }
      if (error?.name === "AbortError") {
        throw new ApiClientError("REQUEST_TIMEOUT", 504);
      }
      throw new ApiClientError("NETWORK_UNREACHABLE", 0);
    } finally {
      clearTimeout(timer);
    }
  }

  health(): Promise<{ api_version: string; gateway_state: string; terminal_checked: boolean }> {
    return this.requestJson("/api/v1/health", { requireAuth: false, timeoutMs: 4000 });
  }

  registerAdminOrUser(username: string, password: string): Promise<{ api_version: string; user: LoginResponse["user"] }> {
    return this.requestJson("/api/v1/auth/register", {
      method: "POST",
      body: { username, password },
      requireAuth: Boolean(this.token),
    });
  }

  login(username: string, password: string): Promise<LoginResponse> {
    return this.requestJson("/api/v1/auth/login", {
      method: "POST",
      body: { username, password },
      requireAuth: false,
    });
  }

  me(): Promise<AuthMeResponse> {
    return this.requestJson("/api/v1/auth/me");
  }

  claimPairingCode(pairingCode: string, deviceName: string): Promise<PairingClaimResponse> {
    return this.requestJson("/api/v1/pairing/claim", {
      method: "POST",
      body: { pairing_code: pairingCode.trim(), device_name: deviceName.trim() || "Companion Phone" },
      requireAuth: false,
    });
  }

  createPairingCode(deviceName = "Companion Phone", ttlSeconds = 300): Promise<{
    pairing_code: string;
    device_name: string;
    expires_in: number;
  }> {
    return this.requestJson("/api/v1/pairing/code", {
      method: "POST",
      body: { device_name: deviceName, ttl_seconds: ttlSeconds },
    });
  }

  listPairedDevices(): Promise<{ devices: PairedDevice[] }> {
    return this.requestJson("/api/v1/pairing/devices");
  }

  revokePairedDevice(deviceId: string): Promise<{ revoked: boolean; device_id: string }> {
    return this.requestJson(`/api/v1/pairing/devices/${encodeURIComponent(deviceId)}`, {
      method: "DELETE",
    });
  }

  getStatus(): Promise<{ api_version: string; terminal: TerminalStatus }> {
    return this.requestJson("/api/v1/device/status");
  }

  getCapabilities(): Promise<CapabilitiesResponse> {
    return this.requestJson("/api/v1/device/capabilities");
  }

  startMode(
    parameters: StartModeParameters,
    requestId: string = createRequestId("cmd"),
  ): Promise<{ api_version: string; command: CommandReceipt }> {
    return this.requestJson("/api/v1/commands", {
      method: "POST",
      body: {
        request_id: requestId,
        command_type: "START_MODE",
        parameters,
      },
    });
  }

  getOperation(requestId: string): Promise<{ api_version: string; command: CommandReceipt }> {
    return this.requestJson(`/api/v1/commands/${encodeURIComponent(requestId)}`);
  }

  cancelOperation(
    targetRequestId: string,
    requestId: string = createRequestId("cancel"),
  ): Promise<{ api_version: string; command: CommandReceipt }> {
    return this.requestJson(`/api/v1/commands/${encodeURIComponent(targetRequestId)}/cancel`, {
      method: "POST",
      body: { request_id: requestId },
    });
  }

  shutdownDevice(
    requestId: string = createRequestId("shutdown"),
  ): Promise<{ api_version: string; command: CommandReceipt }> {
    return this.requestJson("/api/v1/commands", {
      method: "POST",
      body: {
        request_id: requestId,
        command_type: "SHUTDOWN_TERMINAL",
        parameters: {},
      },
    });
  }

  getEvents(sinceSeq = 0, limit = 50): Promise<{ events: GatewayEvent[]; latest_seq: number }> {
    return this.requestJson(`/api/v1/events?since_seq=${sinceSeq}&limit=${limit}`);
  }

  getHistory(limit = 30): Promise<{ commands: CommandHistoryItem[] }> {
    return this.requestJson(`/api/v1/history?limit=${limit}`);
  }

  listDocuments(): Promise<{ documents: DocumentRecord[] }> {
    return this.requestJson("/api/v1/documents");
  }

  async uploadDocument(
    asset: UploadFileAsset,
    tags: { standard?: string; subject?: string; chapter?: string } = {},
  ): Promise<{ document: DocumentRecord }> {
    const form = new FormData();
    if (asset.file) {
      form.append("file", asset.file, asset.name);
    } else {
      form.append("file", {
        uri: asset.uri,
        name: asset.name,
        type: asset.mimeType || "text/plain",
      } as unknown as Blob);
    }
    if (tags.standard?.trim()) form.append("standard", tags.standard.trim());
    if (tags.subject?.trim()) form.append("subject", tags.subject.trim());
    if (tags.chapter?.trim()) form.append("chapter", tags.chapter.trim());

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(`${this.baseUrl}/api/v1/documents`, {
        method: "POST",
        headers: this.token ? { Authorization: `Bearer ${this.token}` } : {},
        body: form,
        signal: controller.signal,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new ApiClientError(data?.error?.code || `HTTP_${response.status}`, response.status);
      }
      return data as { document: DocumentRecord };
    } catch (error: any) {
      if (error instanceof ApiClientError) throw error;
      if (error?.name === "AbortError") throw new ApiClientError("REQUEST_TIMEOUT", 504);
      throw new ApiClientError("NETWORK_UNREACHABLE", 0);
    } finally {
      clearTimeout(timer);
    }
  }

  deleteDocument(docId: string): Promise<{ deleted: boolean; doc_id: string }> {
    return this.requestJson(`/api/v1/documents/${encodeURIComponent(docId)}`, {
      method: "DELETE",
    });
  }

  ragAsk(query: string, topK = 3): Promise<{ query: string; answer: string }> {
    return this.requestJson("/api/v1/rag/ask", {
      method: "POST",
      body: { query, top_k: topK },
      timeoutMs: 25000,
    });
  }
}
