import { RowChevron } from "@/src/shared/RowChevron";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { ArrowRight, ArrowUpRight } from "lucide-react-native";
import { Postcard } from "@/src/shared/Postcard";
import Svg, {
  Circle,
  Path,
} from "react-native-svg";
import { useTheme } from "@/src/shared/ui";
import type { SocialEntityType, SocialRole } from "@/src/features/social/types";
import type { Profile, SquadIconKey } from "@/src/shared/types";
import { ProfileAvatar } from "@/src/features/profile/ProfileAvatar";
import { CommunityAvatar } from "./CommunityAvatar";

import { communityTypeLabel } from "@/src/features/social/communityPresentation";
export { communityTypeLabel };
export const communityRoleLabel = (role: SocialRole) =>
  role === "coowner" ? "Co-owner" : role[0].toUpperCase() + role.slice(1);

export const communityDirectoryTypes = [
  "squad",
  "space",
  "organization",
] as const;
const communityAccent = {
  organization: "Social",
  space: "Study",
  squad: "Fitness",
} as const;

const communityScenes = {
  organization: "park",
  space: "sunset",
  squad: "twilight",
} as const;

/** One identity for overviews, previews and drafts. No roster or fetch is required. */
export function CommunityCover({ type, name, iconKey, children, compact, tint }: {
  type: SocialEntityType;
  compact?: boolean;
  name?: string;
  iconKey?: SquadIconKey;
  tint?: string;
  children?: React.ReactNode;
}) {
  const { styles, semanticColors: colors } = useTheme();
  const title = name?.trim() || communityTypeLabel(type);
  if (!compact) return (
    <View style={{ gap: 6 }}>
      <View style={{
        minHeight: 140, padding: 14, borderRadius: 18, overflow: "hidden",
        backgroundColor: "#141831", justifyContent: "space-between", gap: 42,
      }}>
        <Postcard scene={communityScenes[type]} />
        {tint && <View pointerEvents="none" style={{ position: "absolute", inset: 0, backgroundColor: tint }} />}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start",
          backgroundColor: "#10152abc", borderRadius: 10, paddingRight: 8 }}>
          <CommunityAvatar type={type} iconKey={iconKey} size={30} />
          <Text style={{ fontWeight: "700", color: "#fff", letterSpacing: 1, fontSize: 11, textTransform: "uppercase" }}>
            {communityTypeLabel(type)}
          </Text>
        </View>
        <Text accessibilityRole="header" style={{ color: "#fff", fontWeight: "700", fontSize: 23, lineHeight: 28, letterSpacing: -0.6 }}>
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
  return (
    <View>
      <View style={{ height: 54, borderRadius: 14, overflow: "hidden", backgroundColor: colors.surface }}>
        <Postcard scene={communityScenes[type]} shade={false} />
        {tint && <View pointerEvents="none" style={{ position: "absolute", inset: 0, backgroundColor: tint }} />}
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, paddingLeft: 4, paddingTop: 10 }}>
        <View style={{ marginTop: -28, padding: 4, borderRadius: 19, backgroundColor: colors.bg }}>
          <CommunityAvatar type={type} iconKey={iconKey} size={40} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text accessibilityRole="header" style={[styles.h2, {
            fontSize: 17, lineHeight: 21, letterSpacing: -0.5,
          }]}>{title}</Text>
          {children}
        </View>
      </View>
    </View>
  );
}

