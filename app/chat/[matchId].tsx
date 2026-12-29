import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";
import { decode } from "base64-arraybuffer";
import { useAuth } from "../../lib/auth";
import { supabase } from "../../lib/supabase";

type Message = {
  id: string;
  match_id: string;
  sender_id: string;
  body: string;
  photo_path: string | null;
  view_once: boolean;
  viewed_at: string | null;
  created_at: string;
  read_at: string | null;
};

async function saveNormalPhotoToGallery(path: string) {
  try {
    const sb = supabase;
    if (!sb) return;

    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
      Alert.alert("Not supported", "Sharing is not available on this device.");
      return;
    }

    const { data, error } = await sb.storage
      .from("chat-photos")
      .createSignedUrl(path, 300);
    if (error || !data?.signedUrl) {
      Alert.alert("Save failed", error?.message ?? "Could not get photo URL");
      return;
    }

    const filename = `azdawaj_${Date.now()}.jpg`;
    const localUri = `${FileSystem.cacheDirectory}${filename}`;
    const dl = await FileSystem.downloadAsync(data.signedUrl, localUri);
    await Sharing.shareAsync(dl.uri, {
      mimeType: "image/jpeg",
      dialogTitle: "Save or share photo",
    });
  } catch (e: any) {
    Alert.alert("Save failed", e?.message ?? "Could not save photo");
  }
}
function ChatPhoto({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const sb = supabase;
    if (!sb) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await sb.storage
        .from("chat-photos")
        .createSignedUrl(path, 3600);
      if (cancelled) return;
      if (error || !data?.signedUrl) {
        setFailed(true);
        return;
      }
      setUrl(data.signedUrl);
    })();
    return () => {
      cancelled = true;
    };
  }, [path]);

  if (failed) {
    return <Text style={s.photoUnavailable}>Photo unavailable</Text>;
  }
  if (!url) {
    return <ActivityIndicator color="#145B3B" style={{ width: 180, height: 180 }} />;
  }

  return (
    <View>
      <Image source={{ uri: url }} style={s.chatImage} />
      <TouchableOpacity
        style={s.saveBtn}
        disabled={saving}
        onPress={async () => {
          setSaving(true);
          await saveNormalPhotoToGallery(path);
          setSaving(false);
        }}
      >
        {saving ? (
          <ActivityIndicator color="#145B3B" size="small" />
        ) : (
          <Text style={s.saveBtnText}>⬇  Save to gallery</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

export default function ChatScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ matchId?: string; otherName?: string; otherUserId?: string }>();
  const matchId = String(params.matchId ?? "");
  const otherName = String(params.otherName ?? "Chat");
  const otherUserId = String(params.otherUserId ?? "");

  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const [viewOnceUrl, setViewOnceUrl] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);
  const typingChannelRef = useRef<any>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const markRead = useCallback(async () => {
    const sb = supabase;
    if (!sb || !matchId) return;
    await sb.rpc("mark_messages_read", { p_match_id: matchId });
  }, [matchId]);

  const loadMessages = useCallback(async () => {
    const sb = supabase;
    if (!sb || !matchId) {
      setLoading(false);
      return;
    }
    setError(null);
    const { data, error } = await sb
      .from("messages")
      .select("id, match_id, sender_id, body, photo_path, view_once, viewed_at, created_at, read_at")
      .eq("match_id", matchId)
      .order("created_at", { ascending: true });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }
    const rows = (data ?? []) as Message[];
    setMessages(rows);
    setLoading(false);

    if (user && rows.some((m) => m.sender_id !== user.id && !m.read_at)) {
      void markRead();
    }
  }, [matchId, user, markRead]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    const sb = supabase;
    if (!sb || !matchId) return;

    const channel = sb
      .channel(`chat:${matchId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `match_id=eq.${matchId}`,
        },
        (payload) => {
          const incoming = payload.new as Message;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
          );
          if (user && incoming.sender_id !== user.id) {
            void markRead();
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `match_id=eq.${matchId}`,
        },
        (payload) => {
          const updated = payload.new as Message;
          setMessages((prev) =>
            prev.map((m) => (m.id === updated.id ? updated : m))
          );
        }
      )
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [matchId, user, markRead]);

  useEffect(() => {
    const sb = supabase;
    if (!sb || !matchId || !user) return;

    const channel = sb
      .channel(`typing:${matchId}`, { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (!payload || payload.userId === user.id) return;
        setOtherTyping(Boolean(payload.typing));
        if (payload.typing) {
          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = setTimeout(() => setOtherTyping(false), 3500);
        }
      })
      .subscribe();

    typingChannelRef.current = channel;

    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      void sb.removeChannel(channel);
      typingChannelRef.current = null;
    };
  }, [matchId, user]);

  function broadcastTyping(isTyping: boolean) {
    const channel = typingChannelRef.current;
    if (!channel || !user) return;
    void channel.send({
      type: "broadcast",
      event: "typing",
      payload: { userId: user.id, typing: isTyping },
    });
  }

  function onChangeText(v: string) {
    setText(v);
    broadcastTyping(v.trim().length > 0);
  }

  async function send() {
    const sb = supabase;
    if (!sb || !user || !matchId) return;
    const body = text.trim();
    if (!body) return;

    setSending(true);
    broadcastTyping(false);
    const { error } = await sb.from("messages").insert({
      match_id: matchId,
      sender_id: user.id,
      body,
    });
    setSending(false);

    if (error) {
      setError(error.message);
      return;
    }
    setText("");
  }

  function startPickPhoto() {
    Alert.alert(
      "Send a photo",
      "Choose how this photo should be sent:",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Normal photo", onPress: () => void pickAndSendPhoto(false) },
        { text: "View once 👁️", onPress: () => void pickAndSendPhoto(true) },
      ]
    );
  }

  async function pickAndSendPhoto(viewOnce: boolean) {
    const sb = supabase;
    if (!sb || !user || !matchId) return;

    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", "Allow photo access to share images.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      base64: true,
    });
    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    if (!asset.base64) {
      Alert.alert("Error", "Could not read image data.");
      return;
    }

    setUploading(true);
    broadcastTyping(false);

    try {
      const ext = (asset.fileName?.split(".").pop() || "jpg").toLowerCase();
      const contentType = asset.mimeType || "image/jpeg";
      const path = `${matchId}/${user.id}/${Date.now()}.${ext}`;
      const arrayBuffer = decode(asset.base64);

      const { error: upErr } = await sb.storage
        .from("chat-photos")
        .upload(path, arrayBuffer, {
          contentType,
          upsert: false,
        });

      if (upErr) {
        Alert.alert("Upload failed", upErr.message);
        return;
      }

      const { error: insErr } = await sb.from("messages").insert({
        match_id: matchId,
        sender_id: user.id,
        body: "",
        photo_path: path,
        view_once: viewOnce,
      });

      if (insErr) {
        Alert.alert("Message failed", insErr.message);
      }
    } catch (e: any) {
      Alert.alert("Photo error", e?.message ?? "Could not send photo");
    } finally {
      setUploading(false);
    }
  }

  async function openViewOnce(item: Message) {
    const sb = supabase;
    if (!sb || !item.photo_path) return;
    setActionBusy(true);

    const { data, error } = await sb.storage
      .from("chat-photos")
      .createSignedUrl(item.photo_path, 60);

    if (error || !data?.signedUrl) {
      setActionBusy(false);
      Alert.alert("Cannot open", error?.message ?? "Photo already opened or unavailable.");
      return;
    }

    const { error: rpcErr } = await sb.rpc("mark_view_once_viewed", {
      p_message_id: item.id,
    });

    setActionBusy(false);
    if (rpcErr) {
      Alert.alert("Cannot open", rpcErr.message);
      return;
    }

    setMessages((prev) =>
      prev.map((m) =>
        m.id === item.id ? { ...m, viewed_at: new Date().toISOString() } : m
      )
    );
    setViewOnceUrl(data.signedUrl);
  }

  function renderStatus(item: Message, mine: boolean) {
    if (!mine) return null;
    if (item.view_once) {
      if (item.viewed_at) return <Text style={s.status}>Opened</Text>;
      return <Text style={s.status}>{item.read_at ? "Seen" : "Sent"}</Text>;
    }
    return <Text style={s.status}>{item.read_at ? "Seen" : "Sent"}</Text>;
  }

function openMenu() {
  Alert.alert(
    "Options",
    "Choose an action",
    [
      { text: "Cancel", style: "cancel" },
      { text: "Report user", onPress: () => setReportOpen(true) },
      { text: "Block user", style: "destructive", onPress: () => confirmBlock() },
    ]
  );
}

function confirmBlock() {
  Alert.alert(
    "Block user?",
    "You will no longer see each other, and you cannot chat or match again.",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Block",
        style: "destructive",
        onPress: async () => {
          const sb = supabase;
          if (!sb || !otherUserId) return;
          const { error } = await sb.rpc("block_user", { p_target_user: otherUserId });
          if (error) {
            Alert.alert("Block failed", error.message);
            return;
          }
          router.replace("/matches");
        },
      },
    ]
  );
}

async function submitReport() {
  const sb = supabase;
  if (!sb || !otherUserId) return;
  const reason = reportReason.trim();
  const details = reportDetails.trim();
  if (reason.length < 3 || reason.length > 80) {
    Alert.alert("Invalid reason", "Reason must be between 3 and 80 characters.");
    return;
  }
  if (details.length > 2000) {
    Alert.alert("Details too long", "Details must be 2000 characters or fewer.");
    return;
  }
  setReportBusy(true);
  const { error } = await sb.rpc("report_user", {
    p_target_user: otherUserId,
    p_reason: reason,
    p_details: details,
  });
  setReportBusy(false);
  if (error) {
    Alert.alert("Report failed", error.message);
    return;
  }
  setReportOpen(false);
  setReportDetails("");
  setReportReason("");
  Alert.alert("Report submitted", "Thank you. Our moderators will review this user.");
}
  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={s.back}>←</Text>
        </TouchableOpacity>
        <View style={s.headerCenter}>
          <Text style={s.title} numberOfLines={1}>{otherName}</Text>
          {otherTyping && <Text style={s.typing}>typing…</Text>}
        </View>
        <TouchableOpacity onPress={openMenu} style={s.menuBtn}>
          <Text style={s.menuDots}>⋮</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={s.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {loading ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color="#145B3B" />
          </View>
        ) : !!error ? (
          <View style={s.center}>
            <Text style={s.error}>Could not load messages.</Text>
            <Text style={s.note}>{error}</Text>
            <TouchableOpacity style={s.btn} onPress={() => void loadMessages()}>
              <Text style={s.btnText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={s.list}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            ListEmptyComponent={
              <View style={s.center}>
                <Text style={s.empty}>Say salam to start the conversation 👋</Text>
              </View>
            }
            renderItem={({ item }) => {
              const mine = item.sender_id === user?.id;
              const isViewOnce = item.view_once;

              return (
                <View style={[s.row, mine ? s.rowMine : s.rowTheirs]}>
                  <View style={[s.bubble, mine ? s.mine : s.theirs]}>
                    {isViewOnce ? (
                      mine ? (
                        <Text style={[s.msgText, s.mineText]}>📷 View once photo</Text>
                      ) : item.viewed_at ? (
                        <Text style={[s.msgText, s.theirsText]}>👁️ View once • Opened</Text>
                      ) : (
                        <TouchableOpacity
                          onPress={() => void openViewOnce(item)}
                          disabled={actionBusy}
                        >
                          <Text style={[s.msgText, s.theirsText]}>
                            👁️ Tap to view once photo
                          </Text>
                        </TouchableOpacity>
                      )
                    ) : (
                      <>
                        {!!item.photo_path && (
                          <View style={{ marginBottom: item.body ? 8 : 0 }}>
                            <ChatPhoto path={item.photo_path} />
                          </View>
                        )}
                        {!!item.body && (
                          <Text style={[s.msgText, mine ? s.mineText : s.theirsText]}>
                            {item.body}
                          </Text>
                        )}
                      </>
                    )}
                  </View>
                  {renderStatus(item, mine)}
                </View>
              );
            }}
          />
        )}

        <View style={s.inputRow}>
          <TouchableOpacity
            style={s.photoBtn}
            onPress={startPickPhoto}
            disabled={uploading}
          >
            {uploading ? (
              <ActivityIndicator color="#145B3B" />
            ) : (
              <Text style={s.photoIcon}>📷</Text>
            )}
          </TouchableOpacity>
          <TextInput
            style={s.input}
            placeholder="Write a message…"
            placeholderTextColor="#82958A"
            value={text}
            onChangeText={onChangeText}
            multiline
          />
          <TouchableOpacity
            style={s.sendBtn}
            onPress={send}
            disabled={sending || !text.trim()}
          >
            {sending ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={s.sendText}>Send</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={!!viewOnceUrl}
        transparent
        animationType="fade"
        onRequestClose={() => setViewOnceUrl(null)}
      >
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>View once photo</Text>
            {viewOnceUrl && (
              <Image
                source={{ uri: viewOnceUrl }}
                style={s.modalImage}
                resizeMode="contain"
              />
            )}
            <TouchableOpacity
              style={s.modalClose}
              onPress={() => setViewOnceUrl(null)}
            >
              <Text style={s.modalCloseText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={reportOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setReportOpen(false)}
      >
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>Report this user</Text>
            <Text style={s.reportLabel}>Reason</Text>
            <TextInput
              style={s.reportInput}
              value={reportReason}
              onChangeText={setReportReason}
              placeholder="Harassment, Fake profile, Spam"
              placeholderTextColor="#82958A"
            />
            <Text style={s.reportLabel}>Details (optional)</Text>
            <TextInput
              style={[s.reportInput, s.reportMultiline]}
              value={reportDetails}
              onChangeText={setReportDetails}
              placeholder="Describe what happened..."
              placeholderTextColor="#82958A"
              multiline
            />
            <View style={s.reportActions}>
              <TouchableOpacity
                style={s.reportCancel}
                onPress={() => setReportOpen(false)}
                disabled={reportBusy}
              >
                <Text style={s.reportCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={s.reportSubmit}
                onPress={submitReport}
                disabled={reportBusy}
              >
                {reportBusy ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={s.reportSubmitText}>Submit</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F3F7F3" },
  flex: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E5EDE6",
  },
  back: { fontSize: 26, color: "#145B3B", fontWeight: "700", width: 28 },
  headerCenter: { flex: 1, alignItems: "center" },
  title: { fontSize: 18, fontWeight: "800", color: "#174B35" },
  typing: { fontSize: 11, color: "#A17D3D", fontStyle: "italic", marginTop: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 10 },
  empty: { color: "#7B8F82", fontSize: 14, textAlign: "center" },
  error: { color: "#B3261E", fontSize: 15, fontWeight: "700" },
  note: { color: "#7B8F82", fontSize: 12, textAlign: "center" },
  btn: { backgroundColor: "#145B3B", paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
  btnText: { color: "#FFFFFF", fontWeight: "700" },
  list: { padding: 16, flexGrow: 1 },
  row: { maxWidth: "82%", marginBottom: 10 },
  rowMine: { alignSelf: "flex-end", alignItems: "flex-end", paddingRight: 4 },
  rowTheirs: { alignSelf: "flex-start", alignItems: "flex-start" },
  bubble: { padding: 12, borderRadius: 16 },
  mine: { backgroundColor: "#145B3B", borderBottomRightRadius: 4 },
  theirs: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E5EDE6", borderBottomLeftRadius: 4 },
  msgText: { fontSize: 15, lineHeight: 21 },
  mineText: { color: "#FFFFFF" },
  theirsText: { color: "#174B35" },
  status: { color: "#8A9A8F", fontSize: 10, marginTop: 3, paddingRight: 2 },
  chatImage: { width: 200, height: 200, borderRadius: 12 },
  photoUnavailable: { color: "#8A9A8F", fontSize: 12 },
  saveBtn: {
    marginTop: 8,
    backgroundColor: "#EEF5EF",
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignSelf: "center",
  },
  saveBtnText: { color: "#145B3B", fontSize: 12, fontWeight: "700" },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 10,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#E5EDE6",
    gap: 8,
  },
  photoBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#EEF5EF",
    alignItems: "center",
    justifyContent: "center",
  },
  photoIcon: { fontSize: 20 },
  input: {
    flex: 1,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: "#DCE8DE",
    backgroundColor: "#F8FAF8",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: "#174B35",
  },
  sendBtn: {
    backgroundColor: "#145B3B",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    justifyContent: "center",
  },
  sendText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    alignItems: "center",
  },
  modalTitle: { color: "#174B35", fontSize: 16, fontWeight: "800", marginBottom: 10 },
  modalImage: { width: "100%", height: 380, borderRadius: 12 },
  modalClose: {
    marginTop: 14,
    backgroundColor: "#145B3B",
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 12,
  },
  modalCloseText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },
menuBtn: { width: 28, alignItems: "center" },
menuDots: { fontSize: 26, color: "#145B3B", fontWeight: "700", lineHeight: 26 },
reportLabel: { alignSelf: "flex-start", color: "#315C43", fontSize: 12, fontWeight: "800", marginTop: 10, marginBottom: 6 },
reportInput: {
  width: "100%",
  borderWidth: 1,
  borderColor: "#DCE8DE",
  backgroundColor: "#F8FAF8",
  borderRadius: 12,
  paddingHorizontal: 12,
  paddingVertical: 10,
  fontSize: 14,
  color: "#174B35",
},
reportMultiline: { minHeight: 90, textAlignVertical: "top" },
reportActions: { flexDirection: "row", gap: 10, marginTop: 16, width: "100%" },
reportCancel: {
  flex: 1,
  paddingVertical: 12,
  borderRadius: 12,
  borderWidth: 1,
  borderColor: "#B8CEBB",
  alignItems: "center",
},
reportCancelText: { color: "#286344", fontWeight: "700" },
reportSubmit: {
  flex: 1,
  paddingVertical: 12,
  borderRadius: 12,
  backgroundColor: "#145B3B",
  alignItems: "center",
},
reportSubmitText: { color: "#FFFFFF", fontWeight: "800" },
});
