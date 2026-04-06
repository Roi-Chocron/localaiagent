import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import React, { useState } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AddServerModal } from "@/components/AddServerModal";
import { ServerCard } from "@/components/ServerCard";
import { useAgent } from "@/contexts/AgentContext";
import { useColors } from "@/hooks/useColors";

export default function ServersScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { servers, addServer, connectServer, disconnectServer, removeServer } = useAgent();
  const [showAddModal, setShowAddModal] = useState(false);

  const tabBarHeight = useBottomTabBarHeight();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = tabBarHeight + (Platform.OS === "web" ? 8 : insets.bottom);

  const connectedServers = servers.filter((s) => s.status === "connected");
  const totalTools = connectedServers.reduce((acc, s) => acc + s.tools.length, 0);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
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
        <View>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>MCP Servers</Text>
          <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
            {connectedServers.length} connected · {totalTools} tools available
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
          onPress={() => setShowAddModal(true)}
        >
          <Feather name="plus" size={18} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Stats */}
      {servers.length > 0 && (
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: colors.glass, borderColor: colors.glassBorder }]}>
            <MaterialCommunityIcons name="server-network" size={16} color={colors.primary} />
            <Text style={[styles.statValue, { color: colors.foreground }]}>{servers.length}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Servers</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.glass, borderColor: colors.glassBorder }]}>
            <Feather name="wifi" size={16} color={colors.success} />
            <Text style={[styles.statValue, { color: colors.foreground }]}>{connectedServers.length}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Connected</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.glass, borderColor: colors.glassBorder }]}>
            <Feather name="tool" size={16} color={colors.tool} />
            <Text style={[styles.statValue, { color: colors.foreground }]}>{totalTools}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Tools</Text>
          </View>
        </View>
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: bottomInset + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {servers.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.muted, borderColor: colors.border }]}>
              <MaterialCommunityIcons name="server-off" size={32} color={colors.mutedForeground} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              No MCP Servers
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
              Connect to MCP servers to give the agent access to external tools like web search, file access, and database queries.
            </Text>
            <TouchableOpacity
              style={[styles.emptyAddBtn, { backgroundColor: colors.primary }]}
              onPress={() => setShowAddModal(true)}
            >
              <Feather name="plus" size={16} color="#fff" />
              <Text style={styles.emptyAddText}>Add Your First Server</Text>
            </TouchableOpacity>

            {/* Info section */}
            <View style={[styles.infoBox, { backgroundColor: colors.glass, borderColor: colors.glassBorder }]}>
              <Text style={[styles.infoTitle, { color: colors.foreground }]}>
                What is MCP?
              </Text>
              <Text style={[styles.infoText, { color: colors.mutedForeground }]}>
                Model Context Protocol (MCP) is an open standard that lets AI agents communicate with external tools and services. The agent automatically discovers what tools each server provides and uses them intelligently when answering your questions.
              </Text>
            </View>
          </View>
        ) : (
          servers.map((server) => (
            <ServerCard
              key={server.id}
              server={server}
              onConnect={() => connectServer(server.id)}
              onDisconnect={() => disconnectServer(server.id)}
              onRemove={() => removeServer(server.id)}
            />
          ))
        )}
      </ScrollView>

      <AddServerModal
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        onAdd={addServer}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    marginBottom: 2,
  },
  headerSubtitle: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  statCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    alignItems: "center",
    gap: 4,
  },
  statValue: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    lineHeight: 24,
  },
  statLabel: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
    letterSpacing: 0.3,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 8,
  },
  emptyState: {
    alignItems: "center",
    paddingHorizontal: 32,
    paddingTop: 40,
    gap: 12,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
  },
  emptyDesc: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 21,
  },
  emptyAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 14,
    paddingHorizontal: 24,
    paddingVertical: 13,
    marginTop: 8,
  },
  emptyAddText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  infoBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginTop: 16,
    width: "100%",
    gap: 8,
  },
  infoTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  infoText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
  },
});
