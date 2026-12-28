import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import { BlurView } from "expo-blur";
import { GlassContainer, GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { LinearGradient } from "expo-linear-gradient";
import { useAppTheme } from "../theme/accessibility";

const NATIVE_LIQUID_GLASS = Platform.OS === "ios" && isLiquidGlassAvailable();
const LIGHT_GLASS_SHEEN = [
  "rgba(255,255,255,0.42)",
  "rgba(255,255,255,0.10)",
  "rgba(255,255,255,0)",
] as const;
const DARK_GLASS_SHEEN = [
  "rgba(255,255,255,0.20)",
  "rgba(255,255,255,0.05)",
  "rgba(255,255,255,0)",
] as const;

export type ButtonVariant = "primary" | "secondary" | "danger" | "success";
export type IconName =
  | "home"
  | "sparkle"
  | "book"
  | "settings"
  | "user"
  | "device"
  | "mic"
  | "camera"
  | "translate"
  | "math"
  | "ocr"
  | "compass"
  | "lock"
  | "sun"
  | "moon"
  | "check"
  | "chevron"
  | "logout";

export function GeoIcon({
  name,
  color,
  size = 18,
}: {
  name: IconName;
  color: string;
  size?: number;
}) {
  const s = size;
  const stroke = Math.max(1.8, s * 0.11);

  if (name === "home") {
    return (
      <View style={{ width: s, height: s, alignItems: "center", justifyContent: "center" }}>
        <View
          style={{
            width: s * 0.56,
            height: s * 0.56,
            borderTopWidth: stroke,
            borderLeftWidth: stroke,
            borderColor: color,
            transform: [{ rotate: "45deg" }, { translateY: s * 0.12 }, { translateX: s * 0.12 }],
          }}
        />
        <View
          style={{
            width: s * 0.62,
            height: s * 0.42,
            borderWidth: stroke,
            borderTopWidth: 0,
            borderBottomLeftRadius: 3,
            borderBottomRightRadius: 3,
            borderColor: color,
            marginTop: -s * 0.12,
          }}
        />
      </View>
    );
  }

  if (name === "sparkle") {
    return (
      <View style={{ width: s, height: s, alignItems: "center", justifyContent: "center" }}>
        <View
          style={{
            width: stroke * 1.4,
            height: s * 0.88,
            borderRadius: 99,
            backgroundColor: color,
            position: "absolute",
          }}
        />
        <View
          style={{
            width: s * 0.88,
            height: stroke * 1.4,
            borderRadius: 99,
            backgroundColor: color,
            position: "absolute",
          }}
        />
        <View
          style={{
            width: s * 0.42,
            height: s * 0.42,
            borderRadius: s * 0.12,
            backgroundColor: color,
            transform: [{ rotate: "45deg" }],
          }}
        />
      </View>
    );
  }

  if (name === "book") {
    return (
      <View
        style={{
          width: s * 0.78,
          height: s * 0.86,
          borderWidth: stroke,
          borderColor: color,
          borderRadius: 4,
          paddingHorizontal: s * 0.14,
          justifyContent: "space-evenly",
        }}
      >
        <View style={{ height: stroke, backgroundColor: color, borderRadius: 9 }} />
        <View style={{ height: stroke, width: "75%", backgroundColor: color, borderRadius: 9 }} />
        <View style={{ height: stroke, width: "55%", backgroundColor: color, borderRadius: 9 }} />
      </View>
    );
  }

  if (name === "settings") {
    return (
      <View style={{ width: s, height: s, justifyContent: "space-around", paddingVertical: s * 0.14 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={{ flex: 1, height: stroke, backgroundColor: color, borderRadius: 9 }} />
          <View
            style={{
              width: s * 0.24,
              height: s * 0.24,
              borderRadius: 99,
              borderWidth: stroke,
              borderColor: color,
              marginLeft: 2,
            }}
          />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View
            style={{
              width: s * 0.24,
              height: s * 0.24,
              borderRadius: 99,
              borderWidth: stroke,
              borderColor: color,
              marginRight: 2,
            }}
          />
          <View style={{ flex: 1, height: stroke, backgroundColor: color, borderRadius: 9 }} />
        </View>
      </View>
    );
  }

  if (name === "user") {
    return (
      <View style={{ width: s, height: s, alignItems: "center", justifyContent: "center", gap: s * 0.08 }}>
        <View
          style={{
            width: s * 0.36,
            height: s * 0.36,
            borderRadius: 99,
            borderWidth: stroke,
            borderColor: color,
          }}
        />
        <View
          style={{
            width: s * 0.68,
            height: s * 0.32,
            borderTopLeftRadius: s * 0.34,
            borderTopRightRadius: s * 0.34,
            borderWidth: stroke,
            borderBottomWidth: 0,
            borderColor: color,
          }}
        />
      </View>
    );
  }

  if (name === "chevron") {
    return (
      <View
        style={{
          width: s * 0.45,
          height: s * 0.45,
          borderTopWidth: stroke,
          borderRightWidth: stroke,
          borderColor: color,
          transform: [{ rotate: "45deg" }],
        }}
      />
    );
  }

  if (name === "check") {
    return (
      <View
        style={{
          width: s * 0.56,
          height: s * 0.3,
          borderLeftWidth: stroke * 1.1,
          borderBottomWidth: stroke * 1.1,
          borderColor: color,
          transform: [{ rotate: "-45deg" }, { translateY: -1 }],
        }}
      />
    );
  }

  if (name === "sun") {
    return (
      <View style={{ width: s, height: s, alignItems: "center", justifyContent: "center" }}>
        <View
          style={{
            width: s * 0.46,
            height: s * 0.46,
            borderRadius: 99,
            borderWidth: stroke,
            borderColor: color,
          }}
        />
        <View
          style={{
            position: "absolute",
            width: s * 0.86,
            height: s * 0.86,
            borderRadius: 99,
            borderWidth: 1.4,
            borderStyle: "dashed",
            borderColor: color,
          }}
        />
      </View>
    );
  }

  if (name === "moon") {
    return (
      <View style={{ width: s, height: s, alignItems: "center", justifyContent: "center" }}>
        <View
          style={{
            width: s * 0.62,
            height: s * 0.62,
            borderRadius: 99,
            borderWidth: stroke,
            borderColor: color,
            borderTopColor: "transparent",
            transform: [{ rotate: "-35deg" }],
          }}
        />
      </View>
    );
  }

  const symbolMap: Record<string, string> = {
    device: "◈",
    mic: "◎",
    camera: "▣",
    translate: "文",
    math: "∑",
    ocr: "⊞",
    compass: "⌖",
    lock: "⊘",
    logout: "↪",
  };
  return (
    <Text style={{ color, fontSize: s * 0.88, fontWeight: "700", lineHeight: s }}>
      {symbolMap[name] || "•"}
    </Text>
  );
}

export function GlassBackdrop({ children }: { children: React.ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.backdropRoot, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={colors.gradientColors}
        start={{ x: 0.05, y: 0 }}
        end={{ x: 0.95, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}

function GlassSurfaceDetails({ radius, themeMode }: { radius: number; themeMode: "light" | "dark" }) {
  const light = themeMode === "light";
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={light ? LIGHT_GLASS_SHEEN : DARK_GLASS_SHEEN}
        locations={[0, 0.34, 1]}
        start={{ x: 0.12, y: 0 }}
        end={{ x: 0.88, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          styles.glassInnerEdge,
          {
            borderRadius: Math.max(8, radius - 1),
            borderColor: light ? "rgba(255,255,255,0.58)" : "rgba(255,255,255,0.22)",
          },
        ]}
      />
      <View
        style={[
          styles.glassTopEdge,
          { backgroundColor: light ? "rgba(255,255,255,0.88)" : "rgba(255,255,255,0.46)" },
        ]}
      />
    </View>
  );
}

export function LiquidSurface({
  children,
  style,
  radius = 26,
  glassStyle = "clear",
  tintColor,
  interactive = false,
  intensity = 48,
}: {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  radius?: number;
  glassStyle?: "clear" | "regular";
  tintColor?: string;
  interactive?: boolean;
  intensity?: number;
}) {
  const { themeMode, colors } = useAppTheme();
  const details = <GlassSurfaceDetails radius={radius} themeMode={themeMode} />;

  if (NATIVE_LIQUID_GLASS) {
    return (
      <GlassView
        glassEffectStyle={glassStyle}
        tintColor={tintColor ?? colors.glassTint}
        colorScheme={themeMode}
        isInteractive={interactive}
        style={[{ borderRadius: radius, overflow: "hidden" }, style]}
      >
        {details}
        {children}
      </GlassView>
    );
  }

  return (
    <View
      style={[
        {
          borderRadius: radius,
          overflow: "hidden",
          backgroundColor: tintColor ?? colors.surface,
        },
        style,
      ]}
    >
      <BlurView
        intensity={intensity}
        tint={themeMode === "dark" ? "dark" : "light"}
        style={StyleSheet.absoluteFill}
      />
      {details}
      {children}
    </View>
  );
}

export function LiquidPressable({
  children,
  onPress,
  disabled = false,
  style,
  accessibilityLabel,
  accessibilityHint,
  accessibilityRole = "button",
  accessibilityState,
}: {
  children: React.ReactNode;
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityRole?: "button" | "tab" | "switch";
  accessibilityState?: { disabled?: boolean; selected?: boolean; checked?: boolean };
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = (toValue: number, speed: number, bounciness: number) => {
    Animated.spring(scale, {
      toValue,
      speed,
      bounciness,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        onPressIn={() => {
          if (!disabled) animateTo(0.96, 36, 4);
        }}
        onPressOut={() => {
          if (!disabled) animateTo(1, 20, 11);
        }}
        accessible
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={accessibilityState ?? { disabled }}
        style={style}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

export function GlassCard({
  children,
  style,
  highlightColor,
  variant = "default",
  interactive = false,
}: {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  highlightColor?: string;
  variant?: "default" | "banner";
  interactive?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <LiquidSurface
      radius={26}
      glassStyle="regular"
      tintColor={variant === "banner" ? colors.glassTintBanner : colors.glassTint}
      interactive={interactive}
      intensity={variant === "banner" ? 66 : 54}
      style={[
        styles.glassCard,
        {
          borderColor: highlightColor || colors.borderBright,
        },
        ...(Array.isArray(style) ? style : style ? [style] : []),
      ]}
    >
      {children}
    </LiquidSurface>
  );
}

export function CircularProgressRing({
  size = 64,
  strokeWidth = 6,
  progress,
  label,
  subLabel,
  accentColor,
}: {
  size?: number;
  strokeWidth?: number;
  progress: number;
  label: string;
  subLabel?: string;
  accentColor?: string;
}) {
  const { colors } = useAppTheme();
  const clamped = Math.max(0.08, Math.min(1, progress));
  const ringColor = accentColor || colors.accent;
  const trackColor = colors.surfaceAlt;

  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <View
        style={{
          position: "absolute",
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: strokeWidth,
          borderColor: trackColor,
        }}
      />
      <View
        style={{
          position: "absolute",
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: strokeWidth,
          borderColor: "transparent",
          borderTopColor: ringColor,
          borderRightColor: clamped > 0.25 ? ringColor : "transparent",
          borderBottomColor: clamped > 0.55 ? ringColor : "transparent",
          borderLeftColor: clamped > 0.8 ? ringColor : "transparent",
          transform: [{ rotate: "-30deg" }],
        }}
      />
      <Text style={{ color: colors.text, fontSize: size * 0.23, fontWeight: "800" }}>{label}</Text>
      {subLabel ? (
        <Text style={{ color: colors.textMuted, fontSize: size * 0.14, fontWeight: "600" }}>
          {subLabel}
        </Text>
      ) : null}
    </View>
  );
}

export function BentoStatTile({
  label,
  value,
  progress = 0.7,
  color,
  onPress,
  showProgress = true,
}: {
  label: string;
  value: string;
  progress?: number;
  color?: string;
  onPress?: () => void;
  showProgress?: boolean;
}) {
  const { colors } = useAppTheme();
  const fill = color || colors.accent;
  const pct = Math.max(12, Math.min(100, Math.round(progress * 100)));

  const inner = (
    <LiquidSurface
      radius={16}
      glassStyle="clear"
      interactive={Boolean(onPress)}
      intensity={36}
      style={[styles.bentoTile, { borderColor: colors.border }]}
    >
      <Text style={[styles.bentoLabel, { color: colors.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.bentoValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
      {showProgress ? (
        <View style={[styles.bentoTrack, { backgroundColor: colors.borderMuted }]}>
          <View style={[styles.bentoFill, { width: `${pct}%` as `${number}%`, backgroundColor: fill }]} />
        </View>
      ) : null}
    </LiquidSurface>
  );

  if (!onPress) return inner;
  return (
    <View style={{ flex: 1 }}>
      <LiquidPressable onPress={onPress} accessibilityLabel={`${label}: ${value}`}>
        {inner}
      </LiquidPressable>
    </View>
  );
}

export function PillChip({
  label,
  active = false,
  onPress,
  icon,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: IconName;
}) {
  const { colors } = useAppTheme();
  return (
    <LiquidPressable
      onPress={() => onPress?.()}
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
    >
      <LiquidSurface
        radius={999}
        glassStyle={active ? "regular" : "clear"}
        tintColor={active ? colors.glassTintBanner : colors.glassTint}
        interactive
        intensity={44}
        style={[
          styles.pillChip,
          {
            borderColor: active ? colors.accentBorder : colors.borderBright,
          },
        ]}
      >
        {icon ? <GeoIcon name={icon} color={active ? colors.accent : colors.textMuted} size={13} /> : null}
        <Text style={[styles.pillChipText, { color: active ? colors.text : colors.textMuted }]}>
          {label}
        </Text>
        <View
          style={[
            styles.pillChipBadge,
            {
              backgroundColor: active ? colors.accentBg : "transparent",
              borderColor: active ? colors.accent : colors.textMuted,
            },
          ]}
        >
          <Text style={{ fontSize: 10, fontWeight: "800", color: active ? colors.accent : colors.textMuted }}>
            {active ? "✓" : "•"}
          </Text>
        </View>
      </LiquidSurface>
    </LiquidPressable>
  );
}

interface AccessibleButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  accessibilityHint?: string;
  style?: ViewStyle;
}

export function AccessibleButton({
  title,
  onPress,
  variant = "secondary",
  disabled = false,
  accessibilityHint,
  style,
}: AccessibleButtonProps) {
  const { colors } = useAppTheme();
  const palette = {
    primary: { bg: colors.accent, fg: colors.accentText, border: colors.accentBorder },
    secondary: { bg: colors.glassTint, fg: colors.text, border: colors.borderBright },
    danger: { bg: colors.dangerBg, fg: colors.dangerText, border: colors.danger },
    success: { bg: colors.successBg, fg: colors.successText, border: colors.success },
  }[variant];

  return (
    <LiquidPressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      style={style}
    >
      <LiquidSurface
        radius={999}
        glassStyle={variant === "primary" ? "regular" : "clear"}
        tintColor={disabled ? colors.disabledBg : palette.bg}
        interactive={!disabled}
        intensity={48}
        style={[
          styles.button,
          {
            borderColor: disabled ? colors.borderMuted : palette.border,
            opacity: disabled ? 0.6 : 1,
          },
        ]}
      >
        <Text style={[styles.buttonText, { color: disabled ? colors.disabledText : palette.fg }]}>
          {title}
        </Text>
      </LiquidSurface>
    </LiquidPressable>
  );
}

interface StatusBannerProps {
  stateLabel: string;
  terminalState: string;
  activeModeLabel: string | null;
  wsLabel: string;
  wsConnected: boolean;
}

export function LiveStatusBanner({
  stateLabel,
  terminalState,
  activeModeLabel,
  wsLabel,
  wsConnected,
}: StatusBannerProps) {
  const { colors } = useAppTheme();
  const stateColor =
    terminalState === "IDLE"
      ? colors.success
      : terminalState === "BUSY"
        ? colors.warning
        : colors.danger;
  const stateBg =
    terminalState === "IDLE"
      ? colors.successBg
      : terminalState === "BUSY"
        ? colors.warningBg
        : colors.dangerBg;

  return (
    <GlassCard style={styles.banner}>
      <View
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${stateLabel}: ${terminalState}. ${activeModeLabel ? `Mode: ${activeModeLabel}.` : ""} ${wsLabel}`}
        style={{ gap: 8 }}
      >
        <View style={styles.bannerRow}>
          <Text style={[styles.bannerTitle, { color: colors.text }]}>{stateLabel}</Text>
          <View style={[styles.badgePill, { backgroundColor: stateBg, borderColor: stateColor }]}>
            <View style={[styles.dot, { backgroundColor: stateColor }]} />
            <Text style={[styles.bannerBadge, { color: stateColor }]}>{terminalState}</Text>
          </View>
        </View>
        {activeModeLabel ? (
          <Text style={[styles.bannerMode, { color: colors.accent }]}>{activeModeLabel}</Text>
        ) : null}
        <View style={styles.wsRow}>
          <View style={[styles.dot, { backgroundColor: wsConnected ? colors.success : colors.warning }]} />
          <Text style={[styles.wsText, { color: colors.textMuted }]}>{wsLabel}</Text>
        </View>
      </View>
    </GlassCard>
  );
}

export interface TabItem<T extends string> {
  key: T;
  label: string;
  icon?: IconName;
}

export function FloatingNavDock<T extends string>({
  tabs,
  active,
  onSelect,
}: {
  tabs: TabItem<T>[];
  active: T;
  onSelect: (key: T) => void;
}) {
  const { themeMode, colors } = useAppTheme();
  const [dockWidth, setDockWidth] = useState(0);
  const activeIdx = Math.max(
    0,
    tabs.findIndex((t) => t.key === active),
  );
  const translateX = useRef(new Animated.Value(0)).current;
  const pillScale = useRef(new Animated.Value(1)).current;

  const innerPad = 10;
  const usableWidth = Math.max(0, dockWidth - innerPad * 2);
  const slotWidth = tabs.length > 0 ? usableWidth / tabs.length : 0;

  useEffect(() => {
    if (slotWidth <= 0) return;
    const targetX = innerPad + activeIdx * slotWidth + 3;
    Animated.parallel([
      Animated.spring(translateX, {
        toValue: targetX,
        speed: 18,
        bounciness: 10,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.spring(pillScale, {
          toValue: 1.12,
          speed: 35,
          bounciness: 6,
          useNativeDriver: true,
        }),
        Animated.spring(pillScale, {
          toValue: 1,
          speed: 22,
          bounciness: 10,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [activeIdx, slotWidth, translateX, pillScale]);

  const handleLayout = (e: LayoutChangeEvent) => {
    setDockWidth(e.nativeEvent.layout.width);
  };

  const dockBody = (
    <View onLayout={handleLayout} style={styles.dockInnerRow} accessibilityRole="tablist">
      {slotWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.dockActiveOrb,
            {
              width: Math.max(0, slotWidth - 6),
              transform: [{ translateX }, { scale: pillScale }],
            },
          ]}
        >
          <LinearGradient
            colors={[colors.accentBorder, colors.accent]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}

      {tabs.map((tab) => {
        const selected = tab.key === active;
        const iconName: IconName =
          tab.icon ||
          (tab.key === "control"
            ? "home"
            : tab.key === "interact"
              ? "sparkle"
              : tab.key === "books"
                ? "book"
                : "user");

        return (
          <Pressable
            key={tab.key}
            onPress={() => onSelect(tab.key)}
            accessible
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            style={styles.dockSlot}
          >
            <View
              style={styles.dockItem}
            >
              <GeoIcon
                name={iconName}
                color={
                  selected
                    ? colors.accentText
                    : colors.text
                }
                size={20}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.dockLabel,
                  { color: selected ? colors.accentText : colors.textMuted },
                ]}
              >
                {tab.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );

  if (NATIVE_LIQUID_GLASS) {
    return (
      <View pointerEvents="box-none" style={styles.dockOuter}>
        <GlassContainer spacing={10} style={styles.dockGlassContainer}>
          <GlassView
            glassEffectStyle="regular"
            tintColor={colors.glassTint}
            colorScheme={themeMode}
            isInteractive
            style={[styles.dockPill, { borderColor: colors.borderBright }]}
          >
            {dockBody}
          </GlassView>
        </GlassContainer>
      </View>
    );
  }

  return (
    <View pointerEvents="box-none" style={styles.dockOuter}>
      <LiquidSurface
        radius={999}
        glassStyle="regular"
        tintColor={colors.surfaceStrong}
        intensity={64}
        style={[styles.dockPill, { borderColor: colors.borderBright }]}
      >
        {dockBody}
      </LiquidSurface>
    </View>
  );
}

export const SquareTabBar = FloatingNavDock;

const styles = StyleSheet.create({
  backdropRoot: {
    flex: 1,
  },
  glassCard: {
    borderWidth: 1.2,
    borderRadius: 24,
    padding: 18,
    gap: 12,
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  glassInnerEdge: {
    position: "absolute",
    top: 1,
    left: 1,
    right: 1,
    bottom: 1,
    borderWidth: 1,
  },
  glassTopEdge: {
    position: "absolute",
    top: 0,
    left: 24,
    right: 24,
    height: 1.5,
    borderRadius: 99,
  },
  bentoTile: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 10,
    gap: 4,
    overflow: "hidden",
  },
  bentoLabel: {
    fontSize: 11.5,
    fontWeight: "600",
  },
  bentoValue: {
    fontSize: 13.5,
    fontWeight: "800",
  },
  bentoTrack: {
    height: 4,
    borderRadius: 99,
    overflow: "hidden",
    marginTop: 4,
  },
  bentoFill: {
    height: 4,
    borderRadius: 99,
  },
  pillChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 7,
    overflow: "hidden",
  },
  pillChipText: {
    fontSize: 13,
    fontWeight: "700",
  },
  pillChipBadge: {
    width: 18,
    height: 18,
    borderRadius: 99,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  button: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 999,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 12,
    overflow: "hidden",
  },
  buttonText: {
    fontSize: 14.5,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: 0.1,
  },
  banner: {
    padding: 18,
  },
  bannerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  bannerTitle: {
    fontSize: 17,
    fontWeight: "800",
  },
  badgePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  bannerBadge: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  bannerMode: {
    fontSize: 15,
    fontWeight: "700",
  },
  wsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  wsText: {
    fontSize: 13,
    fontWeight: "600",
  },
  dockOuter: {
    position: "absolute",
    left: 18,
    right: 18,
    bottom: 10,
    alignItems: "center",
  },
  dockGlassContainer: {
    width: "100%",
    maxWidth: 420,
  },
  dockPill: {
    width: "100%",
    maxWidth: 420,
    borderWidth: 1,
    borderRadius: 999,
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 7 },
    elevation: 8,
  },
  dockInnerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dockActiveOrb: {
    position: "absolute",
    left: 0,
    top: 4,
    height: 60,
    borderRadius: 22,
    overflow: "hidden",
    shadowColor: "#EA6A11",
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  dockSlot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dockItem: {
    flex: 1,
    minWidth: 0,
    height: 60,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 3,
  },
  dockLabel: {
    maxWidth: "100%",
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "700",
    letterSpacing: 0.05,
  },
});
