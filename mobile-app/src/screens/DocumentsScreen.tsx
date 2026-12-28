import React, { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as Speech from "expo-speech";
import { ApiClientError, BlindAssistApiClient } from "../api/client";
import { AccessibleButton, GeoIcon, GlassCard } from "../components/AccessibleUI";
import { STRINGS } from "../i18n/strings";
import { useAppTheme } from "../theme/accessibility";
import { AppLanguage, DocumentRecord } from "../types/api";

interface DocumentsScreenProps {
  client: BlindAssistApiClient;
  language: AppLanguage;
}

export function DocumentsScreen({ client, language }: DocumentsScreenProps) {
  const { colors, styles: sharedStyles } = useAppTheme();
  const t = STRINGS[language];
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [subject, setSubject] = useState("");
  const [standard, setStandard] = useState("");
  const [chapter, setChapter] = useState("");
  const [query, setQuery] = useState("");
  const [ragAnswer, setRagAnswer] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await client.listDocuments();
      setDocs(res.documents);
    } catch {
      // Keep previous list on transient error
    }
  }, [client]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleUpload = async () => {
    setNotice(null);
    const picked = await DocumentPicker.getDocumentAsync({
      type: ["text/plain", "text/markdown", "*/*"],
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets?.length) {
      return;
    }
    const asset = picked.assets[0];
    setBusy(true);
    try {
      const res = await client.uploadDocument(
        {
          uri: asset.uri,
          name: asset.name,
          mimeType: asset.mimeType,
          file: (asset as any).file,
        },
        { subject, standard, chapter },
      );
      setNotice(`Uploaded ${res.document.filename} → ${res.document.status}`);
      await refresh();
    } catch (err) {
      setNotice(err instanceof ApiClientError ? `Upload failed: ${err.code}` : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (docId: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await client.deleteDocument(docId);
      setNotice("Document removed.");
      await refresh();
    } catch (err) {
      setNotice(err instanceof ApiClientError ? `Delete failed: ${err.code}` : "Delete failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleAsk = async () => {
    if (!query.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await client.ragAsk(query.trim(), 3);
      setRagAnswer(res.answer);
    } catch (err) {
      setNotice(err instanceof ApiClientError ? `RAG query failed: ${err.code}` : "Query failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={sharedStyles.screen} contentContainerStyle={sharedStyles.scrollContent}>
      <GlassCard>
        <View style={styles.cardHeader}>
          <View style={[styles.iconBadge, { backgroundColor: colors.accentBg }]}>
            <GeoIcon name="book" color={colors.accent} size={17} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={sharedStyles.heading}>{t.uploadBook}</Text>
            <Text style={sharedStyles.mutedText}>{t.supportedFormatsNote}</Text>
          </View>
        </View>
        <View style={sharedStyles.row}>
          <TextInput
            style={[sharedStyles.input, { flex: 1 }]}
            value={standard}
            onChangeText={setStandard}
            placeholder="Standard (e.g. 8)"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Standard or grade"
          />
          <TextInput
            style={[sharedStyles.input, { flex: 1 }]}
            value={subject}
            onChangeText={setSubject}
            placeholder="Subject (e.g. science)"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Subject"
          />
        </View>
        <TextInput
          style={sharedStyles.input}
          value={chapter}
          onChangeText={setChapter}
          placeholder={t.chapterPlaceholder}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={t.chapterPlaceholder}
        />
        <AccessibleButton title={t.uploadBook} variant="primary" disabled={busy} onPress={handleUpload} />
      </GlassCard>

      <GlassCard variant="banner">
        <View style={styles.cardHeader}>
          <View style={[styles.iconBadge, { backgroundColor: colors.surfaceStrong }]}>
            <GeoIcon name="sparkle" color={colors.accent} size={17} />
          </View>
          <Text style={[sharedStyles.subheading, { flex: 1 }]}>{t.askBooksTitle}</Text>
        </View>
        <TextInput
          style={sharedStyles.input}
          value={query}
          onChangeText={setQuery}
          placeholder="Ask about an uploaded textbook..."
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={t.askBooksTitle}
        />
        <AccessibleButton
          title="Search Textbooks"
          variant="success"
          disabled={busy || !query.trim()}
          onPress={handleAsk}
        />
        {ragAnswer ? (
          <View style={{ gap: 10 }}>
            <View style={[styles.answerBox, { backgroundColor: colors.inputBg, borderColor: colors.borderMuted }]}>
              <Text accessible accessibilityLiveRegion="polite" style={sharedStyles.bodyText}>
                {ragAnswer}
              </Text>
            </View>
            <AccessibleButton title={t.speakResult} onPress={() => Speech.speak(ragAnswer)} />
          </View>
        ) : null}
      </GlassCard>

      {notice ? (
        <GlassCard variant="banner" highlightColor={colors.accentBorder}>
          <View accessible accessibilityLiveRegion="polite">
            <Text style={[sharedStyles.bodyText, { fontWeight: "600" }]}>{notice}</Text>
          </View>
        </GlassCard>
      ) : null}

      <View style={styles.sectionHeader}>
        <Text style={sharedStyles.heading}>Library ({docs.length})</Text>
      </View>

      <GlassCard style={{ paddingVertical: 8 }}>
        {docs.length === 0 ? (
          <Text style={[sharedStyles.mutedText, { paddingVertical: 8 }]}>
            No uploaded documents yet.
          </Text>
        ) : (
          docs.map((doc, idx) => (
            <View
              key={doc.doc_id}
              style={[
                styles.docRow,
                idx > 0 ? { borderTopWidth: 1, borderTopColor: colors.borderMuted } : null,
              ]}
            >
              <View style={[styles.docIconCircle, { backgroundColor: colors.surfaceAlt }]}>
                <GeoIcon name="book" color={colors.accent} size={15} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={styles.docTitleRow}>
                  <Text style={[sharedStyles.label, { flex: 1 }]} numberOfLines={1}>
                    {doc.filename}
                  </Text>
                  <View
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor:
                          doc.status === "INDEXED" ? colors.successBg : colors.dangerBg,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: doc.status === "INDEXED" ? colors.success : colors.danger,
                        fontSize: 10.5,
                        fontWeight: "800",
                      }}
                    >
                      {doc.status}
                    </Text>
                  </View>
                </View>
                <Text style={sharedStyles.mutedText}>
                  {(doc.size_bytes / 1024).toFixed(1)} KB • {JSON.stringify(doc.tags)}
                </Text>
              </View>
              <Pressable
                disabled={busy}
                onPress={() => handleDelete(doc.doc_id)}
                accessible
                accessibilityRole="button"
                accessibilityLabel={`Delete ${doc.filename}`}
                style={[styles.deletePill, { backgroundColor: colors.dangerBg }]}
              >
                <Text style={{ color: colors.danger, fontSize: 12, fontWeight: "700" }}>Remove</Text>
              </Pressable>
            </View>
          ))
        )}
      </GlassCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  answerBox: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
  },
  sectionHeader: {
    paddingHorizontal: 2,
    marginTop: 2,
  },
  docRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  docIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  docTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statusPill: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  deletePill: {
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
});
