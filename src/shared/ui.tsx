import { SocialChoiceRow } from "./SocialChoiceRow";
import {
  getOverlayTitle,
  subscribeToSheetStack,
  registerActiveSheet,
  unregisterActiveSheet,
  isTopActiveSheet,
  setSheetVisibility,
  setSheetLabel,
  lockWebSheetScroll,
  unlockWebSheetScroll,
  useTopOverlay,
} from "./overlays";
import {
  Card,
  Avatar as DesignAvatar,
  Chip as DesignChip,
  IconButton as DesignIconButton,
  EmptyState,
  GlassBar,
  PrimaryButton,
  SecondaryButton,
  uiHaptics,
  useReducedMotion,
} from "@/src/shared/design-system";
import { usePreferences } from "@/src/shared/preferences";
import { useBeacon } from "@/src/shared/store";
import { informationalNotices } from "@/src/features/people/attention";
import {
  themeNames,
  themeVariants,
  themes,
  type ResolvedAppearance,
  type ThemeName,
} from "@/src/shared/themes";
import type { Audience, Category } from "@/src/shared/types";
import {
  getDesignTheme,
  tabBarClearance,
  useDesignTheme,
  type DesignTokens,
  type SemanticColors,
} from "@/src/theme";
import {
  BottomSheetBackdrop,
  BottomSheetFooter,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetView,
  useBottomSheetSpringConfigs,
  type BottomSheetBackdropProps,
  type BottomSheetFooterProps,
} from "@gorhom/bottom-sheet";
import { BlurView } from "expo-blur";
import { GlassContent, useGlass } from "./NavigationGlass";
import {
  router,
  useFocusEffect,
  useLocalSearchParams,
  useSegments,
} from "expo-router";
import {
  ArrowLeft,
  Bell,
  ListChecks,
  Network,
  UsersRound,
  Lock,
  Radio,
  Users,
  X,
} from "lucide-react-native";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type TextInputProps,
} from "react-native";
import { ReduceMotion } from "react-native-reanimated";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { sheetSurface } from "./mobilePresentation";
import { focusOverlay, useOverlayKeyboardFocus } from "./overlayFocus";
import { ImmersiveStatusBar } from "./SystemBars";
export { SheetIsolation, useOverlayPresence, useTopOverlay } from "./overlays";
export { uiHaptics };
export const colors = themes.Essential;
const makeStyles = (colors: SemanticColors, tokens: DesignTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: {
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space.sm,
      gap: tokens.space.md,
      width: "100%",
      maxWidth: tokens.layout.contentMaxWidth,
      alignSelf: "center",
    },
    row: { flexDirection: "row", alignItems: "center", gap: tokens.space.sm },
    between: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      justifyContent: "space-between",
      gap: tokens.space.md,
    },
    title: {
      ...tokens.type.display,
      fontWeight: tokens.type.weight.bold,
      color: colors.textPrimary,
    },
    h2: {
      ...tokens.type.headline,
      flexShrink: 1,
      fontWeight: tokens.type.weight.semibold,
      color: colors.textPrimary,
    },
    body: { ...tokens.type.body, color: colors.textPrimary },
    muted: { ...tokens.type.secondary, color: colors.textSecondary },
    label: {
      ...tokens.type.caption,
      fontWeight: tokens.type.weight.semibold,
      color: colors.textSecondary,
      textTransform: "none",
    },
    card: {
      backgroundColor: colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      borderRadius: tokens.radius.card,
      padding: tokens.space.md,
      gap: tokens.space.sm,
    },
    button: {
      minHeight: tokens.layout.minTapTarget,
      paddingHorizontal: tokens.space.md,
      paddingVertical: tokens.space.sm,
      borderRadius: tokens.radius.button,
      borderWidth: 1,
      borderColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.accent,
    },
    buttonText: {
      ...tokens.type.secondary,
      fontWeight: tokens.type.weight.semibold,
      color: colors.onAccent,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: tokens.radius.sm,
      padding: tokens.space.md,
      minHeight: tokens.layout.minTapTarget,
      color: colors.textPrimary,
      ...tokens.type.body,
      backgroundColor: colors.surface,
    },
    chip: {
      minHeight: tokens.layout.minTapTarget,
      justifyContent: "center",
      paddingHorizontal: tokens.space.sm,
      paddingVertical: tokens.space.sm,
      borderRadius: tokens.radius.xs,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    chipText: {
      ...tokens.type.secondary,
      fontWeight: tokens.type.weight.medium,
      color: colors.textSecondary,
      textTransform: "capitalize",
    },
    error: { ...tokens.type.secondary, color: colors.danger },
    hero: {
      backgroundColor: colors.surfaceRaised,
      borderRadius: tokens.radius.card,
      padding: tokens.space.md,
      gap: tokens.space.sm,
    },
  });
const themedStyles = Object.fromEntries(
  themeNames.map((name) => [
    name,
    {
      light: makeStyles(
        getDesignTheme(name, "light").colors,
        getDesignTheme(name, "light").tokens,
      ),
      dark: makeStyles(
        getDesignTheme(name, "dark").colors,
        getDesignTheme(name, "dark").tokens,
      ),
    },
  ]),
) as Record<
  ThemeName,
  Record<ResolvedAppearance, ReturnType<typeof makeStyles>>
