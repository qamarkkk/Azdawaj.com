import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

type DiscoverProfile = {
  id: string;
  display_name: string;
  city: string;
  bio: string;
  photo_path: string | null;
  age_years: number;
};

export default function HomeScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const userId = user?.id;

  const [screen, setScreen] = useState("welcome");
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [city, setCity] = useState("");
  const [about, setAbout] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const [discoverProfiles, setDiscoverProfiles] = useState<DiscoverProfile[]>([]);
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [discoverError, setDiscoverError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [likes, setLikes] = useState(0);

  const current = discoverProfiles[0];

  useEffect(() => {
    const sb = supabase;
    if (!userId || !sb) return;
    let cancelled = false;

    setName("");
    setAge("");
    setCity("");
    setAbout("");

    (async () => {
      setLoadingProfile(true);
      const { data, error } = await sb
        .from("profiles")
        .select("display_name, birth_date, city, bio")
        .eq("id", userId)
        .maybeSingle();

      if (cancelled) return;
      setLoadingProfile(false);

      if (error) {
        console.warn("load profile error:", error.message);
        return;
      }

      if (data) {
        setName(data.display_name ?? "");
        setCity(data.city ?? "");
        setAbout(data.bio ?? "");

        if (data.birth_date) {
          const parts = String(data.birth_date).split("-");
          const by = Number(parts[0]);
          const bm = Number(parts[1]);
          const bd = Number(parts[2]);
          if (by && bm && bd) {
            const now = new Date();
            let a = now.getFullYear() - by;
            const m = now.getMonth() + 1 - bm;
            if (m < 0 || (m === 0 && now.getDate() < bd)) a -= 1;
            setAge(a > 0 ? String(a) : "");
          }
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const loadDiscover = useCallback(async () => {
    const sb = supabase;
    if (!sb) return;
    setDiscoverLoading(true);
    setDiscoverError(null);
    const { data, error } = await sb.rpc("discover_profiles");
    setDiscoverLoading(false);
    if (error) {
      setDiscoverError(error.message);
      return;
    }
    setDiscoverProfiles((data ?? []) as DiscoverProfile[]);
  }, []);

  useEffect(() => {
    if (screen === "discover") {
      void loadDiscover();
    }
  }, [screen, loadDiscover]);

  async function continueProfile() {
    const sb = supabase;
    if (!user || !sb) {
      Alert.alert("Not signed in", "Please log in again.");
      return;
    }

    const n = Number(age);
    const cleanName = name.trim();
    const cleanCity = city.trim();
    const cleanAbout = about.trim();

    if (!cleanName || !cleanCity || !Number.isInteger(n)) {
      Alert.alert("Complete your details", "Enter your name, age and city.");
      return;
    }

    if (n < 18) {
      Alert.alert("Adults only", "AZDAWAJ.COM is for people aged 18 and above.");
      return;
    }

    if (cleanName.length < 2 || cleanName.length > 60) {
      Alert.alert("Invalid name", "Name must be between 2 and 60 characters.");
      return;
    }

    if (cleanCity.length < 2 || cleanCity.length > 80) {
      Alert.alert("Invalid city", "City must be between 2 and 80 characters.");
      return;
    }

    if (cleanAbout.length > 500) {
      Alert.alert("About is too long", "About must be 500 characters or fewer.");
      return;
    }

    const d = new Date();
    d.setFullYear(d.getFullYear() - n);
    d.setDate(d.getDate() - 1);
    const birth_date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    setSaving(true);
    const { error } = await sb.from("profiles").upsert(
      {
        id: user.id,
        display_name: cleanName,
        birth_date,
        city: cleanCity,
        bio: cleanAbout,
      },
      { onConflict: "id" }
    );
    setSaving(false);

    if (error) {
      Alert.alert("Could not save profile", error.message);
      return;
    }

    setScreen("discover");
  }

  async function handleLike() {
    const sb = supabase;
    if (!sb || !current) return;
    setActionBusy(true);
    const { data, error } = await sb.rpc("send_like", { p_target_user: current.id });
    setActionBusy(false);

    if (error) {
      Alert.alert("Could not send like", error.message);
      return;
    }

    const row = Array.isArray(data) ? data[0] : data;
    const targetName = current.display_name;
    setLikes((l) => l + 1);
    setDiscoverProfiles((prev) => prev.slice(1));

    if (row?.is_match) {
      Alert.alert("It's a match! ♥", `You and ${targetName} liked each other.`);
    }
  }

  function handlePass() {
    setDiscoverProfiles((prev) => prev.slice(1));
  }

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
        <View style={s.header}>
          <View style={s.logoIcon}>
            <Text style={s.logoHeart}>♥</Text>
          </View>
          <Text style={s.brand}>
            AZDAWAJ<Text style={s.brandDot}>.COM</Text>
          </Text>
          <Text style={s.tagline}>MEANINGFUL CONNECTIONS</Text>

          {user && (
            <View style={s.userRow}>
              <Text style={s.userText} numberOfLines={1}>
                {user.email}
              </Text>
              <TouchableOpacity onPress={() => { void signOut(); }}>
                <Text style={s.signOut}>Sign out</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {user && (
          <TouchableOpacity style={s.matchesBtn} onPress={() => router.push("/matches")}>
            <Text style={s.matchesBtnText}>♥  Your Matches</Text>
          </TouchableOpacity>
        )}

        {screen === "welcome" && (
          <View style={s.card}>
            <View style={s.hero}>
              <Text style={s.heroSymbol}>♥</Text>
              <Text style={s.heroSmall}>A JOURNEY TOWARDS TOGETHERNESS</Text>
            </View>

            <View style={s.badge}>
              <Text style={s.badgeText}>♥  MADE FOR PAKISTAN</Text>
            </View>

            <Text style={s.heading}>
              Find Your{"\n"}Meaningful Connection
            </Text>

            <Text style={s.body}>
              A respectful matchmaking experience designed to help you find
              someone special and build a beautiful future together.
            </Text>

            <View style={s.features}>
              <Text style={s.feature}>✓  Respect and dignity</Text>
              <Text style={s.feature}>✓  Genuine intentions</Text>
              <Text style={s.feature}>✓  Adults aged 18+ only</Text>
            </View>

            <TouchableOpacity
              style={s.primary}
              onPress={() => setScreen("profile")}
            >
              <Text style={s.primaryText}>Get Started  →</Text>
            </TouchableOpacity>

            <Text style={s.note}>Your journey begins with one step.</Text>
          </View>
        )}

        {screen === "profile" && (
          <View style={s.card}>
            <Text style={s.eyebrow}>YOUR JOURNEY STARTS HERE</Text>
            <Text style={s.heading}>Create Your Profile</Text>
            <Text style={s.body}>
              Tell us a little about yourself.
            </Text>

            {loadingProfile && (
              <Text style={s.note}>Loading your saved profile…</Text>
            )}

            <Text style={s.label}>YOUR NAME</Text>
            <TextInput
              style={s.input}
              placeholder="Enter your full name"
              placeholderTextColor="#82958A"
              value={name}
              onChangeText={setName}
            />

            <Text style={s.label}>YOUR AGE</Text>
            <TextInput
              style={s.input}
              placeholder="Age (18+)"
              placeholderTextColor="#82958A"
              value={age}
              onChangeText={setAge}
              keyboardType="number-pad"
            />

            <Text style={s.label}>YOUR CITY</Text>
            <TextInput
              style={s.input}
              placeholder="City in Pakistan"
              placeholderTextColor="#82958A"
              value={city}
              onChangeText={setCity}
            />

            <Text style={s.label}>ABOUT YOURSELF</Text>
            <TextInput
              style={[s.input, s.multi]}
              placeholder="Write a little about yourself (optional)"
              placeholderTextColor="#82958A"
              value={about}
              onChangeText={setAbout}
              multiline
            />

            <TouchableOpacity
              style={s.primary}
              onPress={continueProfile}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={s.primaryText}>Continue  →</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setScreen("welcome")}>
              <Text style={s.link}>← Back to Welcome</Text>
            </TouchableOpacity>

            <Text style={s.note}>AZDAWAJ.COM is for adults aged 18+.</Text>
          </View>
        )}

        {screen === "discover" && (
          <View style={s.card}>
            <Text style={s.eyebrow}>DISCOVER</Text>
            <Text style={s.heading}>Meet Someone Special</Text>

            {discoverLoading && (
              <View style={s.centerBox}>
                <ActivityIndicator color="#145B3B" />
                <Text style={s.note}>Loading profiles…</Text>
              </View>
            )}

            {!discoverLoading && !!discoverError && (
              <View style={s.centerBox}>
                <Text style={s.errorText}>Could not load profiles.</Text>
                <Text style={s.note}>{discoverError}</Text>
                <TouchableOpacity
                  style={s.primary}
                  onPress={() => { void loadDiscover(); }}
                >
                  <Text style={s.primaryText}>Try again</Text>
                </TouchableOpacity>
              </View>
            )}

            {!discoverLoading && !discoverError && !current && (
              <View style={s.centerBox}>
                <Text style={s.emptyTitle}>No profiles to discover right now</Text>
                <Text style={s.note}>New members will appear here. Check back soon.</Text>
                <TouchableOpacity
                  style={s.primary}
                  onPress={() => { void loadDiscover(); }}
                >
                  <Text style={s.primaryText}>Refresh</Text>
                </TouchableOpacity>
              </View>
            )}

            {!discoverLoading && !discoverError && !!current && (
              <>
                <View style={s.avatar}>
                  <Text style={s.avatarText}>{current.display_name?.[0] ?? "?"}</Text>
                </View>

                <Text style={s.person}>
                  {current.display_name}, {current.age_years}
                </Text>
                <Text style={s.city}>⌖  {current.city}</Text>
                {!!current.bio && <Text style={s.body}>{current.bio}</Text>}

                <View style={s.actions}>
                  <TouchableOpacity
                    style={s.pass}
                    onPress={handlePass}
                    disabled={actionBusy}
                  >
                    <Text style={s.passText}>Pass</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={s.primary}
                    onPress={handleLike}
                    disabled={actionBusy}
                  >
                    {actionBusy ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={s.primaryText}>Like  ♥</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}

            <Text style={s.note}>Likes sent: {likes}</Text>
          </View>
        )}

        <View style={s.footer}>
          <Text style={s.footerBrand}>AZDAWAJ.COM</Text>
          <Text style={s.footerText}>
            Respect  •  Privacy  •  Genuine Connections
          </Text>
          <Text style={s.footerText}>Made with care for Pakistan 🇵🇰</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F3F7F3",
  },
  container: {
    flexGrow: 1,
    padding: 22,
    justifyContent: "center",
  },
  header: {
    alignItems: "center",
    marginBottom: 28,
  },
  logoIcon: {
    width: 55,
    height: 55,
    borderRadius: 18,
    backgroundColor: "#145B3B",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  logoHeart: {
    fontSize: 30,
    color: "#FFFFFF",
  },
  brand: {
    fontSize: 29,
    fontWeight: "900",
    color: "#124B34",
    letterSpacing: 1,
  },
  brandDot: {
    color: "#B18B43",
  },
  tagline: {
    color: "#718477",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 3,
    marginTop: 7,
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 8,
  },
  userText: {
    color: "#5F7668",
    fontSize: 11,
    maxWidth: 190,
  },
  signOut: {
    color: "#B18B43",
    fontSize: 11,
    fontWeight: "800",
  },
  matchesBtn: {
    marginTop: 14,
    backgroundColor: "#145B3B",
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 22,
    alignSelf: "center",
  },
  matchesBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 27,
    padding: 24,
    borderWidth: 1,
    borderColor: "#E5EDE6",
    shadowColor: "#123D29",
    shadowOpacity: 0.09,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  hero: {
    backgroundColor: "#145B3B",
    borderRadius: 21,
    minHeight: 155,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  heroSymbol: {
    color: "#E9D8A8",
    fontSize: 65,
    marginBottom: 4,
  },
  heroSmall: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 2,
  },
  badge: {
    backgroundColor: "#EEF5EF",
    borderRadius: 30,
    paddingVertical: 9,
    paddingHorizontal: 13,
    alignSelf: "center",
    marginBottom: 17,
  },
  badgeText: {
    color: "#286344",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  heading: {
    fontSize: 27,
    lineHeight: 35,
    color: "#174B35",
    fontWeight: "900",
    textAlign: "center",
    marginBottom: 14,
  },
  body: {
    color: "#687C70",
    fontSize: 14,
    lineHeight: 23,
    textAlign: "center",
    marginBottom: 19,
  },
  features: {
    backgroundColor: "#F5F8F5",
    borderRadius: 15,
    padding: 15,
    marginBottom: 17,
    gap: 10,
  },
  feature: {
    color: "#315C43",
    fontSize: 13,
    fontWeight: "600",
  },
  primary: {
    backgroundColor: "#145B3B",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
    marginTop: 8,
  },
  primaryText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  note: {
    textAlign: "center",
    color: "#8A9A8F",
    fontSize: 11,
    marginTop: 15,
  },
  eyebrow: {
    color: "#A17D3D",
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: 2,
    fontSize: 10,
    marginBottom: 12,
  },
  label: {
    color: "#315C43",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 7,
    marginTop: 5,
  },
  input: {
    borderWidth: 1,
    borderColor: "#DCE8DE",
    backgroundColor: "#F8FAF8",
    borderRadius: 13,
    padding: 14,
    marginBottom: 13,
    fontSize: 14,
    color: "#174B35",
  },
  multi: {
    minHeight: 90,
    textAlignVertical: "top",
  },
  link: {
    textAlign: "center",
    color: "#286344",
    fontWeight: "700",
    marginTop: 19,
  },
  avatar: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: "#E5EFE6",
    borderWidth: 2,
    borderColor: "#B8CEBB",
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 17,
  },
  avatarText: {
    color: "#145B3B",
    fontSize: 42,
    fontWeight: "900",
  },
  person: {
    color: "#174B35",
    fontSize: 23,
    fontWeight: "900",
    textAlign: "center",
  },
  city: {
    color: "#A17D3D",
    textAlign: "center",
    marginTop: 7,
    marginBottom: 15,
    fontWeight: "700",
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  pass: {
    flex: 1,
    padding: 15,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#B8CEBB",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  passText: {
    color: "#286344",
    fontSize: 16,
    fontWeight: "700",
  },
  footer: {
    alignItems: "center",
    marginTop: 27,
    marginBottom: 12,
  },
  footerBrand: {
    color: "#286344",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 2,
    marginBottom: 7,
  },
  footerText: {
    color: "#89998D",
    fontSize: 10,
    marginTop: 4,
    textAlign: "center",
  },
  centerBox: {
    alignItems: "center",
    paddingVertical: 20,
    gap: 6,
  },
  errorText: {
    color: "#B3261E",
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyTitle: {
    color: "#174B35",
    fontSize: 17,
    fontWeight: "800",
    textAlign: "center",
  },
});