export function CommunityArtwork({ type, compact = false, tint }: { type: SocialEntityType; compact?: boolean; tint?: string }) {
  const { tokens } = useTheme();
  const { color } = tokens.categories[communityAccent[type]];
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        width: compact ? "46%" : 190,
        opacity: compact ? 0.14 : 0.22,
        backgroundColor: tint,
      }}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 190 86"
        preserveAspectRatio="xMaxYMid slice"
      >
        {type === "organization" ? (
          <>
            <Path
              d="M30 72 79 33 115 63 159 18 188 42 M79 33 159 18 M115 63 183 83"
              fill="none"
              stroke={color}
            />
            <Circle cx="79" cy="33" r="6" fill={color} />
            <Circle cx="115" cy="63" r="4" fill={color} />
            <Circle cx="159" cy="18" r="7" fill={color} />
            <Circle cx="188" cy="42" r="4" fill={color} />
          </>
        ) : type === "space" ? (
          <>
            <Path
              d="M62 38 131 3 199 38 131 73Z M62 55 131 90 199 55 M62 21 131 -14 199 21"
              fill="none"
              stroke={color}
              strokeWidth={1.4}
            />
            <Path
              d="M101 38 131 23 160 38 131 53Z"
              fill={color}
              opacity={0.35}
            />
          </>
        ) : (
          <>
            {[18, 32, 46, 60].map((radius) => (
              <Circle
                key={radius}
                cx="143"
                cy="43"
                r={radius}
                stroke={color}
                fill="none"
              />
            ))}
            <Circle cx="143" cy="43" r="6" fill={color} />
            <Circle cx="112" cy="20" r="4" fill={color} />
            <Circle cx="181" cy="65" r="5" fill={color} />
          </>
        )}
      </Svg>
    </View>
  );
}

export function CommunitySectionHeading({
  title,
  count,
  onToggle,
}: {
  title: string;
  count?: number;
  onToggle?: () => void;
}) {
  const { styles, colors } = useTheme();
  return (
    <View style={[styles.between, { minHeight: 44, gap: 8 }]}>
      <View style={[styles.row, { flex: 1, minWidth: 0, gap: 6 }]}>
        <Text accessibilityRole="header" style={[styles.h2, { flexShrink: 1, letterSpacing: -0.35 }]}>
          {title}
        </Text>
        {count !== undefined && <Text style={styles.muted}>{count}</Text>}
      </View>
      {onToggle && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`See more ${title}`}
          onPress={onToggle}
          style={({ pressed }) => [
            styles.row,
            { minHeight: 44, gap: 4, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={[styles.label, { color: colors.green }]}>See all</Text>
          <ArrowRight size={15} color={colors.green} />
        </Pressable>
      )}
    </View>
  );
}

/** Members are optional and must already be authorized by the calling surface. */
export function CommunityCardDetails({
  type,
  name,
  description,
  memberCount,
  badge,
  context,
  members = [],
  iconKey,
  compact = false,
  preview = false,
}: {
  type: SocialEntityType;
  name: string;
  description?: string;
  memberCount: number;
  badge: string;
  context?: string;
  members?: Profile[];
  iconKey?: SquadIconKey;
  compact?: boolean;
  preview?: boolean;
}) {
  const { styles, colors, semanticColors } = useTheme();
  const memberLabel = `${memberCount.toLocaleString()} ${memberCount === 1 ? "member" : "members"}`;
  const summary = compact ? [communityTypeLabel(type), badge, memberLabel] : [memberLabel, badge];
  if (preview && type === "squad") return (
    <View style={{ minHeight: 117, padding: 13, gap: 20, justifyContent: "space-between", backgroundColor: "#141831" }}>
      <Postcard scene={communityScenes[type]} />
      <View style={styles.between}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8,
          backgroundColor: "#10152abc", borderRadius: 10, paddingRight: 8 }}>
          <CommunityAvatar type={type} iconKey={iconKey} size={28} />
          <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase" }}>
            {memberLabel}
          </Text>
        </View>
        <ArrowUpRight color="#fff" size={18} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 20, lineHeight: 24, letterSpacing: -0.5 }} numberOfLines={2}>{name}</Text>
          <Text style={{ color: "#e7ebff", fontSize: 12, lineHeight: 16 }} numberOfLines={1}>{badge}</Text>
        </View>
        <View style={{ flexDirection: "row" }}>
          {members.slice(0, 3).map((member, index) => (
            <View key={member.id} style={{ marginLeft: index ? -10 : 0, padding: 2, borderRadius: 18, backgroundColor: "#141831" }}>
              <ProfileAvatar profile={member} size={25} />
            </View>
          ))}
        </View>
      </View>
    </View>
  );
  if (preview) return (
    <View style={[styles.row, { gap: 9 }]}>
      <View style={{ width: 48, height: 48 }}>
        <View style={{ flex: 1, borderRadius: 13, overflow: "hidden" }}>
          <Postcard scene={communityScenes[type]} shade={false} />
        </View>
        <View style={{ position: "absolute", bottom: -3, right: -3, borderRadius: 9, padding: 2, backgroundColor: semanticColors.surface }}>
          <CommunityAvatar type={type} iconKey={iconKey} size={22} />
        </View>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={[styles.h2, { fontSize: 15, lineHeight: 19, letterSpacing: -0.2 }]} numberOfLines={2}>
          {name}
        </Text>
        <Text style={[styles.muted, { fontSize: 12, lineHeight: 17 }]}>{summary.filter(Boolean).join(" · ")}</Text>
      </View>
      {!!members.length && (
        <View style={styles.row}>
          {members.slice(0, 3).map((member, index) => (
            <View key={member.id} style={{
              marginLeft: index ? -12 : 0, padding: 1, borderRadius: 16, backgroundColor: semanticColors.surface,
            }}>
              <ProfileAvatar profile={member} size={24} />
            </View>
          ))}
        </View>
      )}
      <RowChevron color={colors.muted} />
    </View>
  );
  return (
    <View style={{ gap: 7 }}>
      <View style={[styles.row, { gap: 10 }]}>
        <CommunityAvatar type={type} iconKey={iconKey} size={compact ? 36 : 42} />
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text style={[styles.h2, { fontSize: 16, lineHeight: 20, letterSpacing: -0.3 }]} numberOfLines={2}>
            {name}
          </Text>
          <Text style={styles.muted}>{[...new Set(summary.filter(Boolean))].join(" · ")}</Text>
        </View>
        <RowChevron color={colors.muted} />
      </View>
      {!!description?.trim() && description.trim() !== name.trim() && (
        <Text style={styles.muted} numberOfLines={2}>{description.trim()}</Text>
      )}
      {!!context && context !== badge && (
        <Text style={styles.label} numberOfLines={2}>{context}</Text>
      )}
      {!!members.length && (
        <View style={[styles.row, { gap: 7 }]}>
          <View style={styles.row}>
            {members.slice(0, 3).map((member, index) => (
              <View key={member.id} style={{
                marginLeft: index ? -14 : 0, padding: 1, borderRadius: 14, backgroundColor: semanticColors.surface,
              }}>
                <ProfileAvatar profile={member} size={22} />
              </View>
            ))}
          </View>
          <Text style={[styles.muted, { flex: 1, fontSize: 12 }]} numberOfLines={1}>
            {members.map((member) => member.name).join(", ")}
          </Text>
        </View>
      )}
    </View>
  );
}

