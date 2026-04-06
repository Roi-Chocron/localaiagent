import { Feather } from "@expo/vector-icons";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAgent } from "@/contexts/AgentContext";
import { useColors } from "@/hooks/useColors";
import { gemma4Manager } from "@/lib/Gemma4Manager";

function SettingRow({
  label,
  value,
  onPress,
  rightElement,
  description,
}: {
  label: string;
  value?: string;
  onPress?: () => void;
  rightElement?: React.ReactNode;
  description?: string;
}) {
  const colors = useColors();
  return (
    <TouchableOpacity
      style={[styles.settingRow, { borderBottomColor: colors.border }]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={styles.settingInfo}>
        <Text style={[styles.settingLabel, { color: colors.foreground }]}>{label}</Text>
        {description && (
          <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>{description}</Text>
        )}
      </View>
      <View style={styles.settingRight}>
        {value && <Text style={[styles.settingValue, { color: colors.mutedForeground }]}>{value}</Text>}
        {rightElement}
        {onPress && !rightElement && <Feather name="chevron-right" size={16} color={colors.mutedForeground} />}
      </View>
    </TouchableOpacity>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const colors = useColors();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{title}</Text>
      <View style={[styles.sectionCard, { backgroundColor: colors.glass, borderColor: colors.glassBorder }]}>
        {children}
      </View>
    </View>
  );
}

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { clearMessages } = useAgent();
  const config = gemma4Manager.getConfig();

  const [temperature, setTemperature] = useState(String(config.generationConfig.temperature));
  const [maxTokens, setMaxTokens] = useState(String(config.generationConfig.maxTokens));
  const [systemPrompt, setSystemPrompt] = useState(config.systemPrompt);
  const [editingPrompt, setEditingPrompt] = useState(false);
  const [privateMode, setPrivateMode] = useState(false);

  const tabBarHeight = useBottomTabBarHeight();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = tabBarHeight + (Platform.OS === "web" ? 8 : insets.bottom);

  const handleSaveConfig = () => {
    const temp = parseFloat(temperature);
    const tokens = parseInt(maxTokens, 10);
    if (isNaN(temp) || temp < 0 || temp > 2) {
      Alert.alert("Invalid value", "Temperature must be between 0 and 2");
      return;
    }
    if (isNaN(tokens) || tokens < 64 || tokens > 8192) {
      Alert.alert("Invalid value", "Max tokens must be between 64 and 8192");
      return;
    }
    gemma4Manager.updateConfig({
      systemPrompt,
      generationConfig: { temperature: temp, topP: 0.95, maxTokens: tokens },
    });
    setEditingPrompt(false);
    Alert.alert("Saved", "Model configuration updated");
  };

  const handleClearHistory = () => {
    Alert.alert(
      "Clear History",
      "This will delete all conversation messages. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: () => {
            clearMessages();
            Alert.alert("Done", "Conversation history cleared");
          },
        },
      ]
    );
  };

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
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Settings</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomInset + 20 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Model info */}
        <View style={[styles.modelCard, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "25" }]}>
          <View style={[styles.modelIcon, { backgroundColor: colors.primary + "25" }]}>
            <Feather name="cpu" size={20} color={colors.primary} />
          </View>
          <View style={styles.modelInfo}>
            <Text style={[styles.modelName, { color: colors.foreground }]}>Gemma 4 E4B</Text>
            <Text style={[styles.modelDesc, { color: colors.mutedForeground }]}>
              4 billion parameter on-device model
            </Text>
          </View>
          <View style={[styles.modelStatus, { backgroundColor: colors.success + "20" }]}>
            <View style={[styles.modelDot, { backgroundColor: colors.success }]} />
            <Text style={[styles.modelStatusText, { color: colors.success }]}>Loaded</Text>
          </View>
        </View>

        {/* Generation config */}
        <Section title="Generation">
          <View style={[styles.settingRow, { borderBottomColor: colors.border }]}>
            <View style={styles.settingInfo}>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Temperature</Text>
              <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>
                Controls response creativity (0–2)
              </Text>
            </View>
            <TextInput
              style={[styles.numInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.muted }]}
              value={temperature}
              onChangeText={setTemperature}
              keyboardType="decimal-pad"
              onEndEditing={handleSaveConfig}
            />
          </View>
          <View style={[styles.settingRow, { borderBottomColor: colors.border }]}>
            <View style={styles.settingInfo}>
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Max Tokens</Text>
              <Text style={[styles.settingDesc, { color: colors.mutedForeground }]}>
                Maximum response length
              </Text>
            </View>
            <TextInput
              style={[styles.numInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.muted }]}
              value={maxTokens}
              onChangeText={setMaxTokens}
              keyboardType="number-pad"
              onEndEditing={handleSaveConfig}
            />
          </View>
        </Section>

        {/* System prompt */}
        <Section title="System Prompt">
          <View style={styles.promptContainer}>
            <TextInput
              style={[
                styles.promptInput,
                {
                  color: colors.foreground,
                  borderColor: editingPrompt ? colors.primary : colors.border,
                  backgroundColor: colors.muted,
                },
              ]}
              value={systemPrompt}
              onChangeText={setSystemPrompt}
              multiline
              onFocus={() => setEditingPrompt(true)}
              placeholder="Enter a system prompt..."
              placeholderTextColor={colors.mutedForeground}
            />
            {editingPrompt && (
              <TouchableOpacity
                style={[styles.savePromptBtn, { backgroundColor: colors.primary }]}
                onPress={handleSaveConfig}
              >
                <Feather name="check" size={16} color="#fff" />
                <Text style={styles.savePromptText}>Save</Text>
              </TouchableOpacity>
            )}
          </View>
        </Section>

        {/* Privacy */}
        <Section title="Privacy">
          <SettingRow
            label="Private Mode"
            description="Disable thought chain visibility"
            rightElement={
              <Switch
                value={privateMode}
                onValueChange={setPrivateMode}
                trackColor={{ false: colors.muted, true: colors.primary + "80" }}
                thumbColor={privateMode ? colors.primary : colors.mutedForeground}
              />
            }
          />
          <View style={[styles.privacyBadge, { backgroundColor: colors.success + "10", borderColor: colors.success + "25" }]}>
            <Feather name="shield" size={14} color={colors.success} />
            <Text style={[styles.privacyText, { color: colors.mutedForeground }]}>
              All LLM inference runs entirely on-device. Only MCP tool parameters are sent externally.
            </Text>
          </View>
        </Section>

        {/* Data */}
        <Section title="Data">
          <SettingRow
            label="Clear Conversation History"
            description="Delete all stored messages"
            onPress={handleClearHistory}
          />
        </Section>

        {/* About */}
        <Section title="About">
          <SettingRow label="Model" value="Gemma 4 E4B (Simulated AICore)" />
          <SettingRow label="MCP Protocol" value="v1.0 · SSE & JSON-RPC" />
          <SettingRow label="Runtime" value="Android AICore / On-Device" />
          <SettingRow label="Version" value="1.0.0" />
        </Section>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 4,
  },
  modelCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 20,
    gap: 12,
  },
  modelIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  modelInfo: {
    flex: 1,
  },
  modelName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 2,
  },
  modelDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  modelStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  modelDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  modelStatusText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginBottom: 8,
    marginLeft: 4,
  },
  sectionCard: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden",
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  settingInfo: {
    flex: 1,
  },
  settingLabel: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    marginBottom: 2,
  },
  settingDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 16,
  },
  settingRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  settingValue: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  numInput: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minWidth: 60,
    textAlign: "center",
  },
  promptContainer: {
    padding: 12,
    gap: 10,
  },
  promptInput: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    minHeight: 100,
    textAlignVertical: "top",
  },
  savePromptBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 10,
    paddingVertical: 10,
  },
  savePromptText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  privacyBadge: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    margin: 12,
    marginTop: 0,
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
  },
  privacyText: {
    flex: 1,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
});
