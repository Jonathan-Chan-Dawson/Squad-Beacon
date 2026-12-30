import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronDown, ChevronUp, ShieldCheck } from "lucide-react-native";
import type {
  Discoverability,
  InvitePolicy,
  JoinMode,
  SocialEntityType,
} from "./types";
import { Action, Txt, useTheme } from "@/src/shared/ui";
import { MotionPressable } from "@/src/shared/MotionPressable";

export type SocialPolicyValue = {
  discoverability: Discoverability;
  join_mode: JoinMode;
  invite_policy: InvitePolicy;
};

const discoverabilityOptions: readonly {
  value: Discoverability;
  label: string;
}[] = [
  { value: "public", label: "Public" },
  { value: "community", label: "Community" },
  { value: "private", label: "Private" },
];
const joinModeOptions: readonly { value: JoinMode; label: string }[] = [
  { value: "open", label: "Anyone can join" },
  { value: "request", label: "Request to join" },
  { value: "invite", label: "Invite only" },
];
const invitePolicyOptions: readonly { value: InvitePolicy; label: string }[] = [
  { value: "admins", label: "Admins" },
  { value: "elders", label: "Elders & admins" },
  { value: "members", label: "All members" },
];

const discoverabilityLabel = (value: Discoverability) =>
  discoverabilityOptions.find((item) => item.value === value)?.label ??
  "Private";
const joinModeLabel = (value: JoinMode) =>
  joinModeOptions.find((item) => item.value === value)?.label ?? "Invite only";
const invitePolicyLabel = (value: InvitePolicy) =>
  invitePolicyOptions.find((item) => item.value === value)?.label ?? "Admins";

function PolicyChoices<T extends string>({
  value,
  options,
  prefix,
  onChange,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  prefix: string;
  onChange: (value: T) => void;
}) {
  const { semanticColors: colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 3, padding: 3, borderRadius: 14, backgroundColor: colors.surfaceRaised }}>
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityLabel={`${prefix}: ${option.label}`}
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => ({
              flex: 1, minHeight: 44, justifyContent: "center", paddingVertical: 6,
              borderRadius: 11, backgroundColor: selected ? colors.accent : "transparent",
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text style={{
              color: selected ? colors.onAccent : colors.textSecondary,
              textAlign: "center", fontSize: 12, lineHeight: 16, fontWeight: "600",
            }}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SocialPolicyFields({
  value,
  onChange,
  collapsible = false,
}: {
  value: SocialPolicyValue;
  onChange: (value: SocialPolicyValue) => void;
  collapsible?: boolean;
}) {
  const { styles, colors } = useTheme();
  const [expanded, setExpanded] = useState(!collapsible);
  return (
    <View style={{ gap: 12 }}>
      {collapsible ? (
        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel="Access and joining settings"
          accessibilityState={{ expanded }}
          onPress={() => setExpanded((current) => !current)}
          style={[
            styles.row,
            {
              minHeight: 52,
              gap: 10,
              padding: 10,
              backgroundColor: colors.lime,
              borderRadius: 14,
            },
          ]}
        >
          <ShieldCheck size={19} color={colors.green} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.body, { fontWeight: "600" }]}>Access & joining</Text>
            <Text style={styles.muted}>
              {discoverabilityLabel(value.discoverability)} ·{" "}
              {joinModeLabel(value.join_mode)} ·{" "}
              {invitePolicyLabel(value.invite_policy)}
            </Text>
          </View>
          {expanded ? (
            <ChevronUp size={17} color={colors.muted} />
          ) : (
            <ChevronDown size={17} color={colors.muted} />
          )}
        </MotionPressable>
      ) : null}
      {expanded ? (
        <>
          <View style={{ gap: 5 }}>
            <Text style={styles.body}>Who can find this group?</Text>
            <Txt muted>
              {value.discoverability === "private" ? "Hidden from discovery." :
                value.discoverability === "community" ? "Only members of linked groups can discover it." :
                  "Anyone can discover this group."}
            </Txt>
            <PolicyChoices
              prefix="Discoverability"
              options={discoverabilityOptions}
              value={value.discoverability}
              onChange={(discoverability) =>
                onChange({ ...value, discoverability })
              }
            />
          </View>
          <View style={{ gap: 5 }}>
            <Text style={styles.body}>How do people join?</Text>
            <Txt muted>
              {value.join_mode === "request" ? "Admins review requests. Invited people can join directly." :
                value.join_mode === "invite" ? "People need an invitation to join." :
                  "People can join without approval."}
            </Txt>
            <PolicyChoices
              prefix="Join mode"
              options={joinModeOptions}
              value={value.join_mode}
              onChange={(join_mode) => onChange({ ...value, join_mode })}
            />
          </View>
          <View style={{ gap: 5 }}>
            <Text style={styles.body}>Who can send invites?</Text>
            <PolicyChoices
              prefix="Invite policy"
              options={invitePolicyOptions}
              value={value.invite_policy}
              onChange={(invite_policy) =>
                onChange({ ...value, invite_policy })
              }
            />
          </View>
        </>
      ) : null}
    </View>
  );
}

export function SocialPolicySettings({
  entityType,
  initial,
  onSave,
}: {
  entityType: SocialEntityType;
  initial: SocialPolicyValue;
  onSave: (value: SocialPolicyValue) => Promise<unknown>;
}) {
  const [value, setValue] = useState(initial);
  const label =
    entityType === "organization"
      ? "Network"
      : entityType === "space"
        ? "Organization"
        : "Squad";
  return (
    <View style={{ gap: 10 }}>
      <SocialPolicyFields value={value} onChange={setValue} />
      <Action title={`Save ${label} access`} run={() => onSave(value)} />
    </View>
  );
}