>;
export const styles = themedStyles.Essential.dark;
export function useTheme() {
  const { theme, resolvedAppearance } = usePreferences();
  const design = useDesignTheme();
  const legacyColors = useMemo(() => {
    const palette = themeVariants[theme][resolvedAppearance];
    const semantic = getDesignTheme(theme, resolvedAppearance).colors;
    return {
      ...palette,
      ...semantic,
      bg: semantic.bg,
      ink: semantic.textPrimary,
      muted: semantic.textSecondary,
      line: semantic.border,
      green: semantic.accent,
      lime: semantic.surfaceSelected,
      white: semantic.surface,
      red: semantic.danger,
    };
  }, [theme, resolvedAppearance]);
  return {
    colors: legacyColors,
    styles: themedStyles[theme][resolvedAppearance],
    theme,
    resolvedAppearance,
    tokens: design.tokens,
    semanticColors: design.colors,
  };
}
export function Txt({
  children,
  muted = false,
}: {
  children: React.ReactNode;
  muted?: boolean;
}) {
  const { styles, tokens } = useTheme();

  return (
    <Text
      maxFontSizeMultiplier={tokens.type.denseMaxMultiplier}
      style={muted ? styles.muted : styles.body}
    >
      {children}
    </Text>
  );
}
export function Button({
  loading,
  title,
  accessibilityLabel,
  onPress,
  secondary = false,
  disabled = false,
  compact = false,
  icon,
}: {
  title: string;
  accessibilityLabel?: string;
  onPress: () => void;
  loading?: boolean;
  secondary?: boolean;
  disabled?: boolean;
  compact?: boolean;
  icon?: React.ReactNode;
}) {
  const Component = secondary ? SecondaryButton : PrimaryButton;
  return (
    <Component
      loading={loading}
      title={title}
      icon={icon}
      compact={compact}
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityRole="button"
    />
  );
}
/** One accessible, thumb-friendly target for contextual icon actions. */
export function IconButton({
  label,
  onPress,
  children,
  selected = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
  selected?: boolean;
  disabled?: boolean;
}) {
  const { semanticColors } = useTheme();
  return (
    <DesignIconButton
      label={label}
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      selected={selected}
      disabled={disabled}
      onPress={onPress}
      style={
        selected ? { backgroundColor: semanticColors.surfaceSelected } : undefined
      }
    >
      {children}
    </DesignIconButton>
  );
}

