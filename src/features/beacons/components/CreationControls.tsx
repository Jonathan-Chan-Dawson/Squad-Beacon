import { ThemedSwitch } from "@/src/shared/ThemedSwitch";
import React from "react";
import { Platform, Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import {
  ChevronRight, Images, ListChecks, MessageCircle, MessagesSquare,
  Music2, NotebookPen, Smile, Timer, Trophy, type LucideIcon,
} from "lucide-react-native";
import { Button, Field, Txt, useTheme } from "@/src/shared/ui";
import type { BeaconControlValues } from "../controls";
import {
  creationModules,
  recommendedCreationModules,
  type CreationModuleField,
} from "../creationModules";

const toolIcons = {
  enable_chat: MessagesSquare,
  enable_experiences: Images,
  enable_comments: MessageCircle,
  enable_reactions: Smile,
  enable_checklist: ListChecks,
  enable_journal: NotebookPen,
  enable_focus: Timer,
  enable_scoreboard: Trophy,
  enable_music: Music2,
} satisfies Record<CreationModuleField, LucideIcon>;

/** A single writing surface for the main question or title. */
export function CreationTitle({
  label, inputRef, leading, ...input
}: TextInputProps & {
  label: string;
  inputRef?: React.Ref<TextInput>;
  leading?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={{
      backgroundColor: colors.surface, flexDirection: "row", gap: 10, alignItems: "center",
      paddingHorizontal: 10, paddingTop: 7, paddingBottom: 1, borderRadius: 13,
      borderWidth: 1, borderColor: focused ? colors.accent : "transparent",
    }}>
      {leading}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ color: focused ? colors.accent : colors.muted, fontSize: 12, lineHeight: 16, fontWeight: "600" }}>
          {label}
        </Text>
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          {...input}
          onFocus={(event) => { setFocused(true); input.onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); input.onBlur?.(event); }}
          style={{
            color: colors.ink, fontSize: 17, fontWeight: "600", letterSpacing: -0.3,
            minHeight: 44, padding: 0, paddingBottom: 4,
            // The enclosing label and border already show the focus state.
            ...(Platform.OS === "web" && { outlineStyle: "solid", outlineWidth: 0 }),
          }}
        />
      </View>
    </View>
  );
}

export function CreationRowGroup({ children }: { children: React.ReactNode }) {
  const { semanticColors } = useTheme();
  return (
    <View style={{
      borderTopWidth: 0.5,
      borderColor: semanticColors.border,
      paddingVertical: 3,
    }}>
      {children}
    </View>
  );
}

export function CreationRowIcon({ icon: Icon, tone = "accent" }: { icon: LucideIcon; tone?: "accent" | "success" | "warning" }) {
  const { semanticColors } = useTheme();
  const color = semanticColors[tone];
  return (
    <View accessible={false} style={{
      width: 30,
      height: 30,
      borderRadius: 9,
      backgroundColor: color + "1C",
      alignItems: "center",
      justifyContent: "center",
    }}>
      <Icon size={17} strokeWidth={1.8} color={color} />
    </View>
  );
}

export function CreationRow({
  title,
  detail,
  icon,
  actionLabel,
  accessibilityLabel,
  onPress,
}: {
  title: string;
  detail?: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  const { styles, colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [title, detail].filter(Boolean).join(", ")}
      {...{ "aria-haspopup": "dialog" as const }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: detail ? 52 : 48,
        paddingVertical: 6,
        paddingHorizontal: 2,
        borderRadius: 10,
        backgroundColor: pressed ? colors.surfaceSelected : undefined,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
      })}
    >
      {icon}
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text style={[styles.body, { fontWeight: "600", fontSize: 14 }]}>
          {title}
        </Text>
        {detail ? (
          <Text style={[styles.muted, { fontSize: 13 }]}>{detail}</Text>
        ) : null}
      </View>
      {actionLabel ? <Text style={[styles.muted, { fontSize: 12 }]}>{actionLabel}</Text> : null}
      <ChevronRight size={17} color={colors.muted} aria-hidden />
    </Pressable>
  );
}

export function CreationSwitch({
  title,
  detail,
  value,
  onChange,
  icon,
}: {
  title: string;
  detail?: string;
  icon?: React.ReactNode;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const { styles } = useTheme();
  return (
    <View
      style={{
        minHeight: 50,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
      }}
    >
      {icon}
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={[styles.body, { fontSize: 14, fontWeight: "600" }]}>{title}</Text>
        {detail ? <Text style={[styles.muted, { fontSize: 13 }]}>{detail}</Text> : null}
      </View>
      <ThemedSwitch
        accessibilityLabel={title}
        value={value}
        onValueChange={onChange}
      />
    </View>
  );
}

export function CreationModuleControls({
  value,
  onChange,
  category,
  focusMusic = false,
  template = false,
}: {
  value: BeaconControlValues;
  onChange: (value: BeaconControlValues) => void;
  category: string;
  focusMusic?: boolean;
  template?: boolean;
}) {
  const { styles, colors } = useTheme();
  const recommendations = recommendedCreationModules(category).filter(
    (field) => !value[field],
  );
  return (
    <View style={{ gap: 12 }}>
      {recommendations.length > 0 && <View style={{ gap: 4 }}>
        <Txt muted>
          Suggested for {category} ·{" "}
          {creationModules
            .filter((row) => recommendations.includes(row.field))
            .map((row) => row.name)
            .join(" + ")}
        </Txt>
        <Button
          compact
          secondary
          title="Use suggested tools"
          onPress={() =>
            onChange({
              ...value,
              ...Object.fromEntries(
                recommendations.map((field) => [field, true]),
              ),
            })
          }
        />
      </View>}
      {(["Social", "Collaboration", "Media"] as const).map((family) => (
        <View key={family} style={{ gap: 4, paddingHorizontal: 4 }}>
          <Text accessibilityRole="header" style={[styles.label, { fontSize: 14, color: colors.accent }]}>{family}</Text>
          {creationModules
            .filter((row) => row.family === family && !(template && row.field === "enable_reactions"))
            .map((row) => (
              <View
                key={row.field}
                style={{
                  paddingVertical: 4,
                }}
              >
                <CreationSwitch
                  title={row.name}
                  detail={row.description}
                  icon={<CreationRowIcon icon={toolIcons[row.field]} />}
                  value={value[row.field]}
                  onChange={(enabled) =>
                    onChange({ ...value, [row.field]: enabled })
                  }
                />
                {!template && value[row.field] && row.field === "enable_music" ? (
                  <Field
                    label="Music URL"
                    keyboardType="url"
                    autoCorrect={false}
                    autoFocus={focusMusic}
                    value={value.music_url ?? ""}
                    onChangeText={(music_url) =>
                      onChange({ ...value, music_url: music_url || null })
                    }
                    autoCapitalize="none"
                  />
                ) : null}
                {!template && value[row.field] && row.field === "enable_checklist" ? (
                  <CreationSwitch
                    title="Only managers edit the checklist"
                    value={value.checklist_edit_policy === "managers"}
                    onChange={(enabled) =>
                      onChange({
                        ...value,
                        checklist_edit_policy: enabled
                          ? "managers"
                          : "participants",
                      })
                    }
                  />
                ) : null}
              </View>
            ))}
        </View>
      ))}
    </View>
  );
}
