import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

type MatchRow = {
  match_id: string;
  other_user_id: string;
  other_display_name: string;
  other_city: string;
  other_bio: string;
  other_photo_path: string | null;
  matched_at: string;
};

export default function MatchesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [matches, setMatches] = useState<MatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMatches = useCallback(async () => {
    const sb = supabase;
    if (!sb) {
      setLoading(false);
      return;
    }
    setError(null);
    const { data, error } = await sb.rpc("get_my_matches");
    if (error) {
      setError(error.message);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    setMatches((data ?? []) as MatchRow[]);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    void loadMatches();
  }, [user, loadMatches]);

  function onRefresh() {
    setRefreshing(true);
    void loadMatches();
  }

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView
        contentContainerStyle={s.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={s.topBar}>
          <TouchableOpacity onPress={() => router.replace("/")}>
            <Text style={s.back}>← Home</Text>
          </TouchableOpacity>
        </View>

        <Text style={s.brand}>AZDAWAJ.COM</Text>
        <Text style={s.title}>Your Matches</Text>

        {loading && (
          <View style={s.center}>
            <ActivityIndicator size="large" color="#145B3B" />
            <Text style={s.note}>Loading matches…</Text>
          </View>
        )}

        {!loading && !!error && (
          <View style={s.center}>
            <Text style={s.error}>Could not load matches.</Text>
            <Text style={s.note}>{error}</Text>
            <TouchableOpacity style={s.btn} onPress={() => void loadMatches()}>
              <Text style={s.btnText}>Try again</Text>
            </TouchableOpacity>
          </View>
        )}

        {!loading && !error && matches.length === 0 && (
          <View style={s.center}>
            <Text style={s.empty}>No matches yet</Text>
            <Text style={s.note}>Like profiles in Discover. If they like you back, you will match here.</Text>
          </View>
        )}

        {!loading && !error && matches.map((m) => (
          <TouchableOpacity
            key={m.match_id}
            style={s.card}
            onPress={() =>
              router.push({
                pathname: "/chat/[matchId]",
                params: { matchId: m.match_id, otherName: m.other_display_name, otherUserId: m.other_user_id },
              })
            }
          >
            <View style={s.avatar}>
              <Text style={s.avatarText}>{m.other_display_name?.[0] ?? "?"}</Text>
            </View>
            <View style={s.info}>
              <Text style={s.name}>{m.other_display_name}</Text>
              <Text style={s.city}>⌖  {m.other_city}</Text>
              {!!m.other_bio && (
                <Text style={s.bio} numberOfLines={2}>{m.other_bio}</Text>
              )}
            </View>
            <Text style={s.arrow}>›</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F3F7F3" },
  container: { flexGrow: 1, padding: 22 },
  topBar: { marginBottom: 10 },
  back: { color: "#145B3B", fontSize: 15, fontWeight: "700" },
  brand: { color: "#286344", fontSize: 13, fontWeight: "900", letterSpacing: 2, textAlign: "center" },
  title: { color: "#174B35", fontSize: 26, fontWeight: "900", textAlign: "center", marginTop: 6, marginBottom: 20 },
  center: { alignItems: "center", paddingVertical: 30, gap: 8 },
  note: { color: "#7B8F82", fontSize: 12, textAlign: "center", paddingHorizontal: 20 },
  error: { color: "#B3261E", fontSize: 15, fontWeight: "700" },
  empty: { color: "#174B35", fontSize: 18, fontWeight: "800" },
  btn: { backgroundColor: "#145B3B", paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, marginTop: 10 },
  btnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5EDE6",
    elevation: 2,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "#E5EFE6",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  avatarText: { color: "#145B3B", fontSize: 22, fontWeight: "900" },
  info: { flex: 1 },
  name: { color: "#174B35", fontSize: 17, fontWeight: "800" },
  city: { color: "#A17D3D", fontSize: 12, fontWeight: "700", marginTop: 2 },
  bio: { color: "#687C70", fontSize: 12, marginTop: 4 },
  arrow: { color: "#145B3B", fontSize: 28, fontWeight: "700", marginLeft: 8 },
});
