import { RowChevron } from "@/src/shared/RowChevron";
import React from "react";
import type { LucideIcon } from "lucide-react-native";
import type { Profile } from "@/src/shared/types";
import { ProfileAvatar } from "@/src/features/profile/ProfileAvatar";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import {
  FileText,
  Palette,
  Users,
  Link2,
  Shield,
  Settings2,
} from "lucide-react-native";
import { MotionPressable } from "@/src/shared/MotionPressable";
import { useTheme } from "@/src/shared/ui";

/** The overview shows one strip. Full directories keep their own vertical lists. */
export function CommunityPreviewStrip({ children }: { children: React.ReactNode }) {
  const { width, fontScale } = useWindowDimensions();
  const items = React.Children.toArray(children);
  if (items.length < 2) return <>{items}</>;
  const cardWidth = Math.min(Math.max(236, width - 76), 304 * Math.max(1, fontScale));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, alignItems: "flex-start" }}>
      {items.map((item, index) => (
        <View key={React.isValidElement(item) ? item.key : index} style={{ width: cardWidth }}>
          {item}
        </View>
      ))}
    </ScrollView>
  );
}

/** Quiet secondary navigation with a full-size mobile touch target. */
export function ProfileLink({
  title,
  detail,
  icon,
  onPress,
  label,
  surface = false,
  preview,
}: {
  title: string;
  detail?: string;
  icon?: React.ReactNode;
  onPress: () => void;
  label?: string;
  surface?: boolean;
  preview?: React.ReactNode;
}) {
  const { styles, colors, semanticColors } = useTheme();
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      onPress={onPress}
      accessibilityHint={detail}
      style={({ pressed }) => ({
        minHeight: preview ? 56 : surface ? 62 : 48,
        flexDirection: "row",
        alignItems: "center",
        gap: 11,
        paddingVertical: preview ? 6 : 8,
        paddingHorizontal: surface ? 10 : 0,
        borderRadius: surface ? 16 : 0,
        backgroundColor: surface ? semanticColors.surface : "transparent",
        overflow: preview ? "hidden" : "visible",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {preview}
      {icon}
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text
          numberOfLines={2}
          style={[styles.body, surface && { fontWeight: "700", fontSize: 15, letterSpacing: -0.25 }]}
        >
          {title}
        </Text>
        {detail ? (
          <Text numberOfLines={preview ? 1 : 2} style={styles.muted}>
            {detail}
          </Text>
        ) : null}
      </View>
      <RowChevron color={colors.muted} />
    </MotionPressable>
  );
}

export function ProfileActions({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "stretch", gap: 7 }}>
      {children}
    </View>
  );
}

export function CommunityAction({ title, label, icon: Icon, primary, onPress }: {
  title: string;
  label?: string;
  icon: LucideIcon;
  primary?: boolean;
  onPress: () => void;
}) {
  const { semanticColors: colors } = useTheme();
  const ink = primary ? colors.onAccent : colors.accent;
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 46, flexGrow: 1, minWidth: 64, maxWidth: "100%",
        flexDirection: "row", alignItems: "center", justifyContent: "center",
        gap: 6, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 14,
        backgroundColor: primary ? colors.accent : colors.surfaceSelected, opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon size={17} color={ink} aria-hidden />
      <Text style={{ flexShrink: 1, color: ink, textAlign: "center", fontSize: 14, fontWeight: "700" }}>
        {title}
      </Text>
    </MotionPressable>
  );
}

/** Receives only profiles already visible in the member directory. */
export function CommunityMembersLink({ count, profiles, onPress }: {
  count: number;
  profiles: Profile[];
  onPress: () => void;
}) {
  const { styles, semanticColors: colors } = useTheme();
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel="Members"
      accessibilityHint={`${count.toLocaleString()} members`}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, opacity: pressed ? 0.7 : 1,
      })}
    >
      <View style={{ flexDirection: "row" }}>
        {profiles.map((profile, index) => (
          <View key={profile.id} style={{
            marginLeft: index ? -10 : 0, padding: 2, borderRadius: 22, backgroundColor: colors.background,
          }}>
            <ProfileAvatar profile={profile} size={30} />
          </View>
        ))}
      </View>
      <Text style={[styles.label, { flex: 1, minWidth: 0, textAlign: profiles.length ? "right" : "left", color: colors.accent }]}>
        Members · {count.toLocaleString()}
      </Text>
      <RowChevron color={colors.textSecondary} />
    </MotionPressable>
  );
}

/** Existing management destinations share the directory's quiet row hierarchy. */
export function CommunitySettingsRow({
  category,
  title,
  detail,
  onPress,
}: {
  category: string;
  title: string;
  detail?: string;
  onPress: () => void;
}) {
  const { semanticColors: colors } = useTheme();
  const Icon =
    category === "details"
      ? FileText
      : category === "appearance"
        ? Palette
        : category === "members"
          ? Users
          : category === "connections"
            ? Link2
            : category === "policy" || category === "access"
              ? Shield
              : Settings2;
  const descriptions: Record<string, string> = {
    details: "Name and description",
    appearance: "Community icon and style",
    members: "Members, roles and invitations",
    connections: "Link or manage groups",
    access: "Discovery, joining and invitations",
    policy: "Discovery, joining and invitations",
    actions: "Membership and advanced actions",
  };
  return (
    <View
      style={
        category === "actions"
          ? {
              paddingTop: 8,
              borderTopWidth: 1,
              borderTopColor: colors.border,
            }
          : undefined
      }
    >
      <ProfileLink
        surface
        title={title}
        detail={detail ?? descriptions[category]}
        icon={
          <View style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: colors.surfaceSelected }}>
            <Icon size={18} color={colors.accent} />
          </View>
        }
        onPress={onPress}
      />
    </View>
  );
}

export function ProfileSection({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const { styles } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <View style={[styles.between, { minHeight: 36, gap: 6 }]}>
        <Text accessibilityRole="header" style={[styles.h2, { flex: 1, minWidth: 0, letterSpacing: -0.3 }]}>
          {title}
        </Text>
        {action}
      </View>
      {children}
    </View>
  );
}
