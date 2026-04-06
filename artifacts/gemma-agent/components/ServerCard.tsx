import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useRef, useState } from "react";
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useColors } from "@/hooks/useColors";
import type { MCPServer } from "@/lib/MCPConnector";

interface ServerCardProps {
  server: MCPServer;
  onConnect: () => void;
  onDisconnect: () => void;
  onRemove: () => void;
}

function StatusDot({ status, colors }: { status: MCPServer["status"]; colors: ReturnType<typeof useColors> }) {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    if (status === "connecting") {
      const anim = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 0.3, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      );
      anim.start();
      return () => anim.stop();
    }
    pulseAnim.setValue(1);
  }, [status]);

  const color =
    status === "connected"
      ? colors.success
      : status === "connecting"
      ? colors.warning
      : status === "error"
      ? colors.destructive
      : colors.mutedForeground;

  return (
    <Animated.View
      style={[styles.statusDot, { backgroundColor: color, opacity: pulseAnim }]}
    />
  );
}

export function ServerCard({ server, onConnect, onDisconnect, onRemove }: ServerCardProps) {
  const colors = useColors();
  const [showTools, setShowTools] = useState(false);
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.97, duration: 80, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1, duration: 80, useNativeDriver: true }),
    ]).start();
  };

  const handleConnect = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    handlePress();
    onConnect();
  };

  const handleDisconnect = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onDisconnect();
  };

  const handleRemove = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    onRemove();
  };

  const statusLabel = {
    connected: "Connected",
    connecting: "Connecting...",
    disconnected: "Disconnected",
    error: "Error",
  }[server.status];

  const statusColor =
    server.status === "connected"
      ? colors.success
      : server.status === "connecting"
      ? colors.warning
      : server.status === "error"
      ? colors.destructive
      : colors.mutedForeground;

  return (
    <Animated.View style={[styles.card, { transform: [{ scale: scaleAnim }] }]}>
      <View
        style={[
          styles.cardInner,
          {
            backgroundColor: colors.glass,
            borderColor: server.status === "connected" ? colors.success + "30" : colors.glassBorder,
          },
        ]}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={[styles.iconBg, { backgroundColor: colors.primary + "15" }]}>
            <MaterialCommunityIcons name="server-network" size={18} color={colors.primary} />
          </View>
          <View style={styles.headerInfo}>
            <Text style={[styles.serverName, { color: colors.foreground }]} numberOfLines={1}>
              {server.name}
            </Text>
            <Text style={[styles.serverUrl, { color: colors.mutedForeground }]} numberOfLines={1}>
              {server.url}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <StatusDot status={server.status} colors={colors} />
            <Text style={[styles.statusLabel, { color: statusColor }]}>{statusLabel}</Text>
          </View>
        </View>

        {/* Transport badge */}
        <View style={styles.badges}>
          <View style={[styles.badge, { backgroundColor: colors.muted, borderColor: colors.border }]}>
            <Feather name="wifi" size={10} color={colors.mutedForeground} />
            <Text style={[styles.badgeText, { color: colors.mutedForeground }]}>
              {server.transport.toUpperCase()}
            </Text>
          </View>
          {server.tools.length > 0 && (
            <TouchableOpacity
              style={[styles.badge, { backgroundColor: colors.tool + "15", borderColor: colors.tool + "30" }]}
              onPress={() => setShowTools((s) => !s)}
            >
              <Feather name="tool" size={10} color={colors.tool} />
              <Text style={[styles.badgeText, { color: colors.tool }]}>
                {server.tools.length} tool{server.tools.length !== 1 ? "s" : ""}
              </Text>
              <Feather name={showTools ? "chevron-up" : "chevron-down"} size={10} color={colors.tool} />
            </TouchableOpacity>
          )}
        </View>

        {/* Tools list */}
        {showTools && server.tools.length > 0 && (
          <View style={[styles.toolsList, { borderTopColor: colors.border }]}>
            {server.tools.map((tool) => (
              <View key={tool.name} style={[styles.toolItem, { borderColor: colors.border }]}>
                <Feather name="zap" size={11} color={colors.tool} />
                <View style={styles.toolInfo}>
                  <Text style={[styles.toolName, { color: colors.foreground }]}>{tool.name}</Text>
                  {tool.description && (
                    <Text style={[styles.toolDesc, { color: colors.mutedForeground }]} numberOfLines={2}>
                      {tool.description}
                    </Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Error */}
        {server.errorMessage && (
          <View style={[styles.errorBox, { backgroundColor: colors.destructive + "12", borderColor: colors.destructive + "30" }]}>
            <Feather name="alert-circle" size={12} color={colors.destructive} />
            <Text style={[styles.errorText, { color: colors.destructive }]} numberOfLines={2}>
              {server.errorMessage}
            </Text>
          </View>
        )}

        {/* Actions */}
        <View style={styles.actions}>
          {server.status === "connected" ? (
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.muted, borderColor: colors.border }]}
              onPress={handleDisconnect}
            >
              <Feather name="wifi-off" size={14} color={colors.mutedForeground} />
              <Text style={[styles.actionText, { color: colors.mutedForeground }]}>Disconnect</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[
                styles.actionBtn,
                {
                  backgroundColor: server.status === "connecting" ? colors.muted : colors.primary,
                  borderColor: server.status === "connecting" ? colors.border : colors.primary,
                },
              ]}
              onPress={handleConnect}
              disabled={server.status === "connecting"}
            >
              <Feather
                name={server.status === "connecting" ? "loader" : "wifi"}
                size={14}
                color={server.status === "connecting" ? colors.mutedForeground : "#fff"}
              />
              <Text
                style={[
                  styles.actionText,
                  { color: server.status === "connecting" ? colors.mutedForeground : "#fff" },
                ]}
              >
                {server.status === "connecting" ? "Connecting..." : "Connect"}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.removeBtn, { borderColor: colors.destructive + "40" }]}
            onPress={handleRemove}
          >
            <Feather name="trash-2" size={14} color={colors.destructive} />
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginBottom: 12,
  },
  cardInner: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  iconBg: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  headerInfo: {
    flex: 1,
  },
  serverName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 2,
  },
  serverUrl: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  badges: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
  },
  toolsList: {
    borderTopWidth: 1,
    paddingTop: 12,
    marginBottom: 12,
    gap: 8,
  },
  toolItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: 8,
  },
  toolInfo: {
    flex: 1,
  },
  toolName: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 2,
  },
  toolDesc: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    lineHeight: 16,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: 8,
    borderWidth: 1,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    flex: 1,
    lineHeight: 16,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 9,
  },
  actionText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  removeBtn: {
    width: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
