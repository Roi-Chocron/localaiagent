import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";

const { width } = Dimensions.get("window");

interface ModelLoadingScreenProps {
  progress: number;
}

const STAGES = [
  "Initializing AICore framework...",
  "Loading Gemma 4 E4B weights...",
  "Compiling inference engine...",
  "Warming up tokenizer...",
  "Ready.",
];

export function ModelLoadingScreen({ progress }: ModelLoadingScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const stageIndex = Math.min(
    Math.floor(progress * STAGES.length),
    STAGES.length - 1
  );
  const stage = STAGES[stageIndex] ?? STAGES[0];

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();

    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1400,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1400,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  const glowOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 0.8],
  });

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  return (
    <LinearGradient
      colors={[colors.background, "#1a0a2e", colors.background]}
      style={[
        styles.container,
        { paddingTop: topInset + 20, paddingBottom: bottomInset + 20 },
      ]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        {/* Pulsing orb */}
        <View style={styles.orbContainer}>
          <Animated.View
            style={[
              styles.orbGlow,
              {
                backgroundColor: colors.primary,
                opacity: glowOpacity,
              },
            ]}
          />
          <View
            style={[
              styles.orb,
              { backgroundColor: colors.primary + "22", borderColor: colors.glassBorder },
            ]}
          >
            <View
              style={[
                styles.orbInner,
                { backgroundColor: colors.primary },
              ]}
            />
          </View>
        </View>

        <Text style={[styles.title, { color: colors.foreground }]}>
          Gemma 4 MCP Agent
        </Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          On-Device AI • Model Context Protocol
        </Text>

        {/* Progress bar */}
        <View
          style={[
            styles.progressContainer,
            { backgroundColor: colors.muted, borderColor: colors.glassBorder },
          ]}
        >
          <Animated.View
            style={[
              styles.progressFill,
              {
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: colors.primary,
              },
            ]}
          />
        </View>

        <Text style={[styles.stage, { color: colors.mutedForeground }]}>
          {stage}
        </Text>

        <Text style={[styles.percent, { color: colors.primary }]}>
          {Math.round(progress * 100)}%
        </Text>

        <View style={[styles.badge, { backgroundColor: colors.glass, borderColor: colors.glassBorder }]}>
          <Text style={[styles.badgeText, { color: colors.accent }]}>
            All inference runs on-device · Zero data sharing
          </Text>
        </View>
      </Animated.View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    alignItems: "center",
    paddingHorizontal: 32,
    width: "100%",
    maxWidth: 400,
  },
  orbContainer: {
    width: 100,
    height: 100,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 32,
  },
  orbGlow: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 50,
    opacity: 0.3,
  },
  orb: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  orbInner: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginBottom: 40,
    textAlign: "center",
    letterSpacing: 0.5,
  },
  progressContainer: {
    width: width - 80,
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    marginBottom: 16,
    borderWidth: 0,
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
  },
  stage: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginBottom: 4,
    textAlign: "center",
  },
  percent: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 40,
  },
  badge: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    textAlign: "center",
    letterSpacing: 0.3,
  },
});
