import { router } from "expo-router";
import { BeaconMark } from "@/src/shared/BeaconMark";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useReducedMotion } from "@/src/shared/design-system";
import PickerField from "@/components/PickerField";
import React, { useEffect, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Compass, Eye, EyeOff, ArrowRight, Mail } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useBeacon } from "@/src/shared/store";
import { supabase } from "@/src/shared/supabase";
import {
  Action,
  Field,
  IconButton,
  Screen,
  Txt,
  useTheme,
} from "@/src/shared/ui";
import { ChatKeyboardFrame } from "@/src/features/messages/ChatKeyboard";
import {
  authCallbackUrl,
  basicProfilePayload,
  profileEntryError,
  accountEmail,
} from "./accountEntry";
import { ResendAuthEmail } from "./ResendAuthEmail";

export function Auth({
  onExplore,
  initialMode = "Sign in",
  reason,
}: {
  onExplore?: () => void;
  initialMode?: "Sign in" | "Create account";
  reason?: string;
} = {}) {
  const { colors, semanticColors, styles } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 840 && fontScale <= 1.3;
  const { startDemo } = useBeacon();
  const [mode, setMode] = useState<
    "Sign in" | "Create account" | "Reset password"
  >(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState("");
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  function changeMode(next: typeof mode) {
    if (lock.current) return;
    setMode(next);
    setMessage("");
    setNeedsConfirmation(false);
    setVisible(false);
  }
  async function submit() {
    if (lock.current || !supabase) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      const address = accountEmail(email);
      if (mode === "Reset password") {
        const { error } = await supabase.auth.resetPasswordForEmail(address, {
          redirectTo: authCallbackUrl(true),
        });
        if (error) throw error;
        if (active.current)
          setMessage(
            "If an account uses this email, you’ll receive a password reset link. Check your inbox and spam folder.",
          );
      } else if (mode === "Create account") {
        if (password.length < 10)
          throw new Error("Choose a password with at least 10 characters.");
        const { data, error } = await supabase.auth.signUp({
          email: address,
          password,
          options: { emailRedirectTo: authCallbackUrl() },
        });
        if (error) throw error;
        if (!data.session && active.current) {
          setNeedsConfirmation(true);
          setMessage(
            "Check your email, then select Confirm and continue on the page that opens.",
          );
        }
      } else {
        if (!password) throw new Error("Enter your password.");
        const { error } = await supabase.auth.signInWithPassword({
          email: address,
          password,
        });
        if (error) throw error;
      }
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  const reducedMotion = useReducedMotion();
  const resetting = mode === "Reset password";
  const registering = mode === "Create account";
  const heading = resetting ? "Reset your password" : mode;

  return (
    <ChatKeyboardFrame>
      <SafeAreaView edges={["top", "left", "right"]} style={styles.screen}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={entryStyles.scroll}
        >
          <View style={[entryStyles.layout, wide && entryStyles.wideLayout]}>
            <View
              style={[
                entryStyles.intro,
                wide && entryStyles.wideIntro,
                { backgroundColor: "#202149" },
              ]}
            >
              <View
                pointerEvents="none"
                accessible={false}
                style={entryStyles.signal}
              >
                {[96, 152, 208].map((size) => (
                  <View
                    key={size}
                    style={[
                      entryStyles.ring,
                      {
                        width: size,
                        height: size,
                        borderRadius: size / 2,
                        borderColor: "#BAB7FF",
                      },
                    ]}
                  />
                ))}
              </View>
              <View style={[entryStyles.brand, wide && { flexDirection: "column", alignItems: "flex-start" }]}>
                <View style={wide ? undefined : { flex: 1 }}>
                  <Text style={entryStyles.brandName}>Squad Beacon</Text>
                  <Text style={{ color: "white", fontWeight: "800", fontSize: wide ? 37 : width < 360 ? 19 : 23, lineHeight: wide ? 44 : width < 360 ? 24 : 28 }}>
                    See who’s free.{"\n"}Make a plan.
                  </Text>
                </View>
                <Animated.View entering={reducedMotion ? undefined : FadeInDown.duration(440)}>
                  <BeaconMark size={wide ? 106 : 54} />
                </Animated.View>
              </View>
              {wide && <Text style={{ color: "#D1D3FF", fontSize: 17, lineHeight: 24 }}>
                Send a Ping, pick a time, and get out of the group chat.
              </Text>}
            </View>
            <View style={entryStyles.main}>
              {supabase ? (
                <View
                  style={[
                    styles.card,
                    entryStyles.form,
                    wide && entryStyles.wideForm,
                  ]}
                >
                  <View style={entryStyles.heading}>
                    <Text accessibilityRole="header" style={styles.h2}>
                      {heading}
                    </Text>
                    {resetting ? (
                      <Txt muted>
                        Enter your email and we’ll send you a reset link.
                      </Txt>
                    ) : reason ? (
                      <Txt muted>{reason}</Txt>
                    ) : null}
                  </View>
                  <View style={entryStyles.fields}>
                    <Field
                      label="Email"
                      value={email}
                      onChangeText={setEmail}
                      editable={!busy}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="email-address"
                      autoComplete="email"
                      style={entryStyles.input}
                    />
                    {!resetting && (
                      <View style={entryStyles.heading}>
                        <View>
                          <Field
                            label="Password"
                            value={password}
                            onChangeText={setPassword}
                            editable={!busy}
                            secureTextEntry={!visible}
                            autoCapitalize="none"
                            autoCorrect={false}
                            autoComplete={
                              registering ? "new-password" : "current-password"
                            }
                            style={[
                              entryStyles.input,
                              entryStyles.passwordInput,
                            ]}
                          />
                          <View style={entryStyles.passwordToggle}>
                            <IconButton
                              label={
                                visible ? "Hide password" : "Show password"
                              }
                              onPress={() => setVisible((shown) => !shown)}
                            >
                              {visible ? (
                                <EyeOff size={20} color={colors.ink} />
                              ) : (
                                <Eye size={20} color={colors.ink} />
                              )}
                            </IconButton>
                          </View>
                        </View>
                        {registering && (
                          <Txt muted>Use at least 10 characters.</Txt>
                        )}
                      </View>
                    )}
                  </View>
                  <Action
                    key={mode}
                    icon={resetting ? <Mail size={18} /> : <ArrowRight size={18} />}
                    title={
                      busy
                        ? "Please wait…"
                        : resetting
                          ? "Send reset link"
                          : mode
                    }
                    disabled={busy}
                    run={submit}
                  />
                  {!!message && (
                    <View
                      accessibilityLiveRegion="polite"
                      style={[
                        entryStyles.notice,
                        { backgroundColor: semanticColors.primaryContainer },
                      ]}
                    >
                      <Txt>{message}</Txt>
                    </View>
                  )}
                  {needsConfirmation && registering && (
                    <ResendAuthEmail email={email} />
                  )}
                  {!registering && (
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy}
                      onPress={() =>
                        changeMode(resetting ? "Sign in" : "Reset password")
                      }
                      style={({ pressed }) => [
                        entryStyles.textAction,
                        pressed && entryStyles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.body,
                          entryStyles.modeText,
                          { color: colors.green },
                        ]}
                      >
                        {resetting ? "Back to sign in" : "Forgot password?"}
                      </Text>
                    </Pressable>
                  )}
                  {!resetting && (
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy}
                      accessibilityLabel={
                        registering ? "Sign in" : "Create account"
                      }
                      onPress={() =>
                        changeMode(registering ? "Sign in" : "Create account")
                      }
                      style={[
                        entryStyles.textAction,
                        {
                          borderTopWidth: 1,
                          borderTopColor: semanticColors.border,
                          paddingTop: 10,
                        },
                      ]}
                    >
                      <Text style={[styles.muted, entryStyles.center]}>
                        {registering ? "Already a member? " : "New here? "}
                        <Text
                          style={{ color: colors.green, fontWeight: "600" }}
                        >
                          {registering ? "Sign in" : "Create account"}
                        </Text>
                      </Text>
                    </Pressable>
                  )}
                </View>
              ) : (
                <View style={styles.card}>
                  <Text style={styles.h2}>Take a look around</Text>
                  <Txt muted>
                    Explore the demo now. Real accounts become available once
                    the app’s backend is configured.
                  </Txt>
                </View>
              )}
              <View style={entryStyles.footer}>
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    justifyContent: "center",
                  }}
                >
                  {onExplore && (
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy}
                      onPress={onExplore}
                      style={entryStyles.textAction}
                    >
                      <Text style={[styles.muted, { color: colors.green }]}>
                        Keep exploring
                      </Text>
                    </Pressable>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={startDemo}
                    style={[
                      entryStyles.textAction,
                      { flexDirection: "row", alignItems: "center", gap: 6 },
                    ]}
                  >
                    <Compass size={16} color={colors.muted} />
                    <Text style={styles.muted}>Explore the demo</Text>
                  </Pressable>
                </View>
                <Text style={[styles.muted, entryStyles.center]}>
                  For ages 16+. Location sharing is optional.
                </Text>
                <Pressable accessibilityRole="button" style={entryStyles.textAction} onPress={() => router.push("/legal")}>
                  <Text style={[styles.label, { color: colors.green }]}>Privacy, safety &amp; support</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ChatKeyboardFrame>
  );
}

