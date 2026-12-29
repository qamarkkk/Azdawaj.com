import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as LocalAuthentication from "expo-local-authentication";
import { useAuth } from "../lib/auth";

const SAVED_EMAIL_KEY = "azdawaj_saved_email";
const SAVED_PASS_KEY = "azdawaj_saved_password";

export default function LoginScreen() {
  const router = useRouter();
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [biometricReady, setBiometricReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const enrolled = await LocalAuthentication.isEnrolledAsync();
        const savedEmail = await AsyncStorage.getItem(SAVED_EMAIL_KEY);
        const savedPass = await AsyncStorage.getItem(SAVED_PASS_KEY);
        if (savedEmail) setEmail(savedEmail);
        if (savedPass) setPassword(savedPass);
        setBiometricReady(Boolean(hasHardware && enrolled && savedEmail && savedPass));
      } catch {
        setBiometricReady(false);
      }
    })();
  }, []);

  const submit = async () => {
    setError(null);
    setInfo(null);
    if (!email.trim() || password.length < 6) {
      setError("Enter a valid email and a password of at least 6 characters.");
      return;
    }
    setBusy(true);
    const fn = mode === "login" ? signIn : signUp;
    const { error } = await fn(email.trim(), password);
    setBusy(false);
    if (error) {
      setError(error);
      return;
    }
    if (mode === "signup") {
      setInfo("Account created. You can now log in.");
      setMode("login");
      return;
    }

    // Save credentials for fingerprint login
    await AsyncStorage.setItem(SAVED_EMAIL_KEY, email.trim());
    await AsyncStorage.setItem(SAVED_PASS_KEY, password);
    setBiometricReady(true);

    router.replace("/");
  };

  const handleBiometricLogin = async () => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHardware || !enrolled) {
        Alert.alert("Not available", "Fingerprint authentication is not set up on this device.");
        return;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Log in to AZDAWAJ.COM",
        fallbackLabel: "Use passcode",
      });

      if (!result.success) return;

      const savedEmail = await AsyncStorage.getItem(SAVED_EMAIL_KEY);
      const savedPass = await AsyncStorage.getItem(SAVED_PASS_KEY);
      if (!savedEmail || !savedPass) {
        Alert.alert("No saved login", "Please log in with email and password once first.");
        return;
      }

      setBusy(true);
      const { error } = await signIn(savedEmail, savedPass);
      setBusy(false);
      if (error) {
        setError(error);
        return;
      }
      router.replace("/");
    } catch (e: any) {
      Alert.alert("Fingerprint error", e?.message ?? "Could not authenticate");
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.brand}>AZDAWAJ.COM</Text>
      <Text style={styles.tagline}>Pakistan's free matrimonial app</Text>

      <View style={styles.card}>
        <Text style={styles.title}>{mode === "login" ? "Welcome back" : "Create account"}</Text>

        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          placeholder="you@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          value={email}
          onChangeText={setEmail}
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          style={styles.input}
          placeholder="At least 6 characters"
          secureTextEntry
          autoComplete="password"
          textContentType="password"
          value={password}
          onChangeText={setPassword}
        />

        {error && <Text style={styles.error}>{error}</Text>}
        {info && <Text style={styles.info}>{info}</Text>}

        <TouchableOpacity style={styles.btn} onPress={submit} disabled={busy}>
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.btnText}>{mode === "login" ? "Log in" : "Sign up"}</Text>
          )}
        </TouchableOpacity>

        {biometricReady && mode === "login" && (
          <TouchableOpacity
            style={styles.bioBtn}
            onPress={handleBiometricLogin}
            disabled={busy}
          >
            <Text style={styles.bioBtnText}>👆 Log in with Fingerprint</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          onPress={() => {
            setMode(mode === "login" ? "signup" : "login");
            setError(null);
            setInfo(null);
          }}
        >
          <Text style={styles.switch}>
            {mode === "login" ? "No account? Sign up" : "Already have an account? Log in"}
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.footer}>Free forever. No premium plans. No fees.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: "#F3FAF5", padding: 24, justifyContent: "center" },
  brand: { fontSize: 28, fontWeight: "800", color: "#146B3A", textAlign: "center", letterSpacing: 1 },
  tagline: { fontSize: 14, color: "#5B7C68", textAlign: "center", marginTop: 4, marginBottom: 28 },
  card: { backgroundColor: "#fff", borderRadius: 16, padding: 20, shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
  title: { fontSize: 20, fontWeight: "700", color: "#146B3A", marginBottom: 16 },
  label: { fontSize: 13, color: "#3C5A47", marginBottom: 6, marginTop: 10, fontWeight: "600" },
  input: { borderWidth: 1, borderColor: "#CDE3D5", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, backgroundColor: "#FAFFFB" },
  btn: { backgroundColor: "#146B3A", borderRadius: 10, paddingVertical: 14, alignItems: "center", marginTop: 20 },
  btnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  bioBtn: { backgroundColor: "#EEF5EF", borderRadius: 10, paddingVertical: 13, alignItems: "center", marginTop: 10, borderWidth: 1, borderColor: "#B8CEBB" },
  bioBtnText: { color: "#146B3A", fontSize: 15, fontWeight: "700" },
  switch: { color: "#146B3A", textAlign: "center", marginTop: 16, fontWeight: "600" },
  error: { color: "#B3261E", marginTop: 12, fontSize: 13 },
  info: { color: "#146B3A", marginTop: 12, fontSize: 13 },
  footer: { textAlign: "center", color: "#5B7C68", fontSize: 12, marginTop: 24 },
});
