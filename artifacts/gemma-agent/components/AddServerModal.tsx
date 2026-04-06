import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";

interface AddServerModalProps {
  visible: boolean;
  onClose: () => void;
  onAdd: (name: string, url: string, transport: "sse" | "jsonrpc") => void;
}

const QUICK_PRESETS = [
  { name: "Local Filesystem", url: "http://localhost:3100/filesystem", transport: "jsonrpc" as const },
  { name: "Local Search", url: "http://localhost:3101/search", transport: "sse" as const },
  { name: "SQLite DB", url: "http://localhost:3102/sqlite", transport: "jsonrpc" as const },
];

export function AddServerModal({ visible, onClose, onAdd }: AddServerModalProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [transport, setTransport] = useState<"sse" | "jsonrpc">("jsonrpc");
  const [error, setError] = useState("");

  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const reset = () => {
    setName("");
    setUrl("");
    setTransport("jsonrpc");
    setError("");
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleAdd = () => {
    if (!name.trim()) { setError("Server name is required"); return; }
    if (!url.trim()) { setError("Server URL is required"); return; }
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      setError("URL must start with http:// or https://");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onAdd(name.trim(), url.trim(), transport);
    handleClose();
  };

  const applyPreset = (preset: typeof QUICK_PRESETS[0]) => {
    setName(preset.name);
    setUrl(preset.url);
    setTransport(preset.transport);
    setError("");
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} onPress={handleClose} />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.keyboardView}
        >
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: colors.glassStrong,
                borderColor: colors.glassBorder,
                paddingBottom: bottomPad + 16,
              },
            ]}
          >
            {/* Handle */}
            <View style={[styles.handle, { backgroundColor: colors.border }]} />

            {/* Title */}
            <View style={styles.titleRow}>
              <Text style={[styles.title, { color: colors.foreground }]}>Add MCP Server</Text>
              <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            {/* Quick presets */}
            <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Quick Presets</Text>
            <View style={styles.presets}>
              {QUICK_PRESETS.map((preset) => (
                <TouchableOpacity
                  key={preset.name}
                  style={[styles.presetBtn, { backgroundColor: colors.muted, borderColor: colors.border }]}
                  onPress={() => applyPreset(preset)}
                >
                  <Text style={[styles.presetText, { color: colors.foreground }]} numberOfLines={1}>
                    {preset.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Form */}
            <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Server Details</Text>

            <View style={[styles.inputGroup, { borderColor: colors.border, backgroundColor: colors.muted }]}>
              <Feather name="server" size={14} color={colors.mutedForeground} />
              <TextInput
                style={[styles.input, { color: colors.foreground }]}
                placeholder="Server name"
                placeholderTextColor={colors.mutedForeground}
                value={name}
                onChangeText={(t) => { setName(t); setError(""); }}
                autoCapitalize="words"
              />
            </View>

            <View style={[styles.inputGroup, { borderColor: colors.border, backgroundColor: colors.muted }]}>
              <Feather name="link" size={14} color={colors.mutedForeground} />
              <TextInput
                style={[styles.input, { color: colors.foreground }]}
                placeholder="https://mcp-server-url.com/path"
                placeholderTextColor={colors.mutedForeground}
                value={url}
                onChangeText={(t) => { setUrl(t); setError(""); }}
                autoCapitalize="none"
                keyboardType="url"
                autoCorrect={false}
              />
            </View>

            {/* Transport */}
            <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Transport</Text>
            <View style={styles.transportRow}>
              {(["jsonrpc", "sse"] as const).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[
                    styles.transportBtn,
                    {
                      backgroundColor: transport === t ? colors.primary : colors.muted,
                      borderColor: transport === t ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setTransport(t)}
                >
                  <Text
                    style={[
                      styles.transportText,
                      { color: transport === t ? "#fff" : colors.mutedForeground },
                    ]}
                  >
                    {t.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {error ? (
              <View style={[styles.errorRow, { backgroundColor: colors.destructive + "12" }]}>
                <Feather name="alert-circle" size={12} color={colors.destructive} />
                <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.addBtn, { backgroundColor: colors.primary }]}
              onPress={handleAdd}
            >
              <Feather name="plus" size={18} color="#fff" />
              <Text style={styles.addBtnText}>Add Server</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  keyboardView: {
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 16,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  title: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  closeBtn: {
    padding: 4,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginBottom: 10,
  },
  presets: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 20,
  },
  presetBtn: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  presetText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  inputGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  transportRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  transportBtn: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 10,
    alignItems: "center",
  },
  transportText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.5,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 4,
  },
  addBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
