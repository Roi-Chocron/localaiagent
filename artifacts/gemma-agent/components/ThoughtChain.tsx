import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useColors } from "@/hooks/useColors";
import type { ThoughtStep } from "@/lib/Gemma4Manager";

interface ThoughtChainProps {
  steps: ThoughtStep[];
  isStreaming?: boolean;
}

interface StepIconProps {
  type: ThoughtStep["type"];
  colors: ReturnType<typeof useColors>;
}

function StepIcon({ type, colors }: StepIconProps) {
  switch (type) {
    case "thinking":
      return <MaterialCommunityIcons name="brain" size={14} color={colors.thinking} />;
    case "tool_call":
      return <Feather name="tool" size={13} color={colors.tool} />;
    case "tool_result":
      return <Feather name="check-circle" size={13} color={colors.success} />;
    case "answer":
      return <Feather name="zap" size={13} color={colors.primary} />;
    default:
      return <Feather name="circle" size={13} color={colors.mutedForeground} />;
  }
}

function getStepLabel(type: ThoughtStep["type"]): string {
  switch (type) {
    case "thinking": return "Reasoning";
    case "tool_call": return "Tool Call";
    case "tool_result": return "Tool Result";
    case "answer": return "Composing";
    default: return "Step";
  }
}

function getStepAccent(type: ThoughtStep["type"], colors: ReturnType<typeof useColors>): string {
  switch (type) {
    case "thinking": return colors.thinking;
    case "tool_call": return colors.tool;
    case "tool_result": return colors.success;
    case "answer": return colors.primary;
    default: return colors.mutedForeground;
  }
}

interface ThoughtStepItemProps {
  step: ThoughtStep;
  index: number;
}

function ThoughtStepItem({ step, index }: ThoughtStepItemProps) {
  const colors = useColors();
  const slideAnim = useRef(new Animated.Value(-10)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const accent = getStepAccent(step.type, colors);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        delay: index * 50,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        delay: index * 50,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const [expanded, setExpanded] = useState(step.type !== "thinking");

  return (
    <Animated.View
      style={[
        styles.stepContainer,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
          borderLeftColor: accent + "50",
        },
      ]}
    >
      <TouchableOpacity
        style={styles.stepHeader}
        onPress={() => setExpanded((e) => !e)}
        activeOpacity={0.7}
      >
        <View style={[styles.stepIconBadge, { backgroundColor: accent + "18" }]}>
          <StepIcon type={step.type} colors={colors} />
        </View>
        <Text style={[styles.stepLabel, { color: accent }]}>
          {getStepLabel(step.type)}
        </Text>
        {step.toolName && (
          <View style={[styles.toolBadge, { backgroundColor: colors.tool + "18", borderColor: colors.tool + "30" }]}>
            <Text style={[styles.toolBadgeText, { color: colors.tool }]}>
              {step.toolName}
            </Text>
          </View>
        )}
        <View style={styles.expandIcon}>
          <Feather
            name={expanded ? "chevron-up" : "chevron-down"}
            size={12}
            color={colors.mutedForeground}
          />
        </View>
      </TouchableOpacity>

      {expanded && (
        <View style={styles.stepContent}>
          <Text style={[styles.stepText, { color: colors.mutedForeground }]}>
            {step.content}
          </Text>
          {step.toolParams && (
            <View style={[styles.paramsBox, { backgroundColor: colors.muted, borderColor: colors.border }]}>
              <Text style={[styles.paramsLabel, { color: colors.mutedForeground }]}>
                Parameters
              </Text>
              <Text style={[styles.paramsText, { color: colors.foreground }]}>
                {JSON.stringify(step.toolParams, null, 2)}
              </Text>
            </View>
          )}
        </View>
      )}
    </Animated.View>
  );
}

export function ThoughtChain({ steps, isStreaming }: ThoughtChainProps) {
  const colors = useColors();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (!isCollapsed) {
      scrollRef.current?.scrollToEnd({ animated: true });
    }
  }, [steps.length, isCollapsed]);

  if (steps.length === 0) return null;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.thoughtBg,
          borderColor: colors.thoughtBorder,
        },
      ]}
    >
      <TouchableOpacity
        style={styles.header}
        onPress={() => setIsCollapsed((c) => !c)}
        activeOpacity={0.7}
      >
        <View style={styles.headerLeft}>
          <MaterialCommunityIcons
            name="thought-bubble-outline"
            size={14}
            color={colors.primary}
          />
          <Text style={[styles.headerTitle, { color: colors.primary }]}>
            Thought Chain
          </Text>
          <View style={[styles.stepCount, { backgroundColor: colors.primary + "20" }]}>
            <Text style={[styles.stepCountText, { color: colors.primary }]}>
              {steps.length}
            </Text>
          </View>
          {isStreaming && (
            <View style={[styles.liveIndicator, { backgroundColor: colors.success }]} />
          )}
        </View>
        <Feather
          name={isCollapsed ? "chevron-down" : "chevron-up"}
          size={14}
          color={colors.mutedForeground}
        />
      </TouchableOpacity>

      {!isCollapsed && (
        <ScrollView
          ref={scrollRef}
          style={styles.stepsScroll}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled
        >
          {steps.map((step, i) => (
            <ThoughtStepItem key={step.id} step={step} index={i} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerTitle: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.3,
  },
  stepCount: {
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  stepCountText: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
  },
  liveIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginLeft: 2,
  },
  stepsScroll: {
    maxHeight: 200,
  },
  stepContainer: {
    marginHorizontal: 12,
    marginBottom: 8,
    borderLeftWidth: 2,
    paddingLeft: 10,
  },
  stepHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
  },
  stepIconBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  stepLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.3,
    flex: 1,
  },
  toolBadge: {
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  toolBadgeText: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
  },
  expandIcon: {
    padding: 2,
  },
  stepContent: {
    paddingTop: 4,
    paddingBottom: 8,
  },
  stepText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
  paramsBox: {
    marginTop: 8,
    borderRadius: 8,
    borderWidth: 1,
    padding: 8,
  },
  paramsLabel: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
    marginBottom: 4,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  paramsText: {
    fontSize: 11,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    lineHeight: 16,
  },
});
