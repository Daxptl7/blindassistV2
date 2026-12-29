import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import * as Speech from "expo-speech";
import { ApiClientError, BlindAssistApiClient } from "../api/client";
import { SocketConnectionState } from "../api/socket";
import { ActiveModeCard, confirmShutdownDevice, isTerminalBusy, showBusyModePopup } from "../components/ActiveModeCard";
import {
  AccessibleButton,
  BentoStatTile,
  CircularProgressRing,
  GeoIcon,
  GlassCard,
  IconName,
  LiquidPressable,
  LiquidSurface,
  PillChip,
} from "../components/AccessibleUI";
import { MODE_LABELS, STRINGS } from "../i18n/strings";
import { useAppTheme } from "../theme/accessibility";
import {
  AppLanguage,
  GatewayEvent,
  ModeCapability,
  PrivacyMode,
  StartModeParameters,
  TerminalStatus,
} from "../types/api";
import { InteractSection } from "./InteractScreen";

const DURATION_OPTIONS = [30, 60, 120, 300] as const;

interface DashboardScreenProps {
  client: BlindAssistApiClient;
  language: AppLanguage;
  privacy: PrivacyMode;
  onTogglePrivacy: () => void;
  terminalStatus: TerminalStatus | null;
  connectionState: SocketConnectionState;
  capabilities: ModeCapability[];
  lastResult: GatewayEvent | null;
  events: GatewayEvent[];
  onRefreshStatus: () => void;
  onOpenInteract: (section?: InteractSection) => void;
}

export function formatEventText(event: GatewayEvent | null): string | null {
  if (!event) return null;
  const data = event.data || {};
  if (data.redacted === true) {
    return "Private result completed on device earphones (hidden from phone).";
  }
  const fields = [
    data.answer,
    data.explanation,
    data.text,
    data.translated_text,
    data.spoken,
    data.address,
    data.route,
  ].filter((v): v is string => typeof v === "string" && v.trim().length > 0);
  if (fields.length > 0) {
    return fields.join("\n\n");
  }
  return JSON.stringify(data);
}

function summarizeEventLine(ev: GatewayEvent): string {
  const data = ev.data || {};
  if (data.redacted === true) {
    return `#${ev.seq} [Mode ${ev.mode || "?"}] ${ev.event_type}: PRIVATE (redacted)`;
  }
  if (ev.event_type === "STATE_CHANGED") {
    const err = data.error_code ? ` (${data.error_code})` : "";
    return `#${ev.seq} [Mode ${ev.mode || "?"}] → ${data.state || ""}${err}`;
  }
  const preview = formatEventText(ev) || "";
  return `#${ev.seq} [Mode ${ev.mode || "?"}] ${ev.event_type}: ${preview.slice(0, 90)}`;
}

const MODE_ICON_MAP: Record<string, IconName> = {
  "1": "ocr",
  "2": "sparkle",
  "3": "mic",
  "4": "translate",
  "5": "camera",
  "6": "camera",
  "7": "compass",
  "8": "lock",
  "9": "math",
};

