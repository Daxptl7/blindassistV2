import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as Speech from "expo-speech";
import { ApiClientError, BlindAssistApiClient } from "../api/client";
import { ActiveModeCard, isTerminalBusy, showBusyModePopup } from "../components/ActiveModeCard";
import { AccessibleButton, GlassCard, LiquidPressable, LiquidSurface, PillChip } from "../components/AccessibleUI";
import { STRINGS } from "../i18n/strings";
import { useAppTheme } from "../theme/accessibility";
import {
  AppLanguage,
  GatewayEvent,
  ModeCapability,
  PrivacyMode,
  StartModeParameters,
  TerminalStatus,
} from "../types/api";
import { formatEventText } from "./DashboardScreen";

export type InteractSection = "ai" | "translate" | "math" | "ocr" | "gps";

interface InteractScreenProps {
  client: BlindAssistApiClient;
  language: AppLanguage;
  privacy: PrivacyMode;
  terminalStatus: TerminalStatus | null;
  capabilities: ModeCapability[];
  events: GatewayEvent[];
  lastResult: GatewayEvent | null;
  onRefreshStatus: () => void;
  initialSection?: InteractSection;
}

const SECTION_TABS: { key: InteractSection; label: string }[] = [
  { key: "ai", label: "AI" },
  { key: "translate", label: "Trans" },
  { key: "math", label: "Math" },
  { key: "ocr", label: "OCR" },
  { key: "gps", label: "GPS" },
];