export function Action({
  title,
  accessibilityLabel,
  icon,
  run,
  secondary = false,
  disabled = false,
  compact = false,
  feedback,
}: {
  title: string;
  accessibilityLabel?: string;
  icon?: React.ReactNode;
  run: () => Promise<unknown>;
  secondary?: boolean;
  disabled?: boolean;
  compact?: boolean;
  feedback?: "success" | "warning";
}) {
  const { styles, tokens } = useTheme();

  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  // A second tap can arrive before React commits the disabled state.
  const pending = React.useRef(false);
  return (
    <View style={{ gap: tokens.space.sm }}>
      <Button
        title={title}
        icon={icon}
        loading={busy}
        accessibilityLabel={accessibilityLabel ?? title}
        disabled={busy || disabled}
        compact={compact}
        secondary={secondary}
        onPress={() => {
          if (pending.current || disabled) return;
          pending.current = true;
          setBusy(true);
          setError("");
          if (feedback === "warning") uiHaptics.warning();
          void Promise.resolve()
            .then(run)
            .then(() => {
              if (feedback === "success") uiHaptics.success();
            })
            .catch((e) => setError(e?.message || "Couldn’t finish. Please try again."))
            .finally(() => {
              pending.current = false;
              setBusy(false);
            });
        }}
      />
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error.replace(/^PREMIUM_(?:QUOTA|REQUIRED):\s*/, "")}
        </Text>
      )}
    </View>
  );
}
export function Field({
  label,
  inputRef,
  leadingAdornment,
  ...props
}: TextInputProps & {
  label: string;
  inputRef?: React.Ref<TextInput>;
  leadingAdornment?: React.ReactNode;
}) {
  const { styles, colors, tokens } = useTheme();
  const [focused, setFocused] = useState(false);

  const input = (
    <TextInput
      ref={inputRef}
      accessibilityLabel={label}
      placeholderTextColor={colors.muted}
      {...props}
      onFocus={(event) => { setFocused(true); props.onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); props.onBlur?.(event); }}
      style={[
        styles.input,
        focused && { borderColor: colors.primary },
        leadingAdornment ? { paddingLeft: 38 } : undefined,
        props.multiline && {
          minHeight:
            tokens.space.xxxl * 2 +
            tokens.space.md +
            tokens.space.xs +
            tokens.space.xxs,
          textAlignVertical: "top",
        },
        props.style,
      ]}
    />
  );
  return (
    <View style={{ gap: tokens.space.sm }}>
      <Text
        maxFontSizeMultiplier={tokens.type.denseMaxMultiplier}
        style={[styles.muted, { fontWeight: tokens.type.weight.semibold }]}
      >
        {label}
      </Text>
      {leadingAdornment ? (
        <View style={{ position: "relative" }}>
          {leadingAdornment ? (
            <View
              pointerEvents="none"
              accessible={false}
              style={{
                position: "absolute",
                left: 12,
                top: 0,
                bottom: 0,
                justifyContent: "center",
                zIndex: 1,
              }}
            >
              {leadingAdornment}
            </View>
          ) : null}
          {input}
        </View>
      ) : (
        input
      )}
    </View>
  );
}
export function Chips<T extends string>({
  options,
  value,
  onChange,
  accessibilityPrefix,
  showSelectedCheckmark = false,
}: {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  accessibilityPrefix?: string;
  showSelectedCheckmark?: boolean;
}) {
  const { semanticColors, tokens } = useTheme();

  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap: tokens.space.sm,
      }}
    >
      {options.map((option) => {
        const selected = value === option;
        const category = Object.prototype.hasOwnProperty.call(
          tokens.categories,
          option,
        )
          ? tokens.categories[option as Category]
          : undefined;
        const CategoryIcon = category?.icon;
        const label =
          showSelectedCheckmark && selected
            ? `${String.fromCharCode(0x2713)} ${option}`
            : option;

        return (
          <DesignChip
            key={option}
            label={label}
            accessibilityLabel={
              accessibilityPrefix ? `${accessibilityPrefix}: ${option}` : option
            }
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => onChange(option)}
            selected={selected}
            icon={
              CategoryIcon ? (
                <CategoryIcon
                  size={tokens.iconSize.sm}
                  color={category.color}
                />
              ) : undefined
            }
            style={
              category
                ? {
                    backgroundColor: selected
                      ? category.tint
                      : semanticColors.surface,
                    borderColor: selected
                      ? category.color
                      : semanticColors.border,
                  }
                : undefined
            }
            textStyle={category ? { color: category.color } : undefined}
          />
        );
      })}
    </View>
  );
}
export function Avatar({ name, size = 42 }: { name: string; size?: number }) {
  const { showAvatars } = usePreferences();
  if (!showAvatars) return null;
  return <DesignAvatar name={name} size={size} accessibilityLabel={name} />;
}
export function Empty({ title, body }: { title: string; body: string }) {
  const { semanticColors, tokens } = useTheme();
  return (
    <Card style={{ borderStyle: "dashed", alignItems: "center" }}>
      <EmptyState
        icon={<Radio size={tokens.iconSize.lg} color={semanticColors.accent} />}
        title={title}
        body={body}
      />
    </Card>
  );
}
export function Sheet({
  title,
  visible,
  onClose,
  onDismiss,
  children,
  maxHeightPercent = 94,
  snapHeight,
  header,
  footer,
  centered = false,
  scrollable = true,
  maxWidth,
  hideHandle = false,
}: {
  title: string;
  visible: boolean;
  onClose: () => void;
  onDismiss?: () => void;
  children: React.ReactNode;
  maxHeightPercent?: number;
  snapHeight?: number;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  centered?: boolean;
  scrollable?: boolean;
  maxWidth?: number;
  hideHandle?: boolean;
}) {
  const { semanticColors: colors, resolvedAppearance, tokens } = useTheme();
  const { enabled: glassEnabled } = useGlass();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [fadeProgress] = useState(() => new Animated.Value(centered ? 0 : 1));
  const fadeClosing = React.useRef(false);
  const sheetRef = React.useRef<BottomSheetModal>(null);
  const hasPresentedRef = React.useRef(false);
  const hasOpenedRef = React.useRef(false);
  const dismissRequestedRef = React.useRef(false);
  const hasFocusedRef = React.useRef(false);
  const visibleRef = React.useRef(visible);
  const sheetId = React.useId();
  React.useLayoutEffect(() => {
    visibleRef.current = visible;
    setSheetVisibility(sheetId, visible);
    setSheetLabel(sheetId, title);
  }, [sheetId, title, visible]);
  const dialogRef = React.useRef<View>(null);
  const returnFocusRef = React.useRef<HTMLElement | null>(null);
  const scrollLockRef = React.useRef(false);
  const isRegisteredRef = React.useRef(false);
  const centeredNative = centered && Platform.OS !== "web";
  const safeBottom = centered ? 0 : insets.bottom;
  const capPercent = Math.max(35, Math.min(94, maxHeightPercent));
  const centeredHeight = Math.min(
    Math.max(240, snapHeight ?? 620),
    ((height - insets.top - insets.bottom) * capPercent) / 100,
  );
  const snapPoints = React.useMemo(
    () =>
      centered
        ? [centeredHeight]
        : snapHeight === undefined
          ? [`${capPercent}%`]
          : [
              Math.min(
                Math.max(240, snapHeight),
                Math.max(
                  240,
                  ((height - insets.top - insets.bottom) * capPercent) / 100,
                ),
              ),
            ],
    [
      capPercent,
      height,
      insets.top,
      insets.bottom,
      snapHeight,
      centered,
      centeredHeight,
    ],
  );
  const animationConfigs = useBottomSheetSpringConfigs({
    ...tokens.motion.sheetSpring,
  });
  const maxContentHeight = Math.max(
    240,
    (height - insets.top - insets.bottom) * (capPercent / 100),
  );
  // BottomSheet positions its container absolutely with left/right = 0.
  // Flex alignment cannot center that container once its width is capped;
  // the library also overrides left/right, so inset it with equal margins.
  const sheetWidth = Math.min(
    width - (centered ? insets.left + insets.right + 24 : 0),
    maxWidth ?? tokens.layout.contentMaxWidth,
  );
  const modalStyle = {
    marginHorizontal: (width - sheetWidth) / 2,
  };
  const topOverlay = useTopOverlay(sheetId);
  const focusDialog = useCallback(() => {
    if (isTopActiveSheet(sheetId)) focusOverlay(dialogRef, "Close");
  }, [sheetId]);
  const dialogContainerComponent = useMemo(() => {
    function SheetDialogContainer({
      children: content,
    }: React.PropsWithChildren) {
      const presented = React.useSyncExternalStore(
        subscribeToSheetStack,
        () => isTopActiveSheet(sheetId),
        () => false,
      );
      const dialogTitle = React.useSyncExternalStore(
        subscribeToSheetStack,
        () => getOverlayTitle(sheetId),
        () => "",
      );
      return (
        <Animated.View
          ref={dialogRef}
          accessible={Platform.OS === "web"}
          role="dialog"
          accessibilityLabel={dialogTitle}
          accessibilityViewIsModal={presented}
          accessibilityElementsHidden={!presented}
          importantForAccessibility={presented ? "yes" : "no-hide-descendants"}
          aria-modal={Platform.OS === "web" ? presented : undefined}
          aria-hidden={!presented}
          testID="shared-sheet-dialog"
          tabIndex={-1}
          pointerEvents="box-none"
          style={[
            StyleSheet.absoluteFill,
            centered ? { opacity: fadeProgress } : null,
          ]}
        >
          {content}
        </Animated.View>
      );
    }
    SheetDialogContainer.displayName = "SheetDialogContainer";
    return SheetDialogContainer;
  }, [sheetId, centered, fadeProgress]);
  const releaseWebScrollLock = useCallback(() => {
    if (!scrollLockRef.current) return;
    scrollLockRef.current = false;
    unlockWebSheetScroll();
  }, []);
  const releaseActiveSheet = useCallback(() => {
    isRegisteredRef.current = false;
    unregisterActiveSheet(sheetId);
  }, [sheetId]);
  const requestDismiss = useCallback(() => {
    if (!hasOpenedRef.current) {
      dismissRequestedRef.current = true;
      return;
    }
    dismissRequestedRef.current = false;
    if (!centered) {
      sheetRef.current?.dismiss();
      return;
    }
    if (fadeClosing.current) return;
    fadeClosing.current = true;
    Animated.timing(fadeProgress, {
      toValue: 0,
      duration: reducedMotion ? 0 : 120,
      useNativeDriver: Platform.OS !== "web",
    }).start(({ finished }) => {
      if (finished) sheetRef.current?.dismiss();
    });
  }, [centered, fadeProgress, reducedMotion]);
  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <View style={StyleSheet.absoluteFill}>
        {glassEnabled && Platform.OS !== "android" && <BlurView
          intensity={32}
          tint={resolvedAppearance === "dark" ? "dark" : "light"}
          style={StyleSheet.absoluteFill}
        />}
        <BottomSheetBackdrop
          {...props}
          appearsOnIndex={0}
          disappearsOnIndex={-1}
          pressBehavior="none"
          onPress={requestDismiss}
          opacity={1}
          style={[props.style, { backgroundColor: colors.scrim }]}
          accessibilityRole="button"
          accessibilityLabel="Dismiss sheet"
        />
      </View>
    ),
    [colors.scrim, glassEnabled, requestDismiss, resolvedAppearance],
  );
  const renderFooter = useCallback(
    (props: BottomSheetFooterProps) =>
      footer ? (
        <BottomSheetFooter
          {...props}
          bottomInset={0}
          style={{
            borderTopWidth: 1,
            borderTopColor: colors.border,
            overflow: "hidden",
            ...(centered
              ? {
                  borderBottomLeftRadius: tokens.radius.sheet,
                  borderBottomRightRadius: tokens.radius.sheet,
                }
              : {}),
          }}
        >
          <GlassBar style={{
            paddingHorizontal: tokens.space.md,
            paddingTop: tokens.space.sm,
            paddingBottom: tokens.space.sm + safeBottom,
          }}>
            {footer}
          </GlassBar>
        </BottomSheetFooter>
      ) : null,
    [
      colors.border,
      centered,
      safeBottom,
      tokens.radius.sheet,
      footer,
      tokens.space.md,
      tokens.space.sm,
    ],
  );

  React.useEffect(() => {
    if (visible) {
      if (!isRegisteredRef.current) {
        registerActiveSheet(sheetId);
        isRegisteredRef.current = true;
      }
      if (Platform.OS === "web" && typeof document !== "undefined") {
        if (!scrollLockRef.current) {
          returnFocusRef.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null;
          lockWebSheetScroll();
          scrollLockRef.current = true;
        }
      }
      if (centered && !hasPresentedRef.current) {
        fadeClosing.current = false;
        fadeProgress.setValue(reducedMotion ? 1 : 0);
      }
      hasPresentedRef.current = true;
      sheetRef.current?.present();
    } else if (hasPresentedRef.current) {
      requestDismiss();
    }
  }, [requestDismiss, sheetId, visible, centered, fadeProgress, reducedMotion]);

  useOverlayKeyboardFocus(
    dialogRef,
    visible && topOverlay,
    requestDismiss,
    focusDialog,
  );

  React.useEffect(
    () => () => {
      fadeProgress.stopAnimation();
      releaseWebScrollLock();
      releaseActiveSheet();
    },
    [releaseActiveSheet, releaseWebScrollLock, fadeProgress],
  );

  React.useEffect(() => {
    if (!visible || !topOverlay || Platform.OS !== "android") return;
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        requestDismiss();
        return true;
      },
    );
    return () => subscription.remove();
  }, [visible, topOverlay, requestDismiss]);

  const SheetContent = scrollable ? BottomSheetScrollView : BottomSheetView;

  return (
    <BottomSheetModal
      ref={sheetRef}
      containerComponent={dialogContainerComponent}
      accessible={false}
      accessibilityRole={null}
      accessibilityLabel={null}
      index={0}
      snapPoints={snapPoints}
      maxDynamicContentSize={maxContentHeight}
      enableDynamicSizing={!centered && snapHeight === undefined}
      detached={centered}
      enablePanDownToClose={!centeredNative}
      enableContentPanningGesture={Platform.OS !== "web" && !centeredNative}
      enableHandlePanningGesture={!centeredNative}
      enableBlurKeyboardOnGesture
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      stackBehavior="push"
      topInset={insets.top}
      bottomInset={
        centered
          ? insets.bottom +
            (height - insets.top - insets.bottom - centeredHeight) / 2
          : 0
      }
      overrideReduceMotion={
        centered ? ReduceMotion.Always : ReduceMotion.System
      }
      animationConfigs={animationConfigs}
      backdropComponent={renderBackdrop}
      handleComponent={hideHandle ? null : undefined}
      footerComponent={footer ? renderFooter : undefined}
      style={modalStyle}
      backgroundStyle={
        Platform.OS !== "web"
          ? sheetSurface(colors.bg, tokens.radius.sheet, centered)
          : {
              backgroundColor: colors.bg,
              borderTopLeftRadius: tokens.radius.sheet,
              borderTopRightRadius: tokens.radius.sheet,
              ...(centered
                ? {
                    borderBottomLeftRadius: tokens.radius.sheet,
                    borderBottomRightRadius: tokens.radius.sheet,
                  }
                : {}),
            }
      }
      handleIndicatorStyle={{
        backgroundColor: colors.textSecondary,
        width: tokens.space.xxl,
      }}
      onChange={(index) => {
        if (index < 0) return;
        const firstOpen = !hasOpenedRef.current;
        hasOpenedRef.current = true;
        if (dismissRequestedRef.current) {
          dismissRequestedRef.current = false;
          requestDismiss();
          return;
        }
        if (firstOpen && centered) {
          Animated.timing(fadeProgress, {
            toValue: 1,
            duration: reducedMotion ? 0 : 180,
            useNativeDriver: Platform.OS !== "web",
          }).start();
        }
        if (hasFocusedRef.current) return;
        hasFocusedRef.current = true;
        requestAnimationFrame(focusDialog);
      }}
      onDismiss={() => {
        hasPresentedRef.current = false;
        fadeClosing.current = false;
        hasOpenedRef.current = false;
        dismissRequestedRef.current = false;
        hasFocusedRef.current = false;
        releaseActiveSheet();
        releaseWebScrollLock();
        const returnFocus = returnFocusRef.current;
        returnFocusRef.current = null;
        if (
          returnFocus?.isConnected &&
          !returnFocus.closest('[aria-hidden="true"]')
        ) {
          returnFocus.focus({ preventScroll: true });
        }
        if (visibleRef.current) onClose();
        onDismiss?.();
      }}
    >
      <SheetContent
        {...(scrollable
          ? {
              keyboardShouldPersistTaps: "handled" as const,
              style: centered
                ? {
                    flexShrink: 1,
                    ...(Platform.OS === "web"
                      ? {
                          scrollbarWidth: "thin",
                          scrollbarColor: `${colors.border} transparent`,
                        }
                      : {}),
                  }
                : undefined,
              nestedScrollEnabled: true,
              enableFooterMarginAdjustment: !!footer,
              stickyHeaderIndices: [0],
              contentContainerStyle: {
                paddingBottom: tokens.space.xxl + (footer ? 0 : safeBottom),
              },
            }
          : {
              style: {
                paddingBottom: tokens.space.xxl + (footer ? 0 : safeBottom),
              },
            })}
      >
        <View style={{
          backgroundColor: colors.bg,
          ...(hideHandle && centered ? {
            borderTopLeftRadius: tokens.radius.sheet,
            borderTopRightRadius: tokens.radius.sheet,
            overflow: "hidden",
          } : {}),
        }}>
          <View
            style={{
              minHeight: tokens.layout.minTapTarget + tokens.space.md,
              paddingHorizontal: tokens.space.md,
              paddingTop: tokens.space.xs,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: tokens.space.sm,
              backgroundColor: colors.bg,
            }}
          >
            <Text
              accessibilityRole="header"
              style={{
                ...tokens.type.title,
                color: colors.textPrimary,
                flex: 1,
                fontWeight: tokens.type.weight.semibold,
              }}
            >
              {title}
            </Text>
            <IconButton label="Close" onPress={requestDismiss}>
              <X color={colors.textPrimary} />
            </IconButton>
          </View>
          {header && (
            <View style={{ gap: tokens.space.sm, paddingHorizontal: tokens.space.md, paddingBottom: tokens.space.sm }}>
              {header}
            </View>
          )}
        </View>
        <View
          style={{
            paddingHorizontal: tokens.space.md,
            paddingTop: tokens.space.xs,
            gap: tokens.space.md,
          }}
        >
          {children}
        </View>
      </SheetContent>
    </BottomSheetModal>
  );
}
export function Screen({
  title,
  eyebrow,
  children,
  scroll = true,
  compactHeader = false,
  compactTitleStart = false,
  expandedTitleLines = 2,
  iconOnlyBack = false,
  scrollRequest,
  scrollPositionRef,
  create: _create = true,
  footer,
  headerAction,
  scrollStateKey,
  immersive = false,
}: {
  title: string;
  eyebrow: string;
  children: React.ReactNode;
  /** Set false when children own their scrolling, such as a virtualized list. */
  scroll?: boolean;
  /** Use a compact single-row back/title/action header on focused screens. */
  compactHeader?: boolean;
  compactTitleStart?: boolean;
  expandedTitleLines?: number;
  iconOnlyBack?: boolean;
  scrollRequest?: { y: number; sequence: number };
  scrollPositionRef?: React.MutableRefObject<number>;
  create?: boolean;
  footer?: React.ReactNode;
  headerAction?: React.ReactNode;
  showDemoNotice?: boolean;
  /** Preserve independent scroll positions for in-page sections such as Profile tabs. */
  scrollStateKey?: string;
  /** Explicit full-screen media only; restores the status bar when focus leaves. */
  immersive?: boolean;
}) {
  const { styles, colors, tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const { error, refresh } = useBeacon();
  const segments = useSegments();
  const inTabs = segments[0] === "(tabs)";
  const scrollTarget = React.useRef<View>(null);
  const barTarget = scroll && !inTabs ? scrollTarget : undefined;
  // Android scrolls focused inputs into the viewport. Reserve the action bar
  // in layout so the last part of that viewport stays above the keyboard.
  const overlayFooter = scroll && Platform.OS !== "android";
  const [footerHeight, setFooterHeight] = useState(0);
  const back = !inTabs;
  const scrollY = useMemo(() => new Animated.Value(0), []);
  const scrollRef = React.useRef<ScrollView>(null);
  const scrollPositions = React.useRef(new Map<string, number>());
  const activeScrollKey = React.useRef(scrollStateKey);
  React.useLayoutEffect(() => {
    activeScrollKey.current = scrollStateKey;
    if (scrollStateKey == null) return;
    const position = scrollPositions.current.get(scrollStateKey) ?? 0;
    const timer = setTimeout(
      () => scrollRef.current?.scrollTo({ y: position, animated: false }),
      0,
    );
    return () => clearTimeout(timer);
  }, [scrollStateKey]);
  const titleAtTopRef = React.useRef(true);
  const handleScreenScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offset = event.nativeEvent.contentOffset.y;
      if (scrollPositionRef) scrollPositionRef.current = offset;
      if (activeScrollKey.current != null)
        scrollPositions.current.set(activeScrollKey.current, offset);
      titleAtTopRef.current = offset <= 0.5;
      scrollY.setValue(offset);
    },
    [scrollY, scrollPositionRef],
  );
  const reducedMotion = useReducedMotion();
  React.useEffect(() => {
    if (scrollRequest)
      scrollRef.current?.scrollTo({
        y: Math.max(0, scrollRequest.y - 12),
        animated: !reducedMotion,
      });
  }, [scrollRequest, reducedMotion]);
  const [measuredTitleHeight, setMeasuredTitleHeight] = useState<number>(
    tokens.type.display.lineHeight * fontScale,
  );
  const collapse = scrollY.interpolate({
    inputRange: [0, tokens.space.xxxl + tokens.space.md],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const titleBlockHeight =
    measuredTitleHeight +
    (eyebrow
      ? tokens.type.caption.lineHeight *
          Math.min(fontScale, tokens.type.denseMaxMultiplier) +
        tokens.space.xxs
      : 0);
  const narrowHeader = width < 480;
  const compactTitleScale = Math.min(fontScale, tokens.type.denseMaxMultiplier);
  const compactHeaderHeight =
    (iconOnlyBack && fontScale > 1.2
      ? tokens.layout.minTapTarget + tokens.space.sm
      : 0) +
    tokens.space.xs +
    Math.max(
      tokens.layout.minTapTarget,
      (narrowHeader ? 44 : tokens.type.title.lineHeight) * compactTitleScale,
    ) +
    tokens.space.xs;
  const expandedHeight = back
    ? tokens.space.xs +
      tokens.layout.minTapTarget +
      tokens.space.xs +
      titleBlockHeight +
      tokens.space.sm
    : tokens.space.md + titleBlockHeight + tokens.space.sm;
  const collapsedHeight = back
    ? tokens.space.xs +
      tokens.layout.minTapTarget +
      tokens.space.xs +
      tokens.type.title.lineHeight * fontScale +
      tokens.space.sm
    : tokens.space.md +
      tokens.type.title.lineHeight * fontScale +
      tokens.space.sm;
  const headerHeight = reducedMotion
    ? expandedHeight
    : collapse.interpolate({
        inputRange: [0, 1],
        outputRange: [expandedHeight, collapsedHeight],
      });
  const visibleHeaderHeight = compactHeader
    ? compactHeaderHeight
    : headerHeight;
  const titleFontSize = reducedMotion
    ? tokens.type.display.fontSize
    : collapse.interpolate({
        inputRange: [0, 1],
        outputRange: [tokens.type.display.fontSize, tokens.type.title.fontSize],
      });
  const titleLineHeight = reducedMotion
    ? tokens.type.display.lineHeight
    : collapse.interpolate({
        inputRange: [0, 1],
        outputRange: [
          tokens.type.display.lineHeight,
          tokens.type.title.lineHeight,
        ],
      });
  const maxContentWidth =
    Platform.OS === "web" || width >= tokens.layout.tabletBreakpoint
      ? tokens.layout.contentMaxWidth
      : undefined;
  const bottomContentPadding = inTabs
    ? tabBarClearance(insets.bottom) + tokens.layout.scrollClearance
    : tokens.space.xxl + insets.bottom;
  const action = headerAction ?? (inTabs ? <InboxButton /> : null);
  const [headerBackWidth, setHeaderBackWidth] = useState(0);
  const [headerActionWidth, setHeaderActionWidth] = useState(0);
  const stackHeaderAction = iconOnlyBack && fontScale > 1.2;
  const headerSideWidth = Math.max(
    back ? headerBackWidth : 0,
    action && !stackHeaderAction ? headerActionWidth : 0,
  );
  const alignCompactTitleStart =
    narrowHeader && (
      compactTitleStart ||
      (!back && !!action &&
        width - 2 * (tokens.layout.screenGutter + headerSideWidth + tokens.space.sm) < 120)
    );
  const compactTitleLeft = alignCompactTitleStart
    ? (back ? headerBackWidth + tokens.space.sm : 0)
    : headerSideWidth + tokens.space.sm;
  const compactTitleRight = alignCompactTitleStart
    ? (action && !stackHeaderAction ? headerActionWidth + tokens.space.sm : 0)
    : headerSideWidth + tokens.space.sm;

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      {immersive && <ImmersiveStatusBar />}
      <View style={{ flex: 1 }}>
        {scroll ? (
          <GlassContent target={barTarget}>
          <Animated.ScrollView
            ref={scrollRef}
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            onScroll={handleScreenScroll}
            scrollEventThrottle={16}
            contentContainerStyle={[
              styles.content,
              {
                maxWidth: maxContentWidth,
                paddingTop:
                  (compactHeader ? compactHeaderHeight : expandedHeight) +
                  tokens.space.sm,
                paddingBottom: footer ? (overlayFooter ? footerHeight : 0) + tokens.space.md : bottomContentPadding,
                gap: footer ? tokens.space.sm : tokens.space.md,
              },
            ]}
          >
            {!!error && (
              <Card>
                <Text
                  style={styles.error}
                  maxFontSizeMultiplier={tokens.type.denseMaxMultiplier}
                >
                  Could not refresh. Protected data has been cleared. {error}
                </Text>
                <Action title="Try again" run={refresh} />
              </Card>
            )}
            {children}
          </Animated.ScrollView>
          </GlassContent>
        ) : (
          <View
            style={[
              styles.content,
              {
                flex: 1,
                minHeight: 0,
                maxWidth: maxContentWidth,
                paddingTop:
                  (compactHeader ? compactHeaderHeight : expandedHeight) +
                  tokens.space.sm,
                paddingBottom: bottomContentPadding,
                gap: footer ? tokens.space.sm : tokens.space.md,
              },
            ]}
          >
            {!!error && (
              <Card>
                <Text
                  style={styles.error}
                  maxFontSizeMultiplier={tokens.type.denseMaxMultiplier}
                >
                  Could not refresh. Protected data has been cleared. {error}
                </Text>
                <Action title="Try again" run={refresh} />
              </Card>
            )}
            {children}
          </View>
        )}
        <GlassBar
          testID="screen-glass-header"
          target={barTarget}
          style={{
            position: "absolute",
            top: 0,
            left: compactHeader ? 8 : 0,
            right: compactHeader ? 8 : 0,
            zIndex: 1,
            borderRadius: compactHeader ? 16 : 0,
            borderBottomWidth: compactHeader ? 0 : StyleSheet.hairlineWidth,
            borderBottomColor: colors.line,
            boxShadow: compactHeader ? "0 2px 9px rgba(0,0,0,0.09)" : undefined,
          }}
        >
          <Animated.View
            style={{
              height: visibleHeaderHeight,
              width: "100%",
              maxWidth: maxContentWidth,
              alignSelf: "center",
              paddingHorizontal: compactHeader ? tokens.layout.screenGutter - 8 : tokens.layout.screenGutter,
              paddingTop: compactHeader
                ? tokens.space.xs
                : back
                  ? tokens.space.sm
                  : tokens.space.md,
              paddingBottom: compactHeader ? tokens.space.xs : tokens.space.sm,
              overflow: "hidden",
              justifyContent: compactHeader ? "center" : "flex-end",
            }}
          >
            {compactHeader ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.space.sm,
                  flexWrap: stackHeaderAction ? "wrap" : "nowrap",
                  minHeight: tokens.layout.minTapTarget,
                }}
              >
                {back ? (
                  <View
                    style={{ position: "absolute", left: 0, top: 0, zIndex: 1 }}
                    onLayout={(event) =>
                      setHeaderBackWidth(event.nativeEvent.layout.width)
                    }
                  >
                    <BackButton iconOnly={iconOnlyBack || narrowHeader} />
                  </View>
                ) : null}
                <Text
                  accessibilityRole="header"
                  numberOfLines={narrowHeader ? 2 : 1}
                  maxFontSizeMultiplier={tokens.type.denseMaxMultiplier}
                  style={[
                    styles.title,
                    {
                      flex: 1,
                      minWidth: 0,
                      textAlign: alignCompactTitleStart ? "left" : "center",
                      marginLeft: compactTitleLeft,
                      marginRight: compactTitleRight,
                      fontSize: narrowHeader ? 18 : tokens.type.title.fontSize,
                      lineHeight:
                        (narrowHeader ? 22 : tokens.type.title.lineHeight) *
                        compactTitleScale,
                    },
                  ]}
                >
                  {title}
                </Text>
                {action && !stackHeaderAction ? (
                  <View
                    style={{
                      position: "absolute",
                      right: 0,
                      top: 0,
                      zIndex: 1,
                      minHeight: tokens.layout.minTapTarget,
                      justifyContent: "center",
                    }}
                    onLayout={(event) =>
                      setHeaderActionWidth(event.nativeEvent.layout.width)
                    }
                  >
                    {action}
                  </View>
                ) : null}
                {stackHeaderAction ? (
                  <View style={{ width: "100%", alignItems: "flex-end" }}>
                    {action}
                  </View>
                ) : null}
              </View>
            ) : back ? (
              <View
                style={{
                  position: "absolute",
                  top: tokens.space.xs,
                  left: tokens.layout.screenGutter,
                  right: tokens.layout.screenGutter,
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <BackButton />
                {action}
              </View>
            ) : null}
            {!compactHeader ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "flex-end",
                  justifyContent: "space-between",
                  gap: tokens.space.sm,
                }}
              >
                <Animated.View
                  style={{
                    flex: 1,
                    gap: tokens.space.xxs,
                    minWidth: 0,
                  }}
                >
                  {!!eyebrow && (
                    <Animated.Text
                      maxFontSizeMultiplier={tokens.type.denseMaxMultiplier}
                      style={[
                        styles.label,
                        {
                          opacity: collapse.interpolate({
                            inputRange: [0, 0.65, 1],
                            outputRange: [1, 0.2, 0],
                          }),
                        },
                      ]}
                    >
                      {eyebrow}
                    </Animated.Text>
                  )}
                  <Animated.Text
                    accessibilityRole="header"
                    onLayout={(event) => {
                      if (
                        !titleAtTopRef.current ||
                        event.nativeEvent.layout.height <
                          tokens.type.display.lineHeight * fontScale * 0.9
                      ) {
                        return;
                      }
                      const nextHeight = event.nativeEvent.layout.height;
                      setMeasuredTitleHeight((current) =>
                        Math.abs(current - nextHeight) > 0.5
                          ? nextHeight
                          : current,
                      );
                    }}
                    style={[
                      styles.title,
                      {
                        fontSize: titleFontSize,
                        lineHeight: titleLineHeight,
                      },
                    ]}
                    numberOfLines={expandedTitleLines}
                  >
                    {title}
                  </Animated.Text>
                </Animated.View>
                {!back ? action : null}
              </View>
            ) : null}
          </Animated.View>
        </GlassBar>
        {footer ? (
          <SafeAreaView
            edges={["bottom"]}
            onLayout={overlayFooter ? event => setFooterHeight(event.nativeEvent.layout.height) : undefined}
            pointerEvents="box-none"
            style={[
              { zIndex: 2, paddingHorizontal: 8, paddingBottom: 6 },
              overlayFooter && { position: "absolute", left: 0, right: 0, bottom: 0 },
            ]}
          >
            <GlassBar
              target={overlayFooter ? barTarget : undefined}
              testID="screen-glass-footer"
              style={[
                styles.content,
                {
                  maxWidth: maxContentWidth,
                  borderRadius: 20,
                  paddingHorizontal: tokens.layout.screenGutter - 8,
                  paddingTop: tokens.space.sm,
                  paddingBottom: tokens.space.sm,
                  boxShadow: "0 3px 12px rgba(0,0,0,0.16)",
                },
              ]}
            >
              {footer}
            </GlassBar>
          </SafeAreaView>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
export function AudiencePicker({
  value,
  id,
  onChange,
  triggerLabel,
  inline = false,
}: {
  triggerLabel?: string;
  inline?: boolean;
  value: Audience;
  id: string | null;
  onChange: (value: Audience, id: string | null) => void;
}) {
  const { data, userId } = useBeacon();
  const { colors, styles } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(8);
  const groups: {
    audience: Audience;
    id: string;
    name: string;
    kind: string;
  }[] = [
    ...data.lists
      .filter((x) => x.owner_id === userId)
      .map((x) => ({
        audience: "list" as const,
        id: x.id,
        name: x.name,
        kind: "Private List",
      })),
    ...data.squads
      .filter((x) =>
        data.squad_members.some(
          (m) => m.squad_id === x.id && m.user_id === userId,
        ),
      )
      .map((x) => ({
        audience: "squad" as const,
        id: x.id,
        name: x.name,
        kind: "Squad",
      })),
    ...data.organizations
      .filter(
        (x) =>
          !x.archived_at &&
          (x.owner_id === userId ||
            data.organization_members.some(
              (m) =>
                m.organization_id === x.id &&
                m.user_id === userId &&
                m.status === "active",
            )) &&
          !data.organization_bans.some(
            (b) => b.organization_id === x.id && b.user_id === userId,
          ),
      )
      .map((x) => ({
        audience: "organization" as const,
        id: x.id,
        name: x.name,
        kind: "Network",
      })),
  ];
  const selected =
    value === "friends"
      ? "Friends"
      : value === "private"
        ? "Only me"
        : groups.find((g) => g.audience === value && g.id === id)?.name;
  const choices = [
    {
      audience: "friends" as Audience,
      id: null,
      name: "Friends",
      kind: "Accepted friends",
    },
    {
      audience: "private" as Audience,
      id: null,
      name: "Only me",
      kind: "Private to you",
    },
    ...groups,
  ].filter((g) =>
    (g.name + " " + g.kind).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const content = (
    <View style={{ gap: 6 }}>
      <Field
        label="Search audiences"
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          setLimit(8);
        }}
        placeholder="Find an audience"
      />
      {choices.slice(0, inline ? limit : choices.length).map((g) => {
        const chosen = value === g.audience && (g.id === null || id === g.id);
        return (
          <SocialChoiceRow
            key={String(g.audience) + ":" + String(g.id)}
            label={g.name}
            accessibilityLabel={g.name + " \u00b7 " + g.kind}
            detail={g.audience === "friends"
              ? "All accepted friends"
              : g.audience === "list" ? "Everyone in this private list" : g.kind}
            multiple={false}
            showAddIndicator={false}
            selected={chosen}
            icon={
              g.audience === "list" ? (
                <ListChecks size={20} color={chosen ? colors.primary : colors.muted} />
              ) : g.audience === "squad" ? (
                <UsersRound size={20} color={chosen ? colors.primary : colors.muted} />
              ) : g.audience === "organization" ? (
                <Network size={20} color={chosen ? colors.primary : colors.muted} />
              ) : g.audience === "private" ? (
                <Lock size={20} color={colors.muted} />
              ) : (
                <Users size={20} color={colors.muted} />
              )
            }
            onPress={() => {
              onChange(g.audience, g.id);
              setOpen(false);
            }}
          />
        );
      })}
      {!choices.length && <Txt muted>No matching audiences.</Txt>}
      {inline && choices.length > limit ? (
        <Button
          compact
          secondary
          title="Show more audiences"
          onPress={() => setLimit(limit + 6)}
        />
      ) : null}
    </View>
  );
  if (inline) return content;
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={triggerLabel ?? "Choose audience"}
        onPress={() => setOpen(true)}
        style={{
          minHeight: 48,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingVertical: 8,
        }}
      >
        {triggerLabel ? <Users size={18} color={colors.muted} /> : <Text style={{ color: colors.green, fontSize: 20 }}>＋</Text>}
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.body}>
            {triggerLabel ?? selected ?? "Choose audience"}
          </Text>
          {!triggerLabel && <Text style={styles.muted}>
            {selected ? "Audience · Change" : "Choose one audience"}
          </Text>}
        </View>
      </Pressable>
      <Sheet
        title="Choose audience"
        visible={open}
        onClose={() => setOpen(false)}
      >
        <Txt muted>
          Choose one audience. Invitations to individual friends are separate.
        </Txt>
        {content}
      </Sheet>
    </View>
  );
}
export function Loading() {
  const { styles, colors } = useTheme();

  return (
    <View
      style={[
        styles.screen,
        { alignItems: "center", justifyContent: "center" },
      ]}
    >
      <ActivityIndicator color={colors.green} />
      <Txt muted>Finding your people…</Txt>
    </View>
  );
}