export function DashboardScreen({
  client,
  language,
  privacy,
  onTogglePrivacy,
  terminalStatus,
  connectionState,
  capabilities,
  lastResult,
  events,
  onRefreshStatus,
  onOpenInteract,
}: DashboardScreenProps) {
  const { colors, styles: sharedStyles } = useAppTheme();
  const t = STRINGS[language];
  const modeNames = MODE_LABELS[language];
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [durationSeconds, setDurationSeconds] = useState<number>(60);
  const [modeFilter, setModeFilter] = useState<"all" | "input" | "camera">("all");
  const [showEvents, setShowEvents] = useState(false);

  const stateStr = terminalStatus?.terminal_state || "OFFLINE";
  const activeModeStr = terminalStatus?.active_mode
    ? `${terminalStatus.active_mode}. ${modeNames[terminalStatus.active_mode] || ""}`
    : null;

  const launchMode = async (mode: string) => {
    if (isTerminalBusy(terminalStatus)) {
      showBusyModePopup({
        terminalStatus,
        capabilities,
        language,
        onTerminate: handleStopActive,
      });
      return;
    }
    const interactMap: Record<string, InteractSection> = {
      "2": "ai",
      "3": "ai",
      "4": "translate",
      "7": "gps",
      "9": "math",
    };
    if (mode in interactMap) {
      onOpenInteract(interactMap[mode]);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      let params: StartModeParameters = { mode: mode as any, privacy };
      if (mode === "1") {
        params = { mode: "1", lang: "eng", explain: false, privacy };
      } else if (mode === "5" || mode === "6") {
        params = { mode: mode as "5" | "6", max_seconds: durationSeconds, privacy };
      }
      const res = await client.startMode(params);
      setNotice(`Mode ${mode} (${modeNames[mode]}) → ${res.command.state}`);
      onRefreshStatus();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "TERMINAL_BUSY") {
        onRefreshStatus();
        showBusyModePopup({
          terminalStatus,
          capabilities,
          language,
          onTerminate: handleStopActive,
        });
      }
      setNotice(err instanceof ApiClientError ? `Cannot start mode ${mode}: ${err.code}` : "Command failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleStopActive = async () => {
    const activeId = terminalStatus?.active_request_id;
    if (!activeId) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await client.cancelOperation(activeId);
      const targetState = String(res.command.data?.target_state || res.command.state);
      setNotice(`Stop requested → ${targetState}`);
      onRefreshStatus();
    } catch (err) {
      setNotice(err instanceof ApiClientError ? `Stop failed: ${err.code}` : "Stop failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleShutdownDevice = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await client.shutdownDevice();
      setNotice(t.shutdownSent);
      onRefreshStatus();
    } catch (err) {
      setNotice(err instanceof ApiClientError ? `Shutdown failed: ${err.code}` : "Shutdown failed.");
    } finally {
      setBusy(false);
    }
  };

  const resultText = formatEventText(lastResult);
  const modesList =
    capabilities.length > 0
      ? capabilities
      : "134567".split("").map((m) => ({
          mode: m,
          enabled: true,
          module_loaded: null,
          cancellation_supported: m !== "7",
          exists: true,
          dependencies_available: null,
          hardware_available: null,
          hardware_validated: null,
          interactive_input_required: true,
        }));

  const enabledModes = modesList.filter((m) => m.enabled);
  const readyCount = enabledModes.filter((m) => m.module_loaded !== false).length;
  const filteredModes = enabledModes.filter((cap) => {
    if (modeFilter === "input") return ["3", "4", "7"].includes(cap.mode);
    if (modeFilter === "camera") return ["1", "5", "6"].includes(cap.mode);
    return true;
  });

  const cycleDuration = () => {
    const idx = DURATION_OPTIONS.indexOf(durationSeconds as (typeof DURATION_OPTIONS)[number]);
    const next = DURATION_OPTIONS[(idx + 1) % DURATION_OPTIONS.length];
    setDurationSeconds(next);
  };

  const formatDurationRing = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <ScrollView style={sharedStyles.screen} contentContainerStyle={sharedStyles.scrollContent}>
      {/* Top Split Control Bar: Privacy Segmented Pill + Ask AI Sparkle Pill */}
      <View style={styles.topActionRow}>
        <View style={{ flex: 1 }}>
          <LiquidPressable
            onPress={onTogglePrivacy}
            accessibilityLabel={privacy === "PRIVATE" ? t.privacyPrivate : t.privacyPublic}
          >
            <LiquidSurface
              radius={999}
              glassStyle="regular"
              interactive
              intensity={50}
              style={[
                styles.privacySegment,
                {
                  borderColor: colors.borderBright,
                },
              ]}
            >
              <View
                style={[
                  styles.segmentHalf,
                  privacy === "PUBLIC" ? { backgroundColor: colors.surfaceAlt } : null,
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: privacy === "PUBLIC" ? colors.text : colors.textMuted },
                  ]}
                >
                  Public
                </Text>
              </View>
              <View
                style={[
                  styles.segmentHalf,
                  privacy === "PRIVATE" ? { backgroundColor: colors.dangerBg } : null,
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: privacy === "PRIVATE" ? colors.danger : colors.textMuted },
                  ]}
                >
                  Private
                </Text>
              </View>
            </LiquidSurface>
          </LiquidPressable>
        </View>

        <LiquidPressable
          onPress={() => onOpenInteract("ai")}
          accessibilityLabel={t.askAiTitle}
        >
          <LiquidSurface
            radius={999}
            glassStyle="regular"
            interactive
            intensity={50}
            style={[
              styles.sparklePill,
              {
                borderColor: colors.borderBright,
              },
            ]}
          >
            <GeoIcon name="sparkle" color={colors.accent} size={15} />
            <Text style={[styles.sparklePillText, { color: colors.accent }]}>Ask AI</Text>
          </LiquidSurface>
        </LiquidPressable>
      </View>

      {/* Horizontal Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsScroll}
      >
        <PillChip
          label="All Modes"
          active={modeFilter === "all"}
          onPress={() => setModeFilter("all")}
          icon="home"
        />
        <PillChip
          label="Camera & OCR"
          active={modeFilter === "camera"}
          onPress={() => setModeFilter("camera")}
          icon="camera"
        />
        <PillChip
          label="Voice & AI"
          active={modeFilter === "input"}
          onPress={() => setModeFilter("input")}
          icon="mic"
        />
      </ScrollView>

      {/* Hero Terminal Summary Card */}
      <GlassCard>
        <View style={styles.heroTopRow}>
          <View style={styles.heroLeft}>
            <Text style={sharedStyles.kicker}>{t.statusLabel}</Text>
            <View style={styles.heroMetricRow}>
              <Text style={[styles.heroValue, { color: colors.text }]}>{stateStr}</Text>
              <Text style={[styles.heroUnit, { color: colors.textMuted }]}>
                {activeModeStr ? `• ${activeModeStr}` : `/ ${enabledModes.length} modes`}
              </Text>
            </View>
          </View>
          <CircularProgressRing
            size={66}
            strokeWidth={6}
            progress={readyCount / Math.max(1, enabledModes.length)}
            label={`${readyCount}/${enabledModes.length}`}
            subLabel="ready"
            accentColor={
              stateStr === "IDLE"
                ? colors.accent
                : stateStr === "BUSY"
                  ? colors.warning
                  : colors.danger
            }
          />
        </View>

        <View style={sharedStyles.row}>
          <BentoStatTile
            label="Output"
            value={privacy === "PRIVATE" ? "Earphone" : "Public"}
            color={privacy === "PRIVATE" ? colors.danger : colors.success}
            onPress={onTogglePrivacy}
            showProgress={false}
          />
          <BentoStatTile
            label="Duration"
            value={`${durationSeconds}s`}
            color={colors.accent}
            onPress={cycleDuration}
            showProgress={false}
          />
          <BentoStatTile
            label="Stream"
            value={connectionState === "connected" ? "Live" : "Sync"}
            color={connectionState === "connected" ? colors.success : colors.warning}
            onPress={onRefreshStatus}
            showProgress={false}
          />
        </View>
      </GlassCard>

      <ActiveModeCard
        terminalStatus={terminalStatus}
        capabilities={capabilities}
        events={events}
        language={language}
        busy={busy}
        onTerminate={handleStopActive}
      />

      {notice ? (
        <GlassCard variant="banner" highlightColor={colors.accentBorder}>
          <View accessible accessibilityLiveRegion="polite">
            <Text style={[sharedStyles.bodyText, { fontWeight: "600" }]}>{notice}</Text>
          </View>
        </GlassCard>
      ) : null}

      {/* Two-Column Bento Cards (Timer Ring + Latest Result) */}
      <View style={styles.bentoPair}>
        <GlassCard style={styles.bentoHalfCard}>
          <Text style={[sharedStyles.subheading, { textAlign: "center" }]}>Camera Timer</Text>
          <View style={styles.centerRingWrap}>
            <CircularProgressRing
              size={84}
              strokeWidth={7}
              progress={durationSeconds / 300}
              label={formatDurationRing(durationSeconds)}
              subLabel="Min"
              accentColor={colors.accent}
            />
          </View>
          <View style={styles.miniDurationRow}>
            {DURATION_OPTIONS.map((sec) => {
              const selected = durationSeconds === sec;
              return (
                <Pressable
                  key={sec}
                  onPress={() => setDurationSeconds(sec)}
                  style={[
                    styles.miniDurationPill,
                    {
                      backgroundColor: selected ? colors.accent : colors.surfaceAlt,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "700",
                      color: selected ? colors.accentText : colors.textMuted,
                    }}
                  >
                    {sec < 60 ? `${sec}s` : `${sec / 60}m`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </GlassCard>

        <GlassCard style={styles.bentoHalfCard}>
          <Text style={sharedStyles.subheading}>{t.latestResult}</Text>
          <Text
            numberOfLines={4}
            accessible
            accessibilityLiveRegion="polite"
            style={[sharedStyles.mutedText, { flex: 1 }]}
          >
            {resultText || t.noResultYet}
          </Text>
          {resultText ? (
            <View style={styles.miniSpeakRow}>
              <Pressable
                onPress={() => Speech.speak(resultText)}
                style={[styles.miniPillAction, { backgroundColor: colors.accent }]}
              >
                <Text style={[styles.miniPillActionText, { color: colors.accentText }]}>Speak</Text>
              </Pressable>
              <Pressable
                onPress={() => Speech.stop()}
                style={[styles.miniPillAction, { backgroundColor: colors.surfaceAlt }]}
              >
                <Text style={[styles.miniPillActionText, { color: colors.text }]}>Stop</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={[sharedStyles.kicker, { color: colors.accent }]}>
              Tap a mode below →
            </Text>
          )}
        </GlassCard>
      </View>

      {/* Agenda-Style Device Modes Card */}
      <View style={styles.sectionHeaderRow}>
        <Text style={sharedStyles.heading}>Device Modes</Text>
        <Text style={sharedStyles.mutedText}>{filteredModes.length} modes</Text>
      </View>

      <View style={styles.agendaList}>
        {filteredModes.map((cap) => {
          const label = modeNames[cap.mode] || `Mode ${cap.mode}`;
          const isInteractive = ["2", "3", "4", "7", "9"].includes(cap.mode);
          const iconName = MODE_ICON_MAP[cap.mode] || "sparkle";

          const isRunning = terminalStatus?.active_mode === cap.mode && isTerminalBusy(terminalStatus);
          return (
            <LiquidPressable
              key={cap.mode}
              disabled={!cap.enabled || busy}
              onPress={() => launchMode(cap.mode)}
              accessibilityLabel={`Mode ${cap.mode}: ${label}${isRunning ? " (Running)" : cap.enabled ? "" : " (Disabled)"}`}
              accessibilityState={{ disabled: !cap.enabled || busy }}
            >
              <LiquidSurface
                radius={22}
                glassStyle="clear"
                interactive={cap.enabled && !busy}
                tintColor={isRunning ? colors.warningBg : cap.enabled ? colors.glassTint : colors.disabledBg}
                intensity={42}
                style={[
                  styles.agendaCard,
                  {
                    borderColor: isRunning ? colors.warning : colors.borderBright,
                    opacity: cap.enabled ? 1 : 0.55,
                  },
                ]}
              >
                <View
                  style={[
                    styles.agendaIconCircle,
                    { backgroundColor: isRunning ? colors.warningBg : cap.enabled ? colors.surfaceAlt : colors.disabledBg },
                  ]}
                >
                  <GeoIcon
                    name={iconName}
                    color={isRunning ? colors.warning : cap.enabled ? colors.accent : colors.disabledText}
                    size={17}
                  />
                </View>
                <View style={styles.agendaBody}>
                  <Text style={[styles.agendaTitle, { color: cap.enabled ? colors.text : colors.disabledText }]}>
                    {label}
                  </Text>
                  <Text style={[sharedStyles.mutedText, isRunning ? { color: colors.warning, fontWeight: "700" } : undefined]}>
                    Mode 0{cap.mode} • {isRunning ? "Running now • Tap for options" : !cap.enabled ? "Unavailable" : isInteractive ? "Interactive input" : `Run (${durationSeconds}s)`}
                  </Text>
                </View>
                <View style={styles.agendaRight}>
                  <View
                    style={[
                      styles.agendaDot,
                      { backgroundColor: isRunning ? colors.warning : cap.enabled ? colors.success : colors.disabledText },
                    ]}
                  />
                  <GeoIcon name="chevron" color={colors.textMuted} size={13} />
                </View>
              </LiquidSurface>
            </LiquidPressable>
          );
        })}
      </View>

      {stateStr === "IDLE" || stateStr === "BUSY" ? (
        <GlassCard highlightColor={colors.danger}>
          <Text style={sharedStyles.subheading}>Device Power</Text>
          <Text style={sharedStyles.mutedText}>
            Safely stops any active mode and terminates main.py on the Raspberry Pi.
          </Text>
          <AccessibleButton
            title={t.shutdownDevice}
            variant="danger"
            disabled={busy}
            onPress={() => confirmShutdownDevice(language, handleShutdownDevice)}
            accessibilityHint="Terminates main.py on the Raspberry Pi"
          />
        </GlassCard>
      ) : null}

      {/* Collapsible Live Activity Log */}
      <GlassCard>
        <AccessibleButton
          title={showEvents ? t.hideEvents : `${t.showEvents} (${events.length})`}
          onPress={() => setShowEvents((v) => !v)}
        />
        {showEvents ? (
          events.length === 0 ? (
            <Text style={sharedStyles.mutedText}>{t.noEventsYet}</Text>
          ) : (
            events.slice(0, 12).map((ev) => (
              <Text
                key={ev.seq}
                style={[
                  sharedStyles.mutedText,
                  { borderTopWidth: 1, borderColor: colors.borderMuted, paddingTop: 8 },
                ]}
              >
                {summarizeEventLine(ev)}
              </Text>
            ))
          )
        ) : null}
      </GlassCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  topActionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  privacySegment: {
    flex: 1,
    flexDirection: "row",
    borderRadius: 999,
    borderWidth: 1.2,
    padding: 4,
    gap: 4,
    overflow: "hidden",
  },
  segmentHalf: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentText: {
    fontSize: 13.5,
    fontWeight: "700",
  },
  sparklePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 999,
    borderWidth: 1.2,
    paddingHorizontal: 16,
    paddingVertical: 11,
    overflow: "hidden",
  },
  sparklePillText: {
    fontSize: 13.5,
    fontWeight: "700",
  },
  chipsScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  heroLeft: {
    flex: 1,
    gap: 4,
  },
  heroMetricRow: {
    flexDirection: "row",
    alignItems: "baseline",
    flexWrap: "wrap",
    gap: 6,
  },
  heroValue: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.6,
  },
  heroUnit: {
    fontSize: 13.5,
    fontWeight: "600",
  },
  bentoPair: {
    flexDirection: "row",
    gap: 12,
  },
  bentoHalfCard: {
    flex: 1,
    minHeight: 185,
    justifyContent: "space-between",
  },
  centerRingWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4,
  },
  miniDurationRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 4,
  },
  miniDurationPill: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 5,
    alignItems: "center",
  },
  miniSpeakRow: {
    flexDirection: "row",
    gap: 6,
  },
  miniPillAction: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 8,
    alignItems: "center",
  },
  miniPillActionText: {
    fontSize: 12,
    fontWeight: "700",
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginTop: 4,
  },
  agendaList: {
    gap: 10,
  },
  agendaCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1.2,
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 13,
    overflow: "hidden",
  },
  agendaIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  agendaBody: {
    flex: 1,
    gap: 2,
  },
  agendaTitle: {
    fontSize: 15.5,
    fontWeight: "700",
  },
  agendaRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  agendaDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
});
