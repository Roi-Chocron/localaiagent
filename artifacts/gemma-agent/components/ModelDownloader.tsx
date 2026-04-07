/**
 * ModelDownloader — downloads the Gemma 4 E2B LiteRT model file from
 * HuggingFace into the device's document directory using expo-file-system.
 *
 * Flow:
 *   1. On mount: check if gemma.task already exists in documentDirectory.
 *   2. If found: call onComplete(path) immediately without any network request.
 *   3. If missing: show download UI and stream the file with progress tracking.
 *   4. On success: call onComplete(localPath).
 *   5. On error: show retry button.
 */
import * as FileSystem from "expo-file-system";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";

const MODEL_URL =
  "https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/main/gemma-4-E2B-it-web.task?download=true";

export const MODEL_LOCAL_PATH = FileSystem.documentDirectory + "gemma.task";

interface ModelDownloaderProps {
  onComplete: (localPath: string) => void;
}

type Phase = "checking" | "exists" | "downloading" | "done" | "error";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function ModelDownloader({ onComplete }: ModelDownloaderProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<Phase>("checking");
  const [progress, setProgress] = useState(0);
  const [downloaded, setDownloaded] = useState(0);
  const [total, setTotal] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const downloadRef = useRef<FileSystem.DownloadResumable | null>(null);
  const barAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 1400, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0, duration: 1400, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  // Animate progress bar width
  useEffect(() => {
    Animated.spring(barAnim, {
      toValue: progress,
      tension: 60,
      friction: 14,
      useNativeDriver: false,
    }).start();
  }, [progress]);

  const startDownload = useCallback(async () => {
    setPhase("downloading");
    setErrorMsg("");
    setProgress(0);
    setDownloaded(0);
    setTotal(0);

    try {
      const resumable = FileSystem.createDownloadResumable(
        MODEL_URL,
        MODEL_LOCAL_PATH,
        {},
        (progressEvent) => {
          const { totalBytesWritten, totalBytesExpectedToWrite } = progressEvent;
          setDownloaded(totalBytesWritten);
          setTotal(totalBytesExpectedToWrite);
          if (totalBytesExpectedToWrite > 0) {
            setProgress(totalBytesWritten / totalBytesExpectedToWrite);
          }
        }
      );
      downloadRef.current = resumable;

      const result = await resumable.downloadAsync();
      if (result?.status === 200 || result?.uri) {
        setPhase("done");
        setProgress(1);
        setTimeout(() => onComplete(MODEL_LOCAL_PATH), 800);
      } else {
        throw new Error(`Download failed with status ${result?.status ?? "unknown"}`);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setErrorMsg(msg);
      setPhase("error");
      // Clean up partial file
      try { await FileSystem.deleteAsync(MODEL_LOCAL_PATH, { idempotent: true }); } catch { /* ignore */ }
    }
  }, [onComplete]);

  // On mount: check if model exists
  useEffect(() => {
    (async () => {
      try {
        const info = await FileSystem.getInfoAsync(MODEL_LOCAL_PATH);
        if (info.exists && (info as FileSystem.FileInfo & { size?: number }).size && (info as FileSystem.FileInfo & { size?: number }).size! > 1024 * 1024) {
          setPhase("exists");
          setProgress(1);
          setTimeout(() => onComplete(MODEL_LOCAL_PATH), 600);
        } else {
          setPhase("downloading");
          startDownload();
        }
      } catch {
        setPhase("downloading");
        startDownload();
      }
    })();
  }, []);

  const glowOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.75] });
  const { width } = Dimensions.get("window");
  const barWidth = barAnim.interpolate({ inputRange: [0, 1], outputRange: [0, width - 80] });
  const pct = Math.round(progress * 100);

  const statusLabel = () => {
    if (phase === "checking") return "Checking for model...";
    if (phase === "exists") return "Model found — loading...";
    if (phase === "done") return "Download complete!";
    if (phase === "error") return "Download failed";
    if (total > 0) return `${formatBytes(downloaded)} / ${formatBytes(total)}`;
    return "Starting download...";
  };

  return (
    <LinearGradient
      colors={[colors.background, "#1a0a2e", colors.background]}
      style={[styles.container, { paddingTop: topInset + 20, paddingBottom: bottomInset + 20 }]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        {/* Pulsing orb */}
        <View style={styles.orbContainer}>
          <Animated.View style={[styles.orbGlow, { backgroundColor: colors.primary, opacity: glowOpacity }]} />
          <View style={[styles.orb, { backgroundColor: colors.primary + "22", borderColor: colors.glassBorder }]}>
            <View style={[styles.orbInner, { backgroundColor: colors.primary }]} />
          </View>
        </View>

        <Text style={[styles.title, { color: colors.foreground }]}>Gemma 4 E2B</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Downloading LiteRT on-device model
        </Text>

        {/* Progress bar */}
        <View style={[styles.barTrack, { backgroundColor: colors.muted, width: width - 80 }]}>
          <Animated.View style={[styles.barFill, { backgroundColor: colors.primary, width: barWidth }]} />
        </View>

        <Text style={[styles.status, { color: colors.mutedForeground }]}>{statusLabel()}</Text>
        <Text style={[styles.pct, { color: colors.primary }]}>{pct}%</Text>

        {phase === "error" && (
          <View style={styles.errorArea}>
            <Text style={[styles.errorMsg, { color: colors.destructive }]} numberOfLines={3}>
              {errorMsg}
            </Text>
            <TouchableOpacity
              style={[styles.retryBtn, { backgroundColor: colors.primary }]}
              onPress={startDownload}
            >
              <Text style={styles.retryText}>Retry Download</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={[styles.badge, { backgroundColor: colors.glass, borderColor: colors.glassBorder }]}>
          <Text style={[styles.badgeText, { color: colors.accent }]}>
            {phase === "exists" || phase === "done"
              ? "Cached model · No re-download needed"
              : "All inference runs on-device · Zero data sharing"}
          </Text>
        </View>

        {phase === "downloading" && total > 0 && (
          <Text style={[styles.hint, { color: colors.mutedForeground }]}>
            ~{formatBytes(total)} total · Downloads once, cached permanently
          </Text>
        )}
      </Animated.View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center" },
  content: { alignItems: "center", paddingHorizontal: 32, width: "100%", maxWidth: 420 },
  orbContainer: { width: 100, height: 100, alignItems: "center", justifyContent: "center", marginBottom: 32 },
  orbGlow: { position: "absolute", width: 100, height: 100, borderRadius: 50 },
  orb: { width: 80, height: 80, borderRadius: 40, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  orbInner: { width: 36, height: 36, borderRadius: 18 },
  title: { fontSize: 26, fontFamily: "Rubik_700Bold", marginBottom: 8, textAlign: "center" },
  subtitle: { fontSize: 13, fontFamily: "Rubik_400Regular", marginBottom: 36, textAlign: "center", letterSpacing: 0.4 },
  barTrack: { height: 6, borderRadius: 3, overflow: "hidden", marginBottom: 16 },
  barFill: { height: "100%", borderRadius: 3 },
  status: { fontSize: 13, fontFamily: "Rubik_400Regular", marginBottom: 4, textAlign: "center" },
  pct: { fontSize: 22, fontFamily: "Rubik_700Bold", marginBottom: 36 },
  errorArea: { alignItems: "center", gap: 14, marginBottom: 20, width: "100%" },
  errorMsg: { fontSize: 12, fontFamily: "Rubik_400Regular", textAlign: "center", lineHeight: 18 },
  retryBtn: { borderRadius: 12, paddingHorizontal: 28, paddingVertical: 12 },
  retryText: { color: "#fff", fontFamily: "Rubik_600SemiBold", fontSize: 14 },
  badge: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, marginBottom: 12 },
  badgeText: { fontSize: 11, fontFamily: "Rubik_500Medium", textAlign: "center", letterSpacing: 0.3 },
  hint: { fontSize: 11, fontFamily: "Rubik_300Light", textAlign: "center", lineHeight: 16 },
});