export function InteractScreen({
  client,
  language,
  privacy,
  terminalStatus,
  capabilities,
  events,
  lastResult,
  onRefreshStatus,
  initialSection = "ai",
}: InteractScreenProps) {
  const { colors, styles: sharedStyles } = useAppTheme();
  const t = STRINGS[language];
  const [section, setSection] = useState<InteractSection>(initialSection);
  const [prompt, setPrompt] = useState("");
  const [detailed, setDetailed] = useState(true);
  const [translateText, setTranslateText] = useState("");
  const [fromLang, setFromLang] = useState<"en" | "hi" | "gu">("en");
  const [toLang, setToLang] = useState<"en" | "hi" | "gu">("hi");
  const [mathProblem, setMathProblem] = useState("");
  const [ocrLang, setOcrLang] = useState<"eng" | "hin" | "guj">("eng");
  const [ocrExplain, setOcrExplain] = useState(true);
  const [gpsDestination, setGpsDestination] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const handleTerminateActive = async () => {
    const activeId = terminalStatus?.active_request_id;
    if (!activeId) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await client.cancelOperation(activeId);
      const targetState = String(res.command.data?.target_state || res.command.state);
      setStatusMsg(`Termination requested → ${targetState}`);
      onRefreshStatus();
    } catch (err) {
      setStatusMsg(err instanceof ApiClientError ? `Terminate failed: ${err.code}` : "Terminate failed.");
    } finally {
      setBusy(false);
    }
  };

  const dispatch = async (params: StartModeParameters) => {
    if (isTerminalBusy(terminalStatus)) {
      showBusyModePopup({
        terminalStatus,
        capabilities,
        language,
        onTerminate: handleTerminateActive,
      });
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await client.startMode(params);
      setStatusMsg(`Submitted (${res.command.request_id}) → ${res.command.state}`);
      onRefreshStatus();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "TERMINAL_BUSY") {
        onRefreshStatus();
        showBusyModePopup({
          terminalStatus,
          capabilities,
          language,
          onTerminate: handleTerminateActive,
        });
      }
      setStatusMsg(err instanceof ApiClientError ? `Error: ${err.code}` : "Failed to send command.");
    } finally {
      setBusy(false);
    }
  };

  const resultText = formatEventText(lastResult);

  return (
    <ScrollView style={sharedStyles.screen} contentContainerStyle={sharedStyles.scrollContent}>
      {/* Frosted Segmented Pill Switcher */}
      <LiquidSurface
        radius={999}
        glassStyle="regular"
        interactive
        intensity={54}
        style={[
          styles.segmentContainer,
          {
            borderColor: colors.borderBright,
          },
        ]}
      >
        {SECTION_TABS.map((item) => {
          const active = section === item.key;
          return (
            <View key={item.key} style={{ flex: 1 }}>
              <LiquidPressable
                onPress={() => setSection(item.key)}
                accessibilityRole="tab"
                accessibilityLabel={item.label}
                accessibilityState={{ selected: active }}
                style={[
                  styles.segmentItem,
                  active ? { backgroundColor: colors.accent } : undefined,
                ]}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    { color: active ? colors.accentText : colors.textMuted },
                  ]}
                >
                  {item.label}
                </Text>
              </LiquidPressable>
            </View>
          );
        })}
      </LiquidSurface>

      <ActiveModeCard
        terminalStatus={terminalStatus}
        capabilities={capabilities}
        events={events}
        language={language}
        busy={busy}
        onTerminate={handleTerminateActive}
      />

      {section === "ai" ? (
        <GlassCard>
          <Text style={sharedStyles.heading}>{t.askAiTitle}</Text>
          <TextInput
            style={[sharedStyles.input, { minHeight: 100, textAlignVertical: "top" }]}
            multiline
            value={prompt}
            onChangeText={setPrompt}
            placeholder="Ask a question (e.g. Explain Newton's second law)"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={t.askAiTitle}
          />
          <View style={styles.chipRow}>
            <PillChip
              label="Detailed Answer"
              active={detailed}
              onPress={() => setDetailed(true)}
            />
            <PillChip
              label="Brief Answer"
              active={!detailed}
              onPress={() => setDetailed(false)}
            />
          </View>
          <AccessibleButton
            title={t.sendCommand}
            variant="primary"
            disabled={busy || !prompt.trim()}
            onPress={() => dispatch({ mode: "3", prompt: prompt.trim(), detailed, privacy })}
          />
          <AccessibleButton
            title={t.listenPiMic}
            variant="success"
            disabled={busy}
            onPress={() => dispatch({ mode: "3", detailed, privacy })}
            accessibilityHint="Starts Ask Assistant on the Raspberry Pi using its microphone or Pico buttons"
          />
        </GlassCard>
      ) : null}

      {section === "translate" ? (
        <GlassCard>
          <Text style={sharedStyles.heading}>{t.translateTitle}</Text>
          <Text style={sharedStyles.label}>From Language</Text>
          <View style={sharedStyles.row}>
            {(["en", "hi", "gu"] as const).map((code) => (
              <AccessibleButton
                key={`from-${code}`}
                title={code.toUpperCase()}
                variant={fromLang === code ? "primary" : "secondary"}
                onPress={() => setFromLang(code)}
                style={{ flex: 1 }}
              />
            ))}
          </View>
          <Text style={sharedStyles.label}>To Language</Text>
          <View style={sharedStyles.row}>
            {(["en", "hi", "gu"] as const).map((code) => (
              <AccessibleButton
                key={`to-${code}`}
                title={code.toUpperCase()}
                variant={toLang === code ? "primary" : "secondary"}
                onPress={() => setToLang(code)}
                style={{ flex: 1 }}
              />
            ))}
          </View>
          <TextInput
            style={[sharedStyles.input, { minHeight: 88, textAlignVertical: "top" }]}
            multiline
            value={translateText}
            onChangeText={setTranslateText}
            placeholder="Text to translate"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Text to translate"
          />
          <AccessibleButton
            title={t.sendCommand}
            variant="primary"
            disabled={busy || !translateText.trim() || fromLang === toLang}
            onPress={() =>
              dispatch({
                mode: "4",
                text: translateText.trim(),
                from_lang: fromLang,
                to_lang: toLang,
                privacy,
              })
            }
          />
          <AccessibleButton
            title={t.startPiLiveTrans}
            variant="success"
            disabled={busy}
            onPress={() => dispatch({ mode: "4", privacy })}
            accessibilityHint="Starts interactive voice or live conversation translation on the Raspberry Pi"
          />
        </GlassCard>
      ) : null}

      {section === "math" ? (
        <GlassCard>
          <Text style={sharedStyles.heading}>{t.mathTitle}</Text>
          <TextInput
            style={sharedStyles.input}
            value={mathProblem}
            onChangeText={setMathProblem}
            placeholder="e.g. SQRT 16 PLUS 3 TIMES 5"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Math problem"
          />
          <AccessibleButton
            title={t.sendCommand}
            variant="primary"
            disabled={busy || !mathProblem.trim()}
            onPress={() => dispatch({ mode: "9", problem: mathProblem.trim(), privacy })}
          />
        </GlassCard>
      ) : null}

      {section === "ocr" ? (
        <GlassCard>
          <Text style={sharedStyles.heading}>{t.ocrTitle}</Text>
          <View style={sharedStyles.row}>
            {(["eng", "hin", "guj"] as const).map((code) => (
              <AccessibleButton
                key={code}
                title={code.toUpperCase()}
                variant={ocrLang === code ? "primary" : "secondary"}
                onPress={() => setOcrLang(code)}
                style={{ flex: 1 }}
              />
            ))}
          </View>
          <View style={styles.chipRow}>
            <PillChip
              label="Auto-Explain After Scan"
              active={ocrExplain}
              onPress={() => setOcrExplain((v) => !v)}
            />
          </View>
          <AccessibleButton
            title={t.sendCommand}
            variant="primary"
            disabled={busy}
            onPress={() => dispatch({ mode: "1", lang: ocrLang, explain: ocrExplain, privacy })}
          />
        </GlassCard>
      ) : null}

      {section === "gps" ? (
        <GlassCard>
          <Text style={sharedStyles.heading}>{t.gpsTitle}</Text>
          <AccessibleButton
            title={t.gpsGetLocation}
            variant="primary"
            disabled={busy}
            onPress={() => dispatch({ mode: "7", action: "location", privacy })}
          />
          <TextInput
            style={sharedStyles.input}
            value={gpsDestination}
            onChangeText={setGpsDestination}
            placeholder={t.gpsDestinationPlaceholder}
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={t.gpsDestinationPlaceholder}
          />
          <AccessibleButton
            title={t.gpsGetRoute}
            variant="success"
            disabled={busy || !gpsDestination.trim()}
            onPress={() =>
              dispatch({
                mode: "7",
                action: "route",
                destination: gpsDestination.trim(),
                privacy,
              })
            }
          />
        </GlassCard>
      ) : null}

      {statusMsg ? (
        <GlassCard variant="banner" highlightColor={colors.accentBorder}>
          <View accessible accessibilityLiveRegion="polite">
            <Text style={[sharedStyles.bodyText, { fontWeight: "600" }]}>{statusMsg}</Text>
          </View>
        </GlassCard>
      ) : null}

      <GlassCard>
        <Text style={sharedStyles.subheading}>{t.latestResult}</Text>
        <View style={[styles.resultBox, { backgroundColor: colors.inputBg, borderColor: colors.borderMuted }]}>
          <Text accessible accessibilityLiveRegion="polite" style={sharedStyles.bodyText}>
            {resultText || t.noResultYet}
          </Text>
        </View>
        {resultText ? (
          <AccessibleButton
            title={t.speakResult}
            variant="success"
            onPress={() => Speech.speak(resultText)}
          />
        ) : null}
      </GlassCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  segmentContainer: {
    flexDirection: "row",
    borderWidth: 1.2,
    borderRadius: 999,
    padding: 5,
    gap: 4,
    overflow: "hidden",
  },
  segmentItem: {
    flex: 1,
    minHeight: 40,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentLabel: {
    fontSize: 13,
    fontWeight: "700",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  resultBox: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
  },
});
