import React from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { MODE_LABELS, STRINGS } from "../i18n/strings";
import { useAppTheme } from "../theme/accessibility";
import { AppLanguage, GatewayEvent, ModeCapability, TerminalStatus } from "../types/api";
import { AccessibleButton, GlassCard } from "./AccessibleUI";

export function isTerminalBusy(status: TerminalStatus | null): boolean {
  return Boolean(status && (status.terminal_state === "BUSY" || status.active_request_id));
}

export function getActiveModeInfo(
  status: TerminalStatus | null,
  capabilities: ModeCapability[],
  language: AppLanguage,
) {
  const modeNames = MODE_LABELS[language];
  const activeMode = status?.active_mode || null;
  const activeName = activeMode ? modeNames[activeMode] || `Mode ${activeMode}` : "Active Operation";
  const cap = activeMode ? capabilities.find((c) => c.mode === activeMode) : undefined;
  const canTerminate = cap ? cap.cancellation_supported : true;
  return {
    activeMode,
    activeName,
    requestId: status?.active_request_id || null,
    canTerminate,
  };
}

export function showBusyModePopup({
  terminalStatus,
  capabilities,
  language,
  onTerminate,
}: {
  terminalStatus: TerminalStatus | null;
  capabilities: ModeCapability[];
  language: AppLanguage;
  onTerminate?: () => void;
}) {
  const t = STRINGS[language];
  const info = getActiveModeInfo(terminalStatus, capabilities, language);
  const modeDesc = info.activeMode ? `${info.activeName} (Mode ${info.activeMode})` : info.activeName;
  const body = t.busyAlertBody.replace("{mode}", modeDesc);

  const buttons: { text: string; style?: "cancel" | "destructive" | "default"; onPress?: () => void }[] = [
    { text: t.keepRunning, style: "cancel" },
  ];
  if (info.canTerminate && info.requestId && onTerminate) {
    buttons.push({
      text: t.terminateMode,
      style: "destructive",
      onPress: onTerminate,
    });
  }

  Alert.alert(t.busyAlertTitle, body, buttons, { cancelable: true });
}

export function confirmShutdownDevice(language: AppLanguage, onConfirm: () => void) {
  const t = STRINGS[language];
  Alert.alert(
    t.shutdownConfirmTitle,
    t.shutdownConfirmBody,
    [
      { text: t.cancelAction, style: "cancel" },
      { text: t.shutdownDevice, style: "destructive", onPress: onConfirm },
    ],
    { cancelable: true },
  );
}

function resolveLivePhase(
  status: TerminalStatus | null,
  events: GatewayEvent[],
): string {
  const reqId = status?.active_request_id;
  const mode = status?.active_mode;
  const latest = events.find(
    (ev) => (reqId && ev.request_id === reqId) || (!reqId && mode && ev.mode === mode),
  );
  if (!latest) {
    return "Running on BlindAssist device...";
  }
  const data = latest.data || {};
  if (typeof data.message === "string" && data.message.trim()) {
    return data.message;
  }
  if (typeof data.stage === "string" && data.stage.trim()) {
    return data.stage;
  }
  if (latest.event_type === "STATE_CHANGED" && typeof data.state === "string") {
    if (data.state === "CANCEL_REQUESTED") {
      return "Termination requested — stopping safely...";
    }
    return `State: ${data.state}`;
  }
  return `Event: ${latest.event_type}`;
}

export function ActiveModeCard({
  terminalStatus,
  capabilities,
  events,
  language,
  busy,
  onTerminate,
}: {
  terminalStatus: TerminalStatus | null;
  capabilities: ModeCapability[];
  events: GatewayEvent[];
  language: AppLanguage;
  busy: boolean;
  onTerminate: () => void;
}) {
  const { colors, styles: sharedStyles } = useAppTheme();
  const t = STRINGS[language];

  if (!isTerminalBusy(terminalStatus)) {
    return null;
  }

  const info = getActiveModeInfo(terminalStatus, capabilities, language);
  const phase = resolveLivePhase(terminalStatus, events);

  return (
    <GlassCard variant="banner" highlightColor={colors.warning}>
      <View
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${t.activeOnDevice}: ${info.activeName}. ${phase}`}
        style={styles.wrap}
      >
        <View style={styles.topRow}>
          <View style={[styles.badge, { backgroundColor: colors.warningBg, borderColor: colors.warning }]}>
            <View style={[styles.dot, { backgroundColor: colors.warning }]} />
            <Text style={[styles.badgeText, { color: colors.warning }]}>{t.activeOnDevice}</Text>
          </View>
          {info.activeMode ? (
            <Text style={[sharedStyles.kicker, { fontWeight: "700" }]}>Mode 0{info.activeMode}</Text>
          ) : null}
        </View>

        <Text style={sharedStyles.heading}>{info.activeName}</Text>
        <Text style={sharedStyles.bodyText}>{phase}</Text>
        {info.requestId ? (
          <Text style={sharedStyles.mutedText} numberOfLines={1}>
            ID: {info.requestId}
          </Text>
        ) : null}

        {info.canTerminate && info.requestId ? (
          <AccessibleButton
            title={busy ? t.stoppingMode : t.terminateMode}
            variant="danger"
            onPress={onTerminate}
            disabled={busy}
            accessibilityHint="Terminates the currently active mode on the BlindAssist device"
          />
        ) : (
          <Text style={[sharedStyles.mutedText, { color: colors.warning }]}>{t.cancelNotSupported}</Text>
        )}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
});
