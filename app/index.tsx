import React, { useState } from "react";
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const profiles = [
  { name: "Ayesha", age: 25, city: "Lahore", about: "Enjoys books, family time and travelling." },
  { name: "Fatima", age: 27, city: "Islamabad", about: "Interested in education, nature and meaningful conversations." },
  { name: "Maryam", age: 24, city: "Karachi", about: "Looking for a respectful, serious connection." },
];

export default function HomeScreen() {
  const [screen, setScreen] = useState("welcome");
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [city, setCity] = useState("");
  const [about, setAbout] = useState("");
  const [index, setIndex] = useState(0);
  const [likes, setLikes] = useState(0);

  const profile = profiles[index % profiles.length];

  function continueProfile() {
    const n = Number(age);

    if (!name.trim() || !city.trim() || !Number.isInteger(n)) {
      Alert.alert("Complete your details", "Enter your name, age and city.");
      return;
    }

    if (n < 18) {
      Alert.alert("Adults only", "AZDAWAJ.COM is for people aged 18 and above.");
      return;
    }

    setScreen("discover");
  }

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <View style={s.header}>
          <View style={s.logoIcon}>
            <Text style={s.logoHeart}>♥</Text>
          </View>
          <Text style={s.brand}>
            AZDAWAJ<Text style={s.brandDot}>.COM</Text>
          </Text>
          <Text style={s.tagline}>MEANINGFUL CONNECTIONS</Text>
        </View>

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

            <TouchableOpacity style={s.primary} onPress={continueProfile}>
              <Text style={s.primaryText}>Continue  →</Text>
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

            <View style={s.avatar}>
              <Text style={s.avatarText}>{profile.name[0]}</Text>
            </View>

            <Text style={s.person}>
              {profile.name}, {profile.age}
            </Text>
            <Text style={s.city}>⌖  {profile.city}</Text>
            <Text style={s.body}>{profile.about}</Text>

            <View style={s.actions}>
              <TouchableOpacity
                style={s.pass}
                onPress={() => setIndex(index + 1)}
              >
                <Text style={s.passText}>Pass</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={s.primary}
                onPress={() => {
                  setLikes(likes + 1);
                  setIndex(index + 1);
                }}
              >
                <Text style={s.primaryText}>Like  ♥</Text>
              </TouchableOpacity>
            </View>

            <Text style={s.note}>
              Demo profiles only — no real users or matching yet.
            </Text>
            <Text style={s.note}>Demo likes: {likes}</Text>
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
});
