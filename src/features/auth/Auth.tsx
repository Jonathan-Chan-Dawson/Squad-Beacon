import { IdentityCard } from "../onboarding/IdentityCard";
import { Postcard } from "@/src/shared/Postcard";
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
  type TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import {
  Compass,
  ArrowLeft,
  AtSign,
  Eye,
  EyeOff,
  ArrowRight,
  Mail,
  MailCheck,
  UserRound,
  ShieldCheck,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useBeacon } from "@/src/shared/store";
import { supabase } from "@/src/shared/supabase";
import {
  Action,
  Button,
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
  // Let native inputs own their text and selection. Replaying a controlled
  // value after a busy frame can interrupt rapid typing or autofill.
  const [email, setEmail] = useState("");
  const emailDraft = useRef("");
  const passwordDraft = useRef("");
  const [passwordLongEnough, setPasswordLongEnough] = useState(false);
  const [visible, setVisible] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [busy, setBusy] = useState(false);
  const passwordInput = useRef<TextInput>(null);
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
    setEmail(emailDraft.current);
    setMode(next);
    passwordDraft.current = "";
    setPasswordLongEnough(false);
    setNeedsConfirmation(false);
    setVisible(false);
  }
  async function submit() {
    if (lock.current || !supabase) return;
    lock.current = true;
    setBusy(true);
    try {
      const address = accountEmail(emailDraft.current);
      const password = passwordDraft.current;
      if (mode === "Reset password") {
        const { error } = await supabase.auth.resetPasswordForEmail(address, {
          redirectTo: authCallbackUrl(true),
        });
        if (error) throw error;
        if (active.current) {
          emailDraft.current = address;
          setEmail(address);
          setNeedsConfirmation(true);
        }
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
          emailDraft.current = address;
          setEmail(address);
          passwordDraft.current = "";
          setPasswordLongEnough(false);
          setVisible(false);
          setNeedsConfirmation(true);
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
  const heading = needsConfirmation
    ? "Check your email"
    : resetting
      ? "Reset your password"
      : registering ? "Join your friends" : "Welcome back";

  return (
    <ChatKeyboardFrame>
      <SafeAreaView style={styles.screen}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={entryStyles.scroll}
        >
          <View style={[entryStyles.layout, wide && entryStyles.wideLayout]}>
            <View
              style={[
                entryStyles.intro,
                wide && entryStyles.wideIntro,
                { backgroundColor: "#192247" },
              ]}
            >
              <Postcard scene={needsConfirmation ? "park" : registering ? "sunset" : "twilight"} />
              <View pointerEvents="none" style={{ position: "absolute", inset: 0, backgroundColor: "#0B133F52" }} />
              <View
                style={[
                  entryStyles.brand,
                  wide && { flexDirection: "column", alignItems: "flex-start" },
                ]}
              >
                <View style={wide ? undefined : { flex: 1 }}>
                  <Text style={entryStyles.brandName}>Squad Beacon</Text>
                  <Text
                    accessibilityRole="header"
                    style={{
                      color: "white",
                      fontWeight: "700",
                      letterSpacing: -0.45,
                      fontSize: wide ? 36 : 23,
                      lineHeight: wide ? 42 : 28,
                    }}
                  >
                    {supabase ? heading : "Take a look around"}
                  </Text>
                </View>
                <Animated.View
                  entering={
                    reducedMotion ? undefined : FadeInDown.duration(440)
                  }
                >
                  {needsConfirmation ? <MailCheck size={wide ? 72 : 34} color="#ACF6DF" /> : <BeaconMark size={wide ? 90 : 42} />}
                </Animated.View>
              </View>
              {wide && (
                <Text
                  style={{ color: "#D1D3FF", fontSize: 17, lineHeight: 24 }}
                >
                  See who’s free. Make a plan.
                </Text>
              )}
            </View>
            <View style={[entryStyles.main, wide && { flex: 1 }]}>
              {supabase ? (
                <View
                  style={[
                    wide && styles.card,
                    entryStyles.form,
                    wide && entryStyles.wideForm,
                  ]}
                >
                  {needsConfirmation ? (
                    <View style={{ gap: 12 }}>
                      <View accessibilityLiveRegion="polite" style={{ gap: 6 }}>
                        <Text style={styles.body}>
                          {resetting
                            ? "If an account uses this email, you’ll receive a password reset link."
                            : "Open the confirmation link we sent to"}
                        </Text>
                        <Text selectable style={[styles.body, { fontWeight: "700" }]}>{email}</Text>
                        {!resetting && <Txt muted>Then choose the name your friends will see.</Txt>}
                      </View>
                      <Button
                        title={resetting ? "Back to sign in" : "Sign in after confirming"}
                        onPress={() => changeMode("Sign in")}
                      />
                      <ResendAuthEmail email={email} recovery={resetting} />
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          emailDraft.current = "";
                          changeMode(mode);
                        }}
                        style={entryStyles.textAction}
                      >
                        <Text
                          style={{ color: colors.green, fontWeight: "600" }}
                        >
                          Use a different email
                        </Text>
                      </Pressable>
                    </View>
                  ) : (
                    <>
                      {resetting ? (
                        <Txt muted>
                          Enter your email and we’ll send you a reset link.
                        </Txt>
                      ) : reason && !registering ? (
                        <Txt muted>{reason}</Txt>
                      ) : null}
                      <View style={entryStyles.fields}>
                        <Field
                          label="Email"
                          defaultValue={email}
                          onChangeText={(value) => { emailDraft.current = value; }}
                          editable={!busy}
                          autoCapitalize="none"
                          autoCorrect={false}
                          leadingAdornment={<Mail size={17} color={semanticColors.textSecondary} />}
                          keyboardType="email-address"
                          returnKeyType={resetting ? "done" : "next"}
                          onSubmitEditing={() => passwordInput.current?.focus()}
                          autoComplete="email"
                          style={entryStyles.input}
                        />
                        {!resetting && (
                          <View style={entryStyles.heading}>
                            <View>
                              <Field
                                key={mode}
                                label="Password"
                                inputRef={passwordInput}
                                onChangeText={(value) => {
                                  passwordDraft.current = value;
                                  if (registering) setPasswordLongEnough(value.length >= 10);
                                }}
                                editable={!busy}
                                secureTextEntry={!visible}
                                autoCapitalize="none"
                                autoCorrect={false}
                                autoComplete={
                                  registering
                                    ? "new-password"
                                    : "current-password"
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
                              <Text style={[styles.muted, { fontSize: 13, color: passwordLongEnough ? semanticColors.success : semanticColors.textSecondary }]}>
                                {passwordLongEnough ? "✓ At least 10 characters" : "Use at least 10 characters."}
                              </Text>
                            )}
                          </View>
                        )}
                      </View>

                      <Action
                        key={mode}
                        icon={
                          resetting ? (
                            <Mail size={18} />
                          ) : (
                            <ArrowRight size={18} />
                          )
                        }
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
                      {registering && (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                          <ShieldCheck size={16} color={semanticColors.success} />
                          <Text style={[styles.muted, { flex: 1, fontSize: 13 }]}>For ages 16+. Location sharing is optional.</Text>
                        </View>
                      )}
                    </>
                  )}
                  {!needsConfirmation && !registering && (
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
                  {!needsConfirmation && !resetting && (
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
                  <Txt muted>
                    Accounts are unavailable right now. Try the demo to explore
                    Squad Beacon.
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
                      style={[entryStyles.textAction, entryStyles.link]}
                    >
                      <ArrowLeft size={16} color={colors.green} />
                      <Text style={[styles.muted, { color: colors.green }]}>
                        Keep exploring
                      </Text>
                    </Pressable>
                  )}
                  {!needsConfirmation && !resetting && <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={startDemo}
                    style={[
                      entryStyles.textAction,
                      entryStyles.link,
                    ]}
                  >
                    <Compass size={16} color={colors.muted} />
                    <Text style={styles.muted}>Explore the demo</Text>
                  </Pressable>}
                </View>
                <Pressable
                  accessibilityRole="button"
                  style={entryStyles.textAction}
                  onPress={() => router.push("/legal")}
                >
                  <Text style={[styles.label, { color: colors.green }]}>
                    Privacy, safety &amp; support
                  </Text>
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
    paddingVertical: 16,
  },
  layout: { width: "100%", maxWidth: 460, alignSelf: "center", gap: 10 },
  wideLayout: {
    flexDirection: "row",
    alignItems: "stretch",
    maxWidth: 920,
    gap: 24,
  },
  intro: {
    position: "relative",
    overflow: "hidden",
    borderRadius: 22,
    padding: 18,
    justifyContent: "flex-end",
    minHeight: 126,
    gap: 12,
  },
  wideIntro: { flex: 1, justifyContent: "center", padding: 36, gap: 20 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandName: {
    color: "#83F7D6",
    fontSize: 15,
    marginBottom: 7,
    fontWeight: "700",
  },
  main: { minWidth: 0, gap: 6 },
  form: { paddingVertical: 6, gap: 8 },
  wideForm: { padding: 24, gap: 18 },
  modeText: { fontWeight: "600", textAlign: "center" },
  pressed: { opacity: 0.72 },
  heading: { gap: 5 },
  fields: { gap: 12 },
  input: { minHeight: 50, paddingVertical: 11 },
  passwordInput: { paddingRight: 52 },
  passwordToggle: { position: "absolute", right: 3, bottom: 3 },
  link: { flexDirection: "row", alignItems: "center", gap: 6 },
  textAction: {
    alignSelf: "center",
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 12,
    marginVertical: 0,
  },
  footer: { gap: 4 },
  center: { textAlign: "center" },
});

export function Onboard() {
  const { styles, semanticColors } = useTheme();
  const { act, signOut } = useBeacon();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [birth, setBirth] = useState("");
  const usernameInput = useRef<TextInput>(null);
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
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join("").toUpperCase();
  return (
    <ChatKeyboardFrame>
      <Screen
        title="Your profile"
        headerAction={false}
        eyebrow=""
        compactHeader
        create={false}
      >
        <IdentityCard>
          <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: "#BBF6E0" }}>
            {initials ? <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: "#173348", fontSize: 19, fontWeight: "700" }}>{initials}</Text>
              : <UserRound size={24} color="#173348" />}
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text accessibilityRole="header" numberOfLines={2} style={{ color: "white", fontSize: 19, fontWeight: "700", lineHeight: 23 }}>
              {name.trim() || "What should friends call you?"}
            </Text>
            {!!username && <Text numberOfLines={1} style={{ color: "#ADF5E3", fontWeight: "600" }}>@{username}</Text>}
          </View>
        </IdentityCard>
        <View style={{ gap: 12 }}>
          <Field
            label="Your name"
            value={name}
            onChangeText={setName}
            autoComplete="name"
            autoCapitalize="words"
            returnKeyType="next"
            onSubmitEditing={() => usernameInput.current?.focus()}
            maxLength={80}
            editable={!busy}
          />
          <View style={entryStyles.heading}>
            <Field
              label="Username"
              value={username}
              inputRef={usernameInput}
              leadingAdornment={<AtSign size={17} color={semanticColors.textSecondary} />}
              onChangeText={(value) => setUsername(value.replace(/^@/, "").toLowerCase().slice(0, 24))}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username-new"
              maxLength={25}
              editable={!busy}
            />
            <Text style={styles.muted}>
              3–24 letters, numbers or underscores.
            </Text>
          </View>
          <PickerField
            label="Date of birth"
            mode="birth"
            value={birth}
            onChange={setBirth}
            disabled={busy}
          />
          <View
            style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}
          >
            <ShieldCheck size={18} color={semanticColors.success} />
            <Text style={[styles.muted, { flex: 1 }]}>
              You must be 16 or older. Your birth date stays private.
            </Text>
          </View>
          <Action
            icon={<ArrowRight size={17} />}
            title={busy ? "Creating profile…" : "Enter Squad Beacon"}
            disabled={busy}
            run={submit}
          />
          <View style={{ alignSelf: "center" }}>
            <Action
              title="Sign out"
              secondary
              compact
              disabled={busy}
              run={signOut}
            />
          </View>
        </View>
      </Screen>
    </ChatKeyboardFrame>
  );
}