const entryStyles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  layout: { width: "100%", maxWidth: 460, alignSelf: "center", gap: 14 },
  wideLayout: {
    flexDirection: "row",
    alignItems: "stretch",
    maxWidth: 920,
    gap: 24,
  },
  intro: {
    position: "relative",
    overflow: "hidden",
    borderRadius: 24,
    padding: 18,
    gap: 12,
  },
  wideIntro: { flex: 1, justifyContent: "center", padding: 36, gap: 20 },
  signal: {
    position: "absolute",
    top: -12,
    right: -22,
    width: 208,
    height: 208,
    opacity: 0.15,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: { position: "absolute", borderWidth: 1 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandName: { color: "#83F7D6", fontSize: 15, marginBottom: 7, fontWeight: "700" },
  main: { flex: 1, minWidth: 0, gap: 12 },
  form: { padding: 20, gap: 12 },
  wideForm: { padding: 24, gap: 18 },
  modeText: { fontWeight: "700", textAlign: "center" },
  pressed: { opacity: 0.72 },
  heading: { gap: 5 },
  fields: { gap: 12 },
  input: { minHeight: 50, paddingVertical: 11 },
  passwordInput: { paddingRight: 52 },
  passwordToggle: { position: "absolute", right: 3, bottom: 3 },
  notice: { borderRadius: 12, padding: 12 },
  textAction: {
    alignSelf: "center",
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 12,
    marginVertical: 0,
  },
  footer: { gap: 9 },
  center: { textAlign: "center" },
});

