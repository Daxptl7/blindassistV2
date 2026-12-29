import React, { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { ApiClientError, BlindAssistApiClient } from "../api/client";
import { confirmShutdownDevice } from "../components/ActiveModeCard";
import { AccessibleButton, GeoIcon, GlassCard } from "../components/AccessibleUI";
import { STRINGS } from "../i18n/strings";
import { useAppTheme } from "../theme/accessibility";
import { AppLanguage, AuthMeResponse, CommandHistoryItem, PairedDevice } from "../types/api";

interface SettingsScreenProps {
  client: BlindAssistApiClient;
  baseUrl: string;
  label?: string;
  language: AppLanguage;
  onLanguageChange: (lang: AppLanguage) => void;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

export function SettingsScreen({
  client,
  baseUrl,
  label,
  language,
  onLanguageChange,
  onToggleTheme,
  onSignOut,
}: SettingsScreenProps) {
  const { themeMode, colors, styles: sharedStyles } = useAppTheme();
  const t = STRINGS[language];
  const [me, setMe] = useState<AuthMeResponse | null>(null);
  const [history, setHistory] = useState<CommandHistoryItem[]>([]);
  const [devices, setDevices] = useState<PairedDevice[]>([]);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [meRes, histRes] = await Promise.all([client.me(), client.getHistory(15)]);
      setMe(meRes);
      setHistory(histRes.commands);
      if (meRes.role === "admin") {
        const devRes = await client.listPairedDevices();
        setDevices(devRes.devices);
      }
    } catch {
      // Preserve existing state
    }
  }, [client]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleGenerateCode = async () => {
    setNotice(null);
    try {
      const res = await client.createPairingCode("React Native Companion", 300);
      setGeneratedCode(res.pairing_code);
    } catch (err) {
      setNotice(err instanceof ApiClientError ? `Error: ${err.code}` : "Failed to generate code.");
    }
  };

  const handleRevoke = async (deviceId: string) => {
    try {
      await client.revokePairedDevice(deviceId);
      await loadAll();
    } catch (err) {
      setNotice(err instanceof ApiClientError ? `Revoke failed: ${err.code}` : "Revoke failed.");
    }
  };

  const handleCreateUser = async () => {
    if (!newUsername.trim() || newPassword.length < 8) {
      setNotice("Enter username (min 3 chars) and password (min 8 chars).");
      return;
    }
    setNotice(null);
    try {
      const res = await client.registerAdminOrUser(newUsername.trim(), newPassword);
      setNotice(`Created user '${res.user.username}' (${res.user.role}).`);
      setNewUsername("");
      setNewPassword("");
    } catch (err) {
      setNotice(err instanceof ApiClientError ? `User error: ${err.code}` : "Failed to create user.");
    }
  };

  const handleShutdown = async () => {
    setNotice(null);
    try {
      await client.shutdownDevice();
      setNotice(t.shutdownSent);
    } catch (err) {
      setNotice(err instanceof ApiClientError ? `Shutdown failed: ${err.code}` : "Shutdown failed.");
    }
  };

  const displayName = me?.principal_id || label || "BlindAssist Terminal";
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <ScrollView style={sharedStyles.screen} contentContainerStyle={sharedStyles.scrollContent}>
      {/* Profile Hero Card matching reference Screen 3 */}
      <GlassCard>
        <View style={styles.profileRow}>
          <View style={[styles.profileAvatar, { backgroundColor: colors.accentBg, borderColor: colors.accentBorder }]}>
            <Text style={[styles.profileInitials, { color: colors.accent }]}>{initials}</Text>
          </View>
          <View style={styles.profileMeta}>
            <View style={styles.nameRow}>
              <Text style={sharedStyles.heading} numberOfLines={1}>
                {displayName}
              </Text>
              {me?.role === "admin" ? (
                <View style={[styles.rolePill, { backgroundColor: colors.accentBg }]}>
                  <Text style={[styles.rolePillText, { color: colors.accent }]}>ADMIN</Text>
                </View>
              ) : null}
            </View>
            <Text style={sharedStyles.mutedText} numberOfLines={1}>
              {baseUrl}
            </Text>
            <View style={styles.profileActions}>
              <Pressable
                onPress={onToggleTheme}
                accessible
                accessibilityRole="button"
                accessibilityLabel={t.themeTitle}
                style={[styles.miniPillBtn, { backgroundColor: colors.surfaceAlt, borderColor: colors.borderMuted }]}
              >
                <GeoIcon name={themeMode === "dark" ? "sun" : "moon"} color={colors.text} size={13} />
                <Text style={[styles.miniPillText, { color: colors.text }]}>
                  {themeMode === "dark" ? t.themeLight : t.themeDark}
                </Text>
              </Pressable>
              <Pressable
                onPress={onSignOut}
                accessible
                accessibilityRole="button"
                accessibilityLabel={t.disconnect}
                style={[styles.miniPillBtn, { backgroundColor: colors.dangerBg, borderColor: colors.dangerBg }]}
              >
                <GeoIcon name="logout" color={colors.danger} size={13} />
                <Text style={[styles.miniPillText, { color: colors.danger }]}>Sign Out</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </GlassCard>

      {/* Atmospheric Highlight Appearance Toggle Banner */}
      <Pressable
        onPress={onToggleTheme}
        accessible
        accessibilityRole="switch"
        accessibilityLabel={`${t.themeTitle}: ${themeMode === "dark" ? t.themeDark : t.themeLight}`}
        accessibilityState={{ checked: themeMode === "dark" }}
      >
        <GlassCard variant="banner">
          <View style={styles.bannerRow}>
            <View style={[styles.bannerIconCircle, { backgroundColor: colors.accentBg }]}>
              <GeoIcon name={themeMode === "dark" ? "moon" : "sun"} color={colors.accent} size={19} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={sharedStyles.subheading}>{t.themeTitle}</Text>
              <Text style={sharedStyles.mutedText}>
                {themeMode === "dark" ? `${t.themeDark} active • Tap for ${t.themeLight}` : `${t.themeLight} active • Tap for ${t.themeDark}`}
              </Text>
            </View>
            <View
              style={[
                styles.themeSwitchPill,
                {
                  backgroundColor: themeMode === "dark" ? colors.accent : colors.surfaceStrong,
                  borderColor: colors.borderBright,
                },
              ]}
            >
              <View
                style={[
                  styles.themeSwitchKnob,
                  {
                    backgroundColor: themeMode === "dark" ? colors.accentText : colors.accent,
                    alignSelf: themeMode === "dark" ? "flex-end" : "flex-start",
                  },
                ]}
              />
            </View>
          </View>
        </GlassCard>
      </Pressable>

      {/* Unified Grouped Preferences Card */}
      <GlassCard style={{ paddingVertical: 8 }}>
        <View style={styles.groupRow}>
          <View style={[styles.groupIcon, { backgroundColor: colors.surfaceAlt }]}>
            <GeoIcon name="translate" color={colors.accent} size={16} />
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={sharedStyles.label}>Language / भाषा / ભાષા</Text>
            <View style={sharedStyles.row}>
              {(["en", "hi", "gu"] as AppLanguage[]).map((code) => (
                <Pressable
                  key={code}
                  onPress={() => onLanguageChange(code)}
                  style={[
                    styles.langPill,
                    {
                      backgroundColor: language === code ? colors.accent : colors.surfaceAlt,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: "700",
                      color: language === code ? colors.accentText : colors.textMuted,
                    }}
                  >
                    {code === "en" ? "English" : code === "hi" ? "हिन्दी" : "ગુજરાતી"}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        <View style={[styles.groupRow, styles.groupDivider, { borderTopColor: colors.borderMuted }]}>
          <View style={[styles.groupIcon, { backgroundColor: colors.surfaceAlt }]}>
            <GeoIcon name="device" color={colors.text} size={16} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={sharedStyles.label}>Session Details</Text>
            <Text style={sharedStyles.mutedText}>
              {me ? `${me.auth_type} (${me.role}) • ${me.principal_id}` : baseUrl}
            </Text>
          </View>
          <GeoIcon name="chevron" color={colors.textMuted} size={13} />
        </View>

        <Pressable
          onPress={loadAll}
          style={[styles.groupRow, styles.groupDivider, { borderTopColor: colors.borderMuted }]}
        >
          <View style={[styles.groupIcon, { backgroundColor: colors.surfaceAlt }]}>
            <GeoIcon name="sparkle" color={colors.accent} size={16} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={sharedStyles.label}>Refresh Companion Sync</Text>
            <Text style={sharedStyles.mutedText}>Reload account, paired devices & history</Text>
          </View>
          <GeoIcon name="chevron" color={colors.textMuted} size={13} />
        </Pressable>

        <Pressable
          onPress={() => confirmShutdownDevice(language, handleShutdown)}
          accessible
          accessibilityRole="button"
          accessibilityLabel={t.shutdownDevice}
          style={[styles.groupRow, styles.groupDivider, { borderTopColor: colors.borderMuted }]}
        >
          <View style={[styles.groupIcon, { backgroundColor: colors.dangerBg }]}>
            <GeoIcon name="logout" color={colors.danger} size={16} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[sharedStyles.label, { color: colors.danger }]}>{t.shutdownDevice}</Text>
            <Text style={sharedStyles.mutedText}>Stop active mode and terminate main.py cleanly</Text>
          </View>
          <GeoIcon name="chevron" color={colors.danger} size={13} />
        </Pressable>
      </GlassCard>

      {me?.role === "admin" ? (
        <>
          <GlassCard>
            <Text style={sharedStyles.subheading}>{t.pairingAdminTitle}</Text>
            <AccessibleButton title={t.generateCode} variant="primary" onPress={handleGenerateCode} />
            {generatedCode ? (
              <View style={[styles.codeBox, { backgroundColor: colors.inputBg, borderColor: colors.accentBorder }]}>
                <Text
                  accessible
                  accessibilityLiveRegion="polite"
                  style={[sharedStyles.heading, { color: colors.accent, textAlign: "center", letterSpacing: 2 }]}
                >
                  {generatedCode}
                </Text>
              </View>
            ) : null}
            {devices.map((dev) => (
              <View
                key={dev.device_id}
                style={[styles.subCard, { backgroundColor: colors.surfaceAlt, borderColor: colors.borderMuted }]}
              >
                <View style={styles.deviceTop}>
                  <Text style={sharedStyles.label}>{dev.device_name}</Text>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "800",
                      color: dev.revoked_at ? colors.danger : colors.success,
                    }}
                  >
                    {dev.revoked_at ? "REVOKED" : "ACTIVE"}
                  </Text>
                </View>
                <Text style={sharedStyles.mutedText}>ID: {dev.device_id}</Text>
                {!dev.revoked_at ? (
                  <AccessibleButton
                    title={`Revoke ${dev.device_name}`}
                    variant="danger"
                    onPress={() => handleRevoke(dev.device_id)}
                  />
                ) : null}
              </View>
            ))}
          </GlassCard>

          <GlassCard>
            <Text style={sharedStyles.subheading}>{t.createUserTitle}</Text>
            <TextInput
              style={sharedStyles.input}
              value={newUsername}
              onChangeText={setNewUsername}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={t.usernameLabel}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t.usernameLabel}
            />
            <TextInput
              style={sharedStyles.input}
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              placeholder={t.passwordLabel}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t.passwordLabel}
            />
            <AccessibleButton title={t.createUserButton} variant="primary" onPress={handleCreateUser} />
          </GlassCard>
        </>
      ) : null}

      {notice ? (
        <GlassCard variant="banner" highlightColor={colors.accentBorder}>
          <View accessible accessibilityLiveRegion="polite">
            <Text style={[sharedStyles.bodyText, { fontWeight: "600" }]}>{notice}</Text>
          </View>
        </GlassCard>
      ) : null}

      <GlassCard>
        <Text style={sharedStyles.subheading}>{t.historyTitle}</Text>
        {history.length === 0 ? (
          <Text style={sharedStyles.mutedText}>No command history yet.</Text>
        ) : (
          history.map((item, idx) => (
            <View
              key={item.request_id}
              style={[
                styles.historyRow,
                idx > 0 ? { borderTopWidth: 1, borderTopColor: colors.borderMuted, paddingTop: 10 } : null,
              ]}
            >
              <Text style={sharedStyles.bodyText}>
                {item.command_type} {item.mode ? `(Mode ${item.mode})` : ""} → {item.state}
              </Text>
              <Text style={sharedStyles.mutedText}>
                {item.request_id} {item.error_code ? `• ${item.error_code}` : ""}
              </Text>
            </View>
          ))
        )}
      </GlassCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  profileAvatar: {
    width: 66,
    height: 66,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  profileInitials: {
    fontSize: 22,
    fontWeight: "800",
  },
  profileMeta: {
    flex: 1,
    gap: 4,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rolePill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  rolePillText: {
    fontSize: 10,
    fontWeight: "800",
  },
  profileActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  miniPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  miniPillText: {
    fontSize: 12,
    fontWeight: "700",
  },
  bannerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  bannerIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  themeSwitchPill: {
    width: 48,
    height: 28,
    borderRadius: 999,
    borderWidth: 1,
    padding: 3,
    justifyContent: "center",
  },
  themeSwitchKnob: {
    width: 20,
    height: 20,
    borderRadius: 999,
  },
  groupRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  groupDivider: {
    borderTopWidth: 1,
  },
  groupIcon: {
    width: 36,
    height: 36,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  langPill: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 7,
    alignItems: "center",
  },
  codeBox: {
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  subCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
    gap: 8,
  },
  deviceTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  historyRow: {
    paddingBottom: 6,
  },
});
