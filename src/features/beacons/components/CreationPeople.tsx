import { ContextTip } from "@/src/features/onboarding/OnboardingUI";
import {
  SocialChoiceRow,
  SocialCategoryRail,
} from "@/src/shared/SocialChoiceRow";
import { Building2, Eye, UsersRound } from "lucide-react-native";
import React, { useState } from "react";
import { Pressable, Text, View, type TextInput } from "react-native";
import { AudiencePicker, Button, Field, Txt, useTheme } from "@/src/shared/ui";
import type { SocialEntityType } from "@/src/features/social/types";
import type { Audience } from "@/src/shared/types";
import type { BeaconControlValues } from "../controls";
import { CreationRow, CreationRowGroup, CreationRowIcon, CreationSwitch } from "./CreationControls";
import { CreationDisclosure } from "./CreationDisclosure";
import {
  communityTypeLabel,
  communityTypePlural,
} from "@/src/features/social/communityPresentation";
import { CreationPicker } from "./CreationPicker";
import { CommunityAvatar } from "@/src/features/people/components/CommunityAvatar";

export function CreationLink({
  title,
  onPress,
}: {
  title: string;
  onPress: () => void;
}) {
  const { styles, colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 4 }}
    >
      <Text
        style={[
          styles.body,
          { color: colors.ink, fontWeight: "600", fontSize: 13 },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}
function Choice({
  title,
  selected,
  onPress,
  detail,
  icon,
}: {
  title: string;
  selected: boolean;
  onPress: () => void;
  detail?: string;
  icon?: React.ReactNode;
}) {
  return (
    <SocialChoiceRow
      label={title}
      detail={detail}
      icon={icon}
      selected={selected}
      onPress={onPress}
      multiple={false}
      showAddIndicator={false}
    />
  );
}

export function CreationCapacity({
  value,
  onChange,
  inputRef,
}: {
  value: BeaconControlValues;
  onChange: (value: BeaconControlValues) => void;
  inputRef?: React.Ref<TextInput>;
}) {
  const { styles } = useTheme();
  const maximum = value.capacity_limit;
  const [editingMaximum, setEditingMaximum] = useState(false);
  const configured = maximum != null || editingMaximum;
  return (
    <View style={{ gap: 6 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <Text style={styles.label}>Maximum spots</Text>
        <CreationLink
          title={configured ? "Clear maximum" : "Set maximum"}
          onPress={() => {
            setEditingMaximum(!configured);
            onChange({ ...value, capacity_limit: configured ? null : 2 });
          }}
        />
      </View>
      {!configured ? (
        <Txt muted>Unlimited</Txt>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Button
            compact
            secondary
            title="−"
            accessibilityLabel="Decrease maximum spots"
            disabled={maximum == null || maximum <= 2}
            onPress={() =>
              onChange({
                ...value,
                capacity_limit: Math.max(2, (maximum ?? 2) - 1),
              })
            }
          />
          <View style={{ flex: 1 }}>
            <Field
              inputRef={inputRef}
              label="Maximum spots (2–500)"
              keyboardType="number-pad"
              value={maximum == null ? "" : String(maximum)}
              onFocus={() => setEditingMaximum(true)}
              onBlur={() => {
                if (maximum == null) setEditingMaximum(false);
              }}
              onChangeText={(text) =>
                /^\d*$/.test(text) &&
                onChange({
                  ...value,
                  capacity_limit: text ? Number(text) : null,
                })
              }
            />
          </View>
          <Button
            compact
            secondary
            title="+"
            accessibilityLabel="Increase maximum spots"
            disabled={maximum != null && maximum >= 500}
            onPress={() =>
              onChange({
                ...value,
                capacity_limit: Math.min(500, (maximum ?? 1) + 1),
              })
            }
          />
        </View>
      )}
      <CreationSwitch
        title="Enforce maximum"
        value={value.capacity_policy === "strict"}
        onChange={(strict) =>
          onChange({ ...value, capacity_policy: strict ? "strict" : "soft" })
        }
        detail="Stop new joins when full. The host counts toward the limit."
      />
    </View>
  );
}
export type CreationPeoplePanel =
  "none" | "visibility" | "community" | "joining" | "listing";
export type CreationCommunityChoice = {
  entity_type: SocialEntityType;
  entity_id: string;
  name: string;
  joined: boolean;
};
export function CreationPeople({
  audience,
  audienceId,
  audienceLabel,
  onAudience,
  invitations,
  community,
  communityDetails,
  communityChoices,
  selectedCommunity,
  onCommunity,
  approval,
  onApproval,
  controls,
  onControls,
  notice,
  capacityRef,
  review,
  listing,
  panel,
  onPanel,
}: {
  audience: Audience;
  audienceId: string | null;
  audienceLabel: string;
  onAudience: (value: Audience, id: string | null) => void;
  invitations: React.ReactNode;
  community?: string;
  communityDetails?: React.ReactNode;
  communityChoices: CreationCommunityChoice[];
  selectedCommunity: {
    entity_type: SocialEntityType;
    entity_id: string;
  } | null;
  onCommunity: (
    value: { entity_type: SocialEntityType; entity_id: string } | null,
  ) => void;
  approval: string;
  onApproval: (value: string) => void;
  controls: BeaconControlValues;
  onControls: (value: BeaconControlValues) => void;
  notice?: string;
  capacityRef?: React.Ref<TextInput>;
  review?: React.ReactNode;
  listing?: React.ReactNode;
  panel: CreationPeoplePanel;
  onPanel: (value: CreationPeoplePanel) => void;
}) {
  const { styles, tokens, semanticColors } = useTheme();
  const divider = <View style={{ height: 1, marginLeft: 46, backgroundColor: semanticColors.border }} />;
  const [query, setQuery] = useState("");
  const [communityKind, setCommunityKind] = useState("all");
  const toggle = (value: CreationPeoplePanel) =>
    onPanel(panel === value ? "none" : value);
  const closeCommunity = () => {
    onPanel("none");
    setQuery("");
    setCommunityKind("all");
  };
  const selected = (row: CreationCommunityChoice) =>
    row.entity_type === selectedCommunity?.entity_type &&
    row.entity_id === selectedCommunity.entity_id;
  const choices = panel !== "community" ? [] : [...communityChoices]
    .sort(
      (a, b) =>
        Number(selected(b)) - Number(selected(a)) ||
        Number(b.joined) - Number(a.joined) ||
        a.name.localeCompare(b.name),
    )
    .filter(
      (row) => communityKind === "all" || row.entity_type === communityKind,
    )
    .filter((row) =>
      `${row.name} ${communityTypeLabel(row.entity_type)}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    );
  return (
    <View style={{ gap: tokens.space.sm, paddingTop: tokens.space.xs }}>
      <Text accessibilityRole="header" style={[styles.h2, { fontSize: 16, letterSpacing: -0.3 }]}>
        People & Access
      </Text>
      <CreationRowGroup>
        <CreationDisclosure
          title="Visibility"
          icon={<CreationRowIcon icon={Eye} />}
          summary={audienceLabel}
          open={panel === "visibility"}
          onToggle={() => toggle("visibility")}
        >
          <ContextTip name="visibility" />
          <AudiencePicker
            inline
            value={audience}
            id={audienceId}
            onChange={(value, id) => {
              onAudience(value, id);
              onPanel("none");
            }}
          />
        </CreationDisclosure>
        {notice ? (
          <View style={{ paddingHorizontal: 12 }}>
            <Txt muted>{notice}</Txt>
          </View>
        ) : null}
        {invitations && divider}
        {invitations}
        {divider}
        <CreationRow
          title="Community"
          icon={
            selectedCommunity ? (
              <CommunityAvatar type={selectedCommunity.entity_type} size={30} />
            ) : <CreationRowIcon icon={Building2} />
          }
          detail={community ?? "None"}
          onPress={() => toggle("community")}
        />
        {communityDetails ? <View style={{ paddingHorizontal: 12 }}>{communityDetails}</View> : null}
        {divider}
        <CreationDisclosure
          title="Joining"
          icon={<CreationRowIcon icon={UsersRound} tone="success" />}
          summary={`${approval === "Host approval" ? "Host Approval" : "Open Joining"} · ${controls.capacity_limit == null ? "Unlimited" : `${controls.capacity_limit} spots`}${controls.capacity_policy === "strict" ? " · Enforced" : ""}`}
          open={panel === "joining"}
          onToggle={() => toggle("joining")}
        >
          {["Open joining", "Host approval"].map((value) => (
            <Choice
              key={value}
              title={value === "Open joining" ? "Open Joining" : "Host Approval"}
              selected={approval === value}
              onPress={() => onApproval(value)}
            />
          ))}
          <CreationCapacity
            value={controls}
            onChange={onControls}
            inputRef={capacityRef}
          />
        </CreationDisclosure>
        {listing && divider}
        {listing}
      </CreationRowGroup>
      {review}
      <CreationPicker
        centered
        title="Choose a community"
        visible={panel === "community"}
        onClose={closeCommunity}
        initialFocusLabel="Search communities"
        footer={
          selectedCommunity ? (
            <View
              style={{
                flexDirection: "row",
                justifyContent: "flex-end",
                gap: 8,
              }}
            >
              <Button
                compact
                secondary
                title="Clear community"
                onPress={() => {
                  onCommunity(null);
                  closeCommunity();
                }}
              />
              <Button compact title="Close picker" onPress={closeCommunity} />
            </View>
          ) : undefined
        }
        header={
          <View style={{ gap: 6 }}>
            <Txt muted>
              Optional · Linking a community keeps access and invitations as
              selected.
            </Txt>
            <Field
              label="Search communities"
              value={query}
              onChangeText={setQuery}
            />
            <SocialCategoryRail
              value={communityKind}
              onChange={setCommunityKind}
              items={[
                { value: "all", label: "All" },
                ...(["squad", "space", "organization"] as const).map(
                  (type) => ({ value: type, label: communityTypePlural(type) }),
                ),
              ]}
            />
          </View>
        }
      >
        {choices.map((row) => (
          <Choice
            key={row.entity_type + ":" + row.entity_id}
            title={row.name}
            detail={communityTypeLabel(row.entity_type)}
            icon={<CommunityAvatar type={row.entity_type} size={28} />}
            selected={selected(row)}
            onPress={() => {
              onCommunity({
                entity_type: row.entity_type,
                entity_id: row.entity_id,
              });
              closeCommunity();
            }}
          />
        ))}
        {!choices.length && <Txt muted>No matching communities.</Txt>}
      </CreationPicker>
    </View>
  );
}