export function BackButton({ iconOnly = false }: { iconOnly?: boolean }) {
  const { styles, colors, tokens } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={tokens.space.xs}
      onPress={() =>
        router.canGoBack() ? router.back() : router.replace("/(tabs)")
      }
      style={[
        styles.row,
        {
          minHeight: tokens.layout.minTapTarget,
          minWidth: iconOnly ? tokens.layout.minTapTarget : undefined,
          justifyContent: "center",
          alignSelf: "flex-start",
        },
      ]}
    >
      <ArrowLeft size={20} color={colors.ink} />
      {iconOnly ? null : <Txt>Back</Txt>}
    </Pressable>
  );
}

export function InboxButton({ showLabel = false }: { showLabel?: boolean } = {}) {
  const { semanticColors: colors, tokens } = useTheme();
  const { data, userId } = useBeacon();
  const params = useLocalSearchParams<{ inbox?: string }>();
  useFocusEffect(useCallback(() => {
    if (params.inbox === "yes") {
      router.setParams({ inbox: undefined });
      router.push("/responses");
    }
  }, [params.inbox]));
  const count = informationalNotices(data, userId).filter((notice) => !notice.read_at).length;
  const label = count ? `Notifications, ${count} unread updates` : "Notifications";
  const open = () => router.push({ pathname: "/responses", params: { section: "updates" } });
  const bell = (
    <View style={{ alignItems: "center", justifyContent: "center" }}>
      <Bell size={tokens.iconSize.md} color={colors.textPrimary} />
      {count > 0 && <View testID="notifications-badge" accessible={false} style={{ position: "absolute", top: -4, right: -7, borderRadius: tokens.radius.circle, backgroundColor: colors.accent, minWidth: 16, height: 16, alignItems: "center", justifyContent: "center", paddingHorizontal: 3 }}>
        <Text maxFontSizeMultiplier={tokens.type.denseMaxMultiplier} style={{ fontSize: 10, lineHeight: 12, color: colors.onAccent, fontWeight: tokens.type.weight.bold }}>{count > 99 ? "99+" : count}</Text>
      </View>}
    </View>
  );
  return showLabel
    ? <Button compact secondary title="Notifications" accessibilityLabel={label} icon={bell} onPress={open} />
    : <IconButton label={label} onPress={open}>{bell}</IconButton>;
}
