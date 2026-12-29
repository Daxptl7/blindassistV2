import React, { useCallback, useEffect, useMemo, useState } from "react";
import { SafeAreaView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { BlindAssistApiClient } from "./src/api/client";
import { useGatewaySocket } from "./src/api/socket";
import {
  FloatingNavDock,
  GlassBackdrop,
  LiquidPressable,
  TabItem,
} from "./src/components/AccessibleUI";
import { STRINGS } from "./src/i18n/strings";
import { ConnectScreen } from "./src/screens/ConnectScreen";
import { DashboardScreen } from "./src/screens/DashboardScreen";
import { DocumentsScreen } from "./src/screens/DocumentsScreen";
import { InteractScreen, InteractSection } from "./src/screens/InteractScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { clearSession, loadSession, saveSession, StoredSession } from "./src/storage/authStore";
import { ThemeProvider, useAppTheme } from "./src/theme/accessibility";
import { AppLanguage, AppThemeMode, ModeCapability, PrivacyMode, TerminalStatus } from "./src/types/api";

type TabKey = "control" | "interact" | "books" | "settings";

export default function App() {
  const [loaded, setLoaded] = useState(false);
  const [session, setSession] = useState<StoredSession | null>(null);
  const [language, setLanguage] = useState<AppLanguage>("en");
  const [themeMode, setThemeMode] = useState<AppThemeMode>("light");
  const [activeTab, setActiveTab] = useState<TabKey>("control");
  const [interactSection, setInteractSection] = useState<InteractSection>("ai");
  const [privacy, setPrivacy] = useState<PrivacyMode>("PUBLIC");
  const [capabilities, setCapabilities] = useState<ModeCapability[]>([]);
  const [polledStatus, setPolledStatus] = useState<TerminalStatus | null>(null);

  useEffect(() => {
    loadSession().then((stored) => {
      if (stored) {
        setSession(stored);
        setLanguage(stored.language);
        setThemeMode(stored.themeMode || "light");
      }
      setLoaded(true);
    });
  }, []);

  const client = useMemo(
    () => (session ? new BlindAssistApiClient(session.baseUrl, session.token) : null),
    [session],
  );

  const socket = useGatewaySocket(session?.baseUrl ?? null, session?.token ?? null);
  const effectiveStatus = socket.terminalStatus || polledStatus;

  const refreshDeviceMetadata = useCallback(async () => {
    if (!client) return;
    try {
      const [statusRes, capRes] = await Promise.all([client.getStatus(), client.getCapabilities()]);
      setPolledStatus(statusRes.terminal);
      setCapabilities(capRes.terminal.modes);
    } catch {
      // Handled gracefully by live banner state
    }
  }, [client]);

  useEffect(() => {
    refreshDeviceMetadata();
  }, [refreshDeviceMetadata]);

  const handleLanguageChange = async (next: AppLanguage) => {
    setLanguage(next);
    if (session) {
      const updated = { ...session, language: next };
      setSession(updated);
      await saveSession(updated);
    }
  };

  const handleThemeChange = async (next: AppThemeMode) => {
    setThemeMode(next);
    if (session) {
      const updated = { ...session, themeMode: next };
      setSession(updated);
      await saveSession(updated);
    }
  };

  const handleAuthenticated = async (baseUrl: string, token: string, label: string) => {
    const nextSession: StoredSession = { baseUrl, token, label, language, themeMode };
    await saveSession(nextSession);
    setSession(nextSession);
    setActiveTab("control");
  };

  const handleSignOut = async () => {
    await clearSession();
    setSession(null);
    setCapabilities([]);
    setPolledStatus(null);
  };

  return (
    <ThemeProvider themeMode={themeMode}>
      <AppShell
        loaded={loaded}
        session={session}
        client={client}
        language={language}
        themeMode={themeMode}
        activeTab={activeTab}
        interactSection={interactSection}
        privacy={privacy}
        capabilities={capabilities}
        effectiveStatus={effectiveStatus}
        socket={socket}
        onSetActiveTab={setActiveTab}
        onSetInteractSection={setInteractSection}
        onTogglePrivacy={() => setPrivacy((p) => (p === "PUBLIC" ? "PRIVATE" : "PUBLIC"))}
        onRefreshStatus={refreshDeviceMetadata}
        onLanguageChange={handleLanguageChange}
        onThemeChange={handleThemeChange}
        onAuthenticated={handleAuthenticated}
        onSignOut={handleSignOut}
      />
    </ThemeProvider>
  );
}

function AppShell({
  loaded,
  session,
  client,
  language,
  themeMode,
  activeTab,
  interactSection,
  privacy,
  capabilities,
  effectiveStatus,
  socket,
  onSetActiveTab,
  onSetInteractSection,
  onTogglePrivacy,
  onRefreshStatus,
  onLanguageChange,
  onThemeChange,
  onAuthenticated,
  onSignOut,
}: {
  loaded: boolean;
  session: StoredSession | null;
  client: BlindAssistApiClient | null;
  language: AppLanguage;
  themeMode: AppThemeMode;
  activeTab: TabKey;
  interactSection: InteractSection;
  privacy: PrivacyMode;
  capabilities: ModeCapability[];
  effectiveStatus: TerminalStatus | null;
  socket: ReturnType<typeof useGatewaySocket>;
  onSetActiveTab: (tab: TabKey) => void;
  onSetInteractSection: (sec: InteractSection) => void;
  onTogglePrivacy: () => void;
  onRefreshStatus: () => void;
  onLanguageChange: (lang: AppLanguage) => void;
  onThemeChange: (mode: AppThemeMode) => void;
  onAuthenticated: (baseUrl: string, token: string, label: string) => void;
  onSignOut: () => void;
}) {
  const { colors } = useAppTheme();
  const t = STRINGS[language];
  const tabs: TabItem<TabKey>[] = [
    { key: "control", label: t.tabControl, icon: "home" },
    { key: "interact", label: t.tabInteract, icon: "sparkle" },
    { key: "books", label: t.tabBooks, icon: "book" },
    { key: "settings", label: t.tabSettings, icon: "user" },
  ];

  const headerTitle = !session
    ? t.appTitle
    : activeTab === "control"
      ? t.appTitle
      : activeTab === "interact"
        ? t.tabInteract
        : activeTab === "books"
          ? t.tabBooks
          : t.tabSettings;

  if (!loaded) {
    return (
      <GlassBackdrop>
        <SafeAreaView style={styles.container}>
          <StatusBar style={themeMode === "dark" ? "light" : "dark"} />
        </SafeAreaView>
      </GlassBackdrop>
    );
  }

  return (
    <GlassBackdrop>
      <SafeAreaView style={styles.container}>
        <StatusBar style={themeMode === "dark" ? "light" : "dark"} />
        <View
          style={[
            styles.headerBar,
            {
              borderBottomColor: colors.borderBright,
            },
          ]}
        >
          <View style={styles.headerLeft}>
            <View
              style={[
                styles.avatarCircle,
                {
                  backgroundColor: colors.surfaceStrong,
                  borderColor: colors.borderBright,
                },
              ]}
            >
              <Text style={[styles.avatarText, { color: colors.accent }]}>BA</Text>
            </View>
            <View style={styles.headerTitleWrap}>
              <Text style={[styles.headerTitle, { color: colors.text }]} accessibilityRole="header">
                {headerTitle}
              </Text>
            </View>
          </View>

          {session ? (
            <LiquidPressable
              onPress={onRefreshStatus}
              accessibilityLabel="Refresh device status"
              accessibilityHint="Shows LIVE when connected, otherwise SYNC"
              style={styles.statusTextButton}
            >
              <Text style={[styles.statusMiniLabel, { color: colors.text }]}>
                {socket.connectionState === "connected" ? "LIVE" : "SYNC"}
              </Text>
            </LiquidPressable>
          ) : null}
        </View>

        {!session || !client ? (
          <ConnectScreen
            initialBaseUrl="http://192.168.1.50:8765"
            language={language}
            onLanguageChange={onLanguageChange}
            onAuthenticated={onAuthenticated}
          />
        ) : (
          <View style={styles.content}>
            {activeTab === "control" ? (
              <DashboardScreen
                client={client}
                language={language}
                privacy={privacy}
                onTogglePrivacy={onTogglePrivacy}
                terminalStatus={effectiveStatus}
                connectionState={socket.connectionState}
                capabilities={capabilities}
                lastResult={socket.lastResult}
                events={socket.events}
                onRefreshStatus={onRefreshStatus}
                onOpenInteract={(section = "ai") => {
                  onSetInteractSection(section);
                  onSetActiveTab("interact");
                }}
              />
            ) : activeTab === "interact" ? (
              <InteractScreen
                client={client}
                language={language}
                privacy={privacy}
                terminalStatus={effectiveStatus}
                capabilities={capabilities}
                events={socket.events}
                lastResult={socket.lastResult}
                onRefreshStatus={onRefreshStatus}
                initialSection={interactSection}
              />
            ) : activeTab === "books" ? (
              <DocumentsScreen client={client} language={language} />
            ) : (
              <SettingsScreen
                client={client}
                baseUrl={session.baseUrl}
                label={session.label}
                language={language}
                onLanguageChange={onLanguageChange}
                onToggleTheme={() => onThemeChange(themeMode === "dark" ? "light" : "dark")}
                onSignOut={onSignOut}
              />
            )}
            <FloatingNavDock tabs={tabs} active={activeTab} onSelect={onSetActiveTab} />
          </View>
        )}
      </SafeAreaView>
    </GlassBackdrop>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  headerBar: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderRadius: 0,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    flex: 1,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  headerTitleWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  statusTextButton: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  statusMiniLabel: {
    fontSize: 11.5,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  content: {
    flex: 1,
  },
});
