import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  I18nManager,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import type { ChatMessage } from "@/contexts/AgentContext";
import { useColors } from "@/hooks/useColors";
import { ThoughtChain } from "./ThoughtChain";

interface ChatBubbleProps {
  message: ChatMessage;
}

/** Detect Hebrew / Arabic / RTL characters */
const RTL_REGEX = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\uFB1D-\uFDFF\uFE70-\uFEFF]/;

function isRTLText(text: string): boolean {
  return RTL_REGEX.test(text);
}

function TypingDots() {
  const colors = useColors();
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = (dot: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, { toValue: -4, duration: 300, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0, duration: 300, useNativeDriver: true }),
          Animated.delay(600),
        ])
      );
    const a1 = anim(dot1, 0);
    const a2 = anim(dot2, 150);
    const a3 = anim(dot3, 300);
    a1.start(); a2.start(); a3.start();
    return () => { a1.stop(); a2.stop(); a3.stop(); };
  }, []);

  const dotStyle = (v: Animated.Value) => ({
    transform: [{ translateY: v }],
    width: 5, height: 5, borderRadius: 2.5,
    backgroundColor: colors.mutedForeground,
    marginHorizontal: 2,
  });

  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: 6 }}>
      <Animated.View style={dotStyle(dot1)} />
      <Animated.View style={dotStyle(dot2)} />
      <Animated.View style={dotStyle(dot3)} />
    </View>
  );
}

export function ChatBubble({ message }: ChatBubbleProps) {
  const colors = useColors();
  const isUser = message.role === "user";
  const slideAnim = useRef(new Animated.Value(isUser ? 20 : -20)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(slideAnim, { toValue: 0, tension: 80, friction: 12, useNativeDriver: true }),
      Animated.timing(fadeAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
    ]).start();
  }, []);

  const handleLongPress = () => Haptics.selectionAsync();

  const showThoughts = !isUser && (message.thoughtSteps?.length ?? 0) > 0;
  const showTyping = !isUser && message.isStreaming && !message.content;

  // RTL detection per-message
  const textIsRTL = isRTLText(message.content);
  const writingDir = textIsRTL ? "rtl" : "ltr";
  const textAlign = textIsRTL ? "right" : "left";
  const fontFamily = textIsRTL ? "Rubik_400Regular" : "Rubik_400Regular";

  return (
    <Animated.View
      style={[
        styles.container,
        isUser ? styles.userContainer : styles.agentContainer,
        { opacity: fadeAnim, transform: [{ translateX: slideAnim }] },
      ]}
    >
      {!isUser && (
        <View style={[styles.avatar, { backgroundColor: colors.primary + "22", borderColor: colors.primary + "40" }]}>
          <Feather name="cpu" size={12} color={colors.primary} />
        </View>
      )}

      <View style={[styles.bubbleWrapper, isUser ? styles.userBubbleWrapper : styles.agentBubbleWrapper]}>
        {showThoughts && (
          <ThoughtChain steps={message.thoughtSteps ?? []} isStreaming={message.isStreaming} />
        )}

        <TouchableOpacity
          activeOpacity={0.85}
          onLongPress={handleLongPress}
          style={[
            styles.bubble,
            isUser
              ? [styles.userBubble, { backgroundColor: colors.userBubble }]
              : [styles.agentBubble, { backgroundColor: colors.agentBubble, borderColor: colors.glassBorder }],
          ]}
        >
          {showTyping ? (
            <TypingDots />
          ) : (
            <Text
              style={[
                styles.messageText,
                {
                  color: isUser ? "#ffffff" : colors.foreground,
                  fontFamily,
                  textAlign,
                  writingDirection: writingDir,
                },
              ]}
            >
              {message.content}
            </Text>
          )}
        </TouchableOpacity>

        <Text
          style={[
            styles.timestamp,
            { color: colors.mutedForeground, textAlign: isUser ? "right" : "left" },
          ]}
        >
          {new Date(message.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </Text>
      </View>

      {isUser && (
        <View style={[styles.avatar, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
          <Feather name="user" size={12} color={colors.secondaryForeground} />
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginHorizontal: 16,
    marginVertical: 4,
    gap: 8,
  },
  userContainer: { justifyContent: "flex-end" },
  agentContainer: { justifyContent: "flex-start" },
  avatar: {
    width: 28, height: 28, borderRadius: 14, borderWidth: 1,
    alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
  bubbleWrapper: { flex: 1, maxWidth: "80%" },
  userBubbleWrapper: { alignItems: "flex-end" },
  agentBubbleWrapper: { alignItems: "flex-start" },
  bubble: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, maxWidth: "100%" },
  userBubble: { borderBottomRightRadius: 4 },
  agentBubble: { borderBottomLeftRadius: 4, borderWidth: 1 },
  messageText: {
    fontSize: 15,
    fontFamily: "Rubik_400Regular",
    lineHeight: 22,
  },
  timestamp: {
    fontSize: 10,
    fontFamily: "Rubik_300Light",
    marginTop: 4,
    marginHorizontal: 4,
  },
});
