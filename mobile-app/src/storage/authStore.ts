import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { AppLanguage, AppThemeMode } from "../types/api";

const SESSION_KEY = "blindassist_session_v1";

export interface StoredSession {
  baseUrl: string;
  token: string;
  label: string;
  language: AppLanguage;
  themeMode?: AppThemeMode;
}

export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) {
    return "";
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `http://${trimmed}`;
}

export function toWebSocketUrl(baseUrl: string, token: string): string {
  const normalized = normalizeBaseUrl(baseUrl);
  const wsBase = normalized.replace(/^http:\/\//i, "ws://").replace(/^https:\/\//i, "wss://");
  return `${wsBase}/api/v1/ws?token=${encodeURIComponent(token)}`;
}

export async function loadSession(): Promise<StoredSession | null> {
  try {
    const raw =
      Platform.OS === "web"
        ? globalThis.localStorage?.getItem(SESSION_KEY)
        : await SecureStore.getItemAsync(SESSION_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (!parsed.baseUrl || !parsed.token) {
      return null;
    }
    return {
      baseUrl: normalizeBaseUrl(parsed.baseUrl),
      token: parsed.token,
      label: parsed.label || "BlindAssist Terminal",
      language: parsed.language === "hi" || parsed.language === "gu" ? parsed.language : "en",
      themeMode: parsed.themeMode === "dark" ? "dark" : "light",
    };
  } catch {
    return null;
  }
}

export async function saveSession(session: StoredSession): Promise<void> {
  const serialized = JSON.stringify({
    ...session,
    baseUrl: normalizeBaseUrl(session.baseUrl),
  });
  if (Platform.OS === "web") {
    globalThis.localStorage?.setItem(SESSION_KEY, serialized);
    return;
  }
  await SecureStore.setItemAsync(SESSION_KEY, serialized);
}

export async function clearSession(): Promise<void> {
  if (Platform.OS === "web") {
    globalThis.localStorage?.removeItem(SESSION_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(SESSION_KEY);
}
