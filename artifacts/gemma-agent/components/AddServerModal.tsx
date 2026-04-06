import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MCP_PRESETS } from "@/lib/MCPConnector";
import type { MCPServer } from "@/lib/MCPConnector";
import { useColors } from "@/hooks/useColors";

interface AddServerModalProps {
  visible: boolean;
  onClose: () => void;
  onAdd: (
    name: string,
    url: string,
    transport: MCPServer["transport"],
    authToken?: string
  ) => void;
}

export function AddServerModal({ visible, onClose, onAdd }: AddServerModalProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [transport, setTransport] = useState<MCPServer["transport"]>("jsonrpc");
  const [authToken, setAuthToken] = useState("");
  const [showAuth, setShowAuth] = useState(false);
  const [error, setError] = useState("");

  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const reset = () => {
    setName(""); setUrl(""); setTransport("jsonrpc");
    setAuthToken(""); setShowAuth(false); setError("");
  };

  const handleClose = () => { reset(); onClose(); };

  const handleAdd = () => {
    if (!name.trim()) { setError("Server name is required"); return; }
    const isDemo = url.startsWith("mock://") || url === "";
    if (!isDemo && !url.startsWith("http://") && !url.startsWith("https://")) {
      setError("URL must start with http:// or https://");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onAdd(name.trim(), url.trim() || `mock://${name.toLowerCase().replace(/\s+/g, "-")}`,
      transport, authToken.trim() || undefined);
    handleClose();
  };

  const applyPreset = (preset: typeof MCP_PRESETS[0]) => {
    setName(preset.name);
    setUrl(preset.url);
    setTransport(preset.transport);
    setError("");
    // Zapier and Tavily need auth tokens
    if (preset.url.includes("zapier") || preset.url.includes("tavily")) {
      setShowAuth(true);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} onPress={handleClose} />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.keyboardView}>
          <View style={[styles.sheet, { backgroundColor: colors.glassStrong, borderColor: colors.glassBorder, paddingBottom: bottomPad + 16 }]}>
            <View style={[styles.handle, { backgroundColor: colors.border }]} />

            <View style={styles.titleRow}>
              <Text style={[styles.title, { color: colors.foreground }]}>Add MCP Server</Text>
              <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Presets */}
              <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Quick Presets</Text>
              <View style={styles.presets}>
                {MCP_PRESETS.map((preset) => (
                  <TouchableOpacity
                    key={preset.name}
                    style={[styles.presetBtn, { backgroundColor: colors.muted, borderColor: colors.border }]}
                    onPress={() => applyPreset(preset)}
                  >
                    <Text style={[styles.presetTitle, { color: colors.foreground }]} numberOfLines={1}>
                      {preset.name}
                    </Text>
                    <Text style={[styles.presetDesc, { color: colors.mutedForeground }]} numberOfLines={1}>
                      {preset.description}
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
                  placeholder="https://mcp-server-url.com/mcp"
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
                {(["jsonrpc", "sse", "simulated"] as const).map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[
                      styles.transportBtn,
                      { backgroundColor: transport === t ? colors.primary : colors.muted, borderColor: transport === t ? colors.primary : colors.border },
                    ]}
                    onPress={() => setTransport(t)}
                  >
                    <Text style={[styles.transportText, { color: transport === t ? "#fff" : colors.mutedForeground }]}>
                      {t === "simulated" ? "Demo" : t.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Auth Token (optional) */}
              <TouchableOpacity
                style={[styles.authToggle, { borderColor: colors.border }]}
                onPress={() => setShowAuth(!showAuth)}
              >
                <Feather name="key" size={13} color={colors.mutedForeground} />
                <Text style={[styles.authToggleText, { color: colors.mutedForeground }]}>
                  {showAuth ? "Hide" : "Add"} Auth Token (optional)
                </Text>
                <Feather name={showAuth ? "chevron-up" : "chevron-down"} size={13} color={colors.mutedForeground} />
              </TouchableOpacity>

              {showAuth && (
                <View style={[styles.inputGroup, { borderColor: colors.accent, backgroundColor: colors.muted }]}>
                  <Feather name="lock" size={14} color={colors.accent} />
                  <TextInput
                    style={[styles.input, { color: colors.foreground }]}
                    placeholder="Bearer token / API key"
                    placeholderTextColor={colors.mutedForeground}
                    value={authToken}
                    onChangeText={setAuthToken}
                    autoCapitalize="none"
                    secureTextEntry={false}
                    autoCorrect={false}
                  />
                </View>
              )}

              {error ? (
                <View style={[styles.errorRow, { backgroundColor: colors.destructive + "12" }]}>
                  <Feather name="alert-circle" size={12} color={colors.destructive} />
                  <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
                </View>
              ) : null}

              <TouchableOpacity style={[styles.addBtn, { backgroundColor: colors.primary }]} onPress={handleAdd}>
                <Feather name="plus" size={18} color="#fff" />
                <Text style={styles.addBtnText}>Add Server</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.5)" },
  keyboardView: { justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, paddingHorizontal: 20, paddingTop: 12, maxHeight: "92%" },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 },
  title: { fontSize: 18, fontFamily: "Rubik_700Bold" },
  closeBtn: { padding: 4 },
  sectionLabel: { fontSize: 11, fontFamily: "Rubik_500Medium", letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 10 },
  presets: { gap: 8, marginBottom: 20 },
  presetBtn: { borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10 },
  presetTitle: { fontSize: 13, fontFamily: "Rubik_600SemiBold", marginBottom: 2 },
  presetDesc: { fontSize: 11, fontFamily: "Rubik_400Regular" },
  inputGroup: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10 },
  input: { flex: 1, fontSize: 14, fontFamily: "Rubik_400Regular" },
  transportRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  transportBtn: { flex: 1, borderRadius: 10, borderWidth: 1, paddingVertical: 10, alignItems: "center" },
  transportText: { fontSize: 12, fontFamily: "Rubik_600SemiBold", letterSpacing: 0.4 },
  authToggle: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 8, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 10 },
  authToggleText: { flex: 1, fontSize: 12, fontFamily: "Rubik_400Regular" },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, marginBottom: 12 },
  errorText: { fontSize: 12, fontFamily: "Rubik_400Regular", flex: 1 },
  addBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, paddingVertical: 14, marginTop: 4 },
  addBtnText: { fontSize: 15, fontFamily: "Rubik_600SemiBold", color: "#fff" },
});
