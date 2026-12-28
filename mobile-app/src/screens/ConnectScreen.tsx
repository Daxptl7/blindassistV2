import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { ApiClientError, BlindAssistApiClient } from "../api/client";
import { AccessibleButton, GeoIcon, GlassCard } from "../components/AccessibleUI";
import { STRINGS } from "../i18n/strings";
import { normalizeBaseUrl } from "../storage/authStore";
import { useAppTheme } from "../theme/accessibility";
import { AppLanguage } from "../types/api";

interface ConnectScreenProps {
  initialBaseUrl: string;
  language: AppLanguage;
  onLanguageChange: (lang: AppLanguage) => void;
  onAuthenticated: (baseUrl: string, token: string, label: string) => void;
}

export function ConnectScreen({
  initialBaseUrl,
  language,
  onLanguageChange,
  onAuthenticated,
}: ConnectScreenProps) {
  const { colors, styles: sharedStyles } = useAppTheme();
  const t = STRINGS[language];
  const [url, setUrl] = useState(initialBaseUrl || "http://192.168.1.50:8765");
  const [tab, setTab] = useState<"pair" | "login">("pair");
  const [pairingCode, setPairingCode] = useState("");
  const [deviceName, setDeviceName] = useState("BlindAssist Phone");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const checkHealth = async () => {
    const base = normalizeBaseUrl(url);
    if (!base) {
      setFeedback("Enter a valid device Wi-Fi URL.");
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await new BlindAssistApiClient(base).health();
      setFeedback(`Gateway reachable (API v${res.api_version}, state: ${res.gateway_state}).`);
    } catch (err) {
      setFeedback(err instanceof ApiClientError ? `Connection failed: ${err.code}` : "Connection failed.");
    } finally {
      setBusy(false);
    }
  };

  const handlePair = async () => {
    const base = normalizeBaseUrl(url);
    if (!base || !pairingCode.trim()) {
      setFeedback("Enter both the device URL and pairing code.");
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await new BlindAssistApiClient(base).claimPairingCode(pairingCode, deviceName);
      onAuthenticated(base, res.device_token, res.device_name);
    } catch (err) {
      setFeedback(err instanceof ApiClientError ? `Pairing failed: ${err.code}` : "Pairing failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (isRegister: boolean) => {
    const base = normalizeBaseUrl(url);
    if (!base || !username.trim() || password.length < 8) {
      setFeedback("Enter URL, username, and password (at least 8 characters).");
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const client = new BlindAssistApiClient(base);
      if (isRegister) {
        await client.registerAdminOrUser(username.trim(), password);
      }
      const login = await client.login(username.trim(), password);
      onAuthenticated(base, login.access_token, login.user.username);
    } catch (err) {
      setFeedback(err instanceof ApiClientError ? `Auth failed: ${err.code}` : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={sharedStyles.screen}
      contentContainerStyle={[sharedStyles.scrollContent, { paddingBottom: 40 }]}
    >
      <GlassCard variant="banner">
        <View style={styles.welcomeTop}>
          <View style={[styles.welcomeIcon, { backgroundColor: colors.accentBg }]}>
            <GeoIcon name="sparkle" color={colors.accent} size={22} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={sharedStyles.heading}>{t.connectTitle}</Text>
            <Text style={sharedStyles.mutedText}>
              Pair your phone over local Wi-Fi to control BlindAssist modes, textbooks, and audio.
            </Text>
          </View>
        </View>
        <View style={sharedStyles.row}>
          {(["en", "hi", "gu"] as AppLanguage[]).map((code) => (
            <Pressable
              key={code}
              onPress={() => onLanguageChange(code)}
              style={[
                styles.langPill,
                {
                  backgroundColor: language === code ? colors.accent : colors.surfaceStrong,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "700",
                  color: language === code ? colors.accentText : colors.textMuted,
                }}
              >
                {code === "en" ? "English" : code === "hi" ? "हिन्दी" : "ગુજરાતી"}
              </Text>
            </Pressable>
          ))}
        </View>
      </GlassCard>

      <GlassCard>
        <Text style={sharedStyles.label}>{t.serverUrlLabel}</Text>
        <TextInput
          style={sharedStyles.input}
          value={url}
          onChangeText={setUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="http://172.20.10.3:8765"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={t.serverUrlLabel}
        />
        <AccessibleButton title={t.testConnection} onPress={checkHealth} disabled={busy} />
      </GlassCard>

      <View
        style={[
          styles.segmentContainer,
          {
            backgroundColor: colors.surfaceStrong,
            borderColor: colors.border,
          },
        ]}
      >
        <Pressable
          onPress={() => setTab("pair")}
          style={[styles.segmentItem, tab === "pair" ? { backgroundColor: colors.accent } : null]}
        >
          <Text style={[styles.segmentText, { color: tab === "pair" ? colors.accentText : colors.textMuted }]}>
            {t.pairTab}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab("login")}
          style={[styles.segmentItem, tab === "login" ? { backgroundColor: colors.accent } : null]}
        >
          <Text style={[styles.segmentText, { color: tab === "login" ? colors.accentText : colors.textMuted }]}>
            {t.loginTab}
          </Text>
        </Pressable>
      </View>

      {tab === "pair" ? (
        <GlassCard>
          <Text style={sharedStyles.label}>{t.pairingCodeLabel}</Text>
          <TextInput
            style={sharedStyles.input}
            value={pairingCode}
            onChangeText={setPairingCode}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="AB12CD34"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={t.pairingCodeLabel}
          />
          <Text style={sharedStyles.label}>{t.deviceNameLabel}</Text>
          <TextInput
            style={sharedStyles.input}
            value={deviceName}
            onChangeText={setDeviceName}
            placeholder="My Phone"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={t.deviceNameLabel}
          />
          <AccessibleButton title={t.pairButton} variant="primary" onPress={handlePair} disabled={busy} />
        </GlassCard>
      ) : (
        <GlassCard>
          <Text style={sharedStyles.label}>{t.usernameLabel}</Text>
          <TextInput
            style={sharedStyles.input}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="admin"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={t.usernameLabel}
          />
          <Text style={sharedStyles.label}>{t.passwordLabel}</Text>
          <TextInput
            style={sharedStyles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="••••••••"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={t.passwordLabel}
          />
          <AccessibleButton
            title={t.loginButton}
            variant="primary"
            onPress={() => handleLogin(false)}
            disabled={busy}
          />
          <AccessibleButton
            title={t.registerAdminButton}
            onPress={() => handleLogin(true)}
            disabled={busy}
          />
        </GlassCard>
      )}

      {feedback ? (
        <GlassCard variant="banner" highlightColor={colors.accentBorder}>
          <View accessible accessibilityLiveRegion="polite">
            <Text style={[sharedStyles.bodyText, { fontWeight: "600" }]}>{feedback}</Text>
          </View>
        </GlassCard>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  welcomeTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  welcomeIcon: {
    width: 48,
    height: 48,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  langPill: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: "center",
  },
  segmentContainer: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: 999,
    padding: 5,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: "center",
  },
  segmentText: {
    fontSize: 14,
    fontWeight: "700",
  },
});