export function Onboard() {
  const { styles } = useTheme();
  const { act, signOut } = useBeacon();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [birth, setBirth] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  async function submit() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const payload = basicProfilePayload(
        name,
        username,
        birth.trim(),
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      );
      await act("onboard", payload);
    } catch (failure) {
      throw new Error(profileEntryError(failure));
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  return (
    <ChatKeyboardFrame>
      <Screen
        title="Your profile"
        headerAction={false}
        eyebrow=""
        compactHeader
        create={false}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <BeaconMark size={48} />
          <Text style={[styles.h2, { flex: 1 }]}>What should friends call you?</Text>
        </View>
        <View style={styles.card}>
          <Field
            label="Your name"
            value={name}
            onChangeText={setName}
            autoComplete="name"
            maxLength={80}
            editable={!busy}
          />
          <Field
            label="Username"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username-new"
            maxLength={24}
            editable={!busy}
          />
          <Txt muted>3–24 letters, numbers, or underscores.</Txt>
          <PickerField label="Date of birth" mode="birth" value={birth} onChange={setBirth} disabled={busy} />
          <Txt muted>
            For ages 16+. Your birth date stays private, and location sharing
            starts off.
          </Txt>
          <Action
            title={busy ? "Creating profile…" : "Enter Squad Beacon"}
            disabled={busy}
            run={submit}
          />
          <Action
            title="Sign out"
            secondary
            compact
            disabled={busy}
            run={signOut}
          />
        </View>
      </Screen>
    </ChatKeyboardFrame>
  );
}