export interface CommunityCardProps {
  type: SocialEntityType;
  name: string;
  memberCount: number;
  role?: SocialRole | null;
  squadCount?: number;
  squadNames?: string[];
  onPress: () => void;
  compact?: boolean;
}

/** Only exact-membership-authorized names and counts belong in this member card. */
export function CommunityCard({
  type,
  name,
  memberCount,
  role,
  squadCount,
  squadNames = [],
  onPress,
  compact,
}: CommunityCardProps) {
  const { styles, colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${communityTypeLabel(type)} ${name}`}
      onPress={onPress}
      style={[styles.card, { gap: 9, padding: 12 }]}
    >
      <CommunityCover type={type} compact={compact} />
      <View style={styles.between}>
        <Text style={styles.label}>{communityTypeLabel(type)}</Text>
        {role ? (
          <Text style={[styles.label, { color: colors.green }]}>
            {communityRoleLabel(role)}
          </Text>
        ) : null}
      </View>
      <Text style={styles.h2} numberOfLines={2}>
        {name}
      </Text>
      <Text style={styles.muted}>
        {memberCount} {memberCount === 1 ? "member" : "members"}
      </Text>
      {squadCount !== undefined ? (
        <View
          style={{
            alignSelf: "flex-start",
            borderRadius: 16,
            backgroundColor: colors.lime,
            paddingVertical: 6,
            paddingHorizontal: 10,
          }}
        >
          <Text style={[styles.label, { color: colors.green }]}>
            {squadCount} {squadCount === 1 ? "Squad" : "Squads"} you belong to
          </Text>
        </View>
      ) : null}
      {squadNames.length ? (
        <Text style={styles.muted} numberOfLines={1}>
          {squadNames.join(" · ")}
        </Text>
      ) : null}
    </Pressable>
  );
}
