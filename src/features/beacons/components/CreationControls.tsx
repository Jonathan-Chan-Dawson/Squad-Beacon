import { ThemedSwitch } from "@/src/shared/ThemedSwitch";
import React from "react";
import { Pressable, Text, View } from "react-native";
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

export function CreationRowGroup({ children }: { children: React.ReactNode }) {
  const { semanticColors, tokens } = useTheme();
  return (
    <View style={{
      backgroundColor: semanticColors.surface,
      borderColor: semanticColors.border,
      borderWidth: 1,
      borderRadius: tokens.radius.md,
      padding: tokens.space.xxs,
    }}>
      {children}
    </View>
  );
}

export function CreationRowIcon({ icon: Icon }: { icon: LucideIcon }) {
  const { semanticColors } = useTheme();
  return (
    <View accessible={false} style={{
      width: 26,
      height: 30,
      alignItems: "center",
      justifyContent: "center",

    }}>
      <Icon size={20} strokeWidth={1.8} color={semanticColors.accent} />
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
        minHeight: 58,
        paddingVertical: 10,
        paddingHorizontal: 12,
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
      <ChevronRight size={19} color={colors.green} aria-hidden />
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
        minHeight: 56,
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
        <View key={family} style={{ gap: 4 }}>
          <Text style={styles.label}>{family}</Text>
          {creationModules
            .filter((row) => row.family === family && !(template && row.field === "enable_reactions"))
            .map((row) => (
              <View
                key={row.field}
                style={{
                  borderBottomWidth: 1,
                  borderColor: colors.line,
                  paddingBottom: 6,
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
