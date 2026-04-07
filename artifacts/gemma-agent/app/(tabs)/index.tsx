import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useRef } from "react";
import {
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ChatBubble } from "@/components/ChatBubble";
import { ChatInput } from "@/components/ChatInput";
import { ModelDownloader } from "@/components/ModelDownloader";
import { ModelLoadingScreen } from "@/components/ModelLoadingScreen";
import { useAgent } from "@/contexts/AgentContext";
import { useColors } from "@/hooks/useColors";

function EmptyChat() {
  const colors = useColors();
  return (
    <View style={styles.emptyContainer}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "30" }]}>
        <Feather name="cpu" size={32} color={colors.primary} />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
        Gemma 4 Agent
      </Text>
      <Text style={[styles.emptySubtitle, { color: colors.mutedForeground }]}>
        On-device AI with MCP tool access
      </Text>
      <View style={styles.chipRow}>
        <View style={[styles.chip, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Feather name="shield" size={11} color={colors.success} />
          <Text style={[styles.chipText, { color: colors.mutedForeground }]}>100% On-device</Text>
        </View>
        <View style={[styles.chip, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Feather name="tool" size={11} color={colors.tool} />
          <Text style={[styles.chipText, { color: colors.mutedForeground }]}>MCP Tools</Text>
        </View>
        <View style={[styles.chip, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Feather name="eye" size={11} color={colors.primary} />
          <Text style={[styles.chipText, { color: colors.mutedForeground }]}>Thought Chain</Text>
        </View>
      </View>
    </View>
  );
}

export default function ChatScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const {
    messages, isLoading, isModelLoading, isDownloadPhase,
    modelLoadProgress, sendMessage, clearMessages, servers, onModelDownloaded,
  } = useAgent();
  const flatListRef = useRef<FlatList>(null);

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const connectedCount = servers.filter((s) => s.status === "connected").length;

  // Phase 1: Download model file (native Android builds only)
  if (isDownloadPhase) {
    return <ModelDownloader onComplete={onModelDownloaded} />;
  }

  // Phase 2: LLM engine initialisation
  if (isModelLoading) {
    return <ModelLoadingScreen progress={modelLoadProgress} />;
  }

  return (
    <KeyboardAvoidingView
      style={styles.keyboardView}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      <LinearGradient
        colors={[colors.background, colors.background]}
        style={styles.container}
      >
        {/* Custom Header */}
        <View
          style={[
            styles.header,
            {
              paddingTop: topInset + 12,
              backgroundColor: colors.glassStrong,
              borderBottomColor: colors.glassBorder,
            },
          ]}
        >
          <View style={styles.headerLeft}>
            <View style={[styles.modelBadge, { backgroundColor: colors.primary + "18", borderColor: colors.primary + "30" }]}>
              <View style={[styles.modelDot, { backgroundColor: colors.success }]} />
              <Text style={[styles.modelBadgeText, { color: colors.primary }]}>Gemma 4 E4B</Text>
            </View>
            {connectedCount > 0 && (
              <View style={[styles.toolsBadge, { backgroundColor: colors.tool + "15", borderColor: colors.tool + "30" }]}>
                <Feather name="tool" size={10} color={colors.tool} />
                <Text style={[styles.toolsBadgeText, { color: colors.tool }]}>
                  {connectedCount} server{connectedCount !== 1 ? "s" : ""}
                </Text>
              </View>
            )}
          </View>
          {messages.length > 0 && (
            <TouchableOpacity onPress={clearMessages} style={styles.clearBtn}>
              <Feather name="trash-2" size={18} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}
        </View>

        {/* Messages */}
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => <ChatBubble message={item} />}
          contentContainerStyle={styles.messageList}
          ListEmptyComponent={<EmptyChat />}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          scrollEnabled
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        />

        {/* Input */}
        <ChatInput
          onSend={sendMessage}
          isLoading={isLoading}
          disabled={isModelLoading}
        />
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardView: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  modelBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  modelDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  modelBadgeText: {
    fontSize: 12,
    fontFamily: "Rubik_600SemiBold",
  },
  toolsBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  toolsBadgeText: {
    fontSize: 11,
    fontFamily: "Rubik_500Medium",
  },
  clearBtn: {
    padding: 6,
  },
  messageList: {
    paddingVertical: 12,
    flexGrow: 1,
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    paddingVertical: 60,
    gap: 12,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 22,
    fontFamily: "Rubik_700Bold",
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Rubik_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "center",
    marginTop: 4,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipText: {
    fontSize: 11,
    fontFamily: "Rubik_500Medium",
  },
});
