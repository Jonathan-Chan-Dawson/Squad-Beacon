import { RowChevron } from "@/src/shared/RowChevron";
import React, { useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { ArrowDown, ArrowUp, MapPin, MoreHorizontal, Plus, Trash2 } from "lucide-react-native";
import { ActionRow, ContextMenu, MenuGroup } from "@/src/shared/ContextMenu";
import { useTheme } from "@/src/shared/ui";
import type { ComposerOption } from "./composerSession";

export function PlanningChoicesEditor({
  options,
  disabled,
  onTitle,
  onDetails,
  onChange,
  onAdd,
}: {
  options: ComposerOption[];
  disabled: boolean;
  onTitle: (option: ComposerOption, value: string) => void;
  onDetails: (id: string) => void;
  onChange: (options: ComposerOption[]) => void;
  onAdd: () => void;
}) {
  const { colors, styles } = useTheme();
  function move(index: number, offset: number) {
    const next = [...options];
    const [option] = next.splice(index, 1);
    next.splice(index + offset, 0, option);
    onChange(next);
  }
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <Text style={styles.label}>Choices</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Add a choice"
          disabled={disabled} onPress={onAdd}
          style={({ pressed }) => ({
            flexDirection: "row", gap: 5, alignItems: "center", minHeight: 44, paddingHorizontal: 4,
            opacity: disabled || pressed ? 0.55 : 1,
          })}
        >
          <Plus size={16} color={colors.accent} />
          <Text style={{ color: colors.accent, fontWeight: "600", fontSize: 14 }}>Add a choice</Text>
        </Pressable>
      </View>
      {options.map((option, index) => (
        <ChoiceRow
          key={option.id}
          option={option}
          index={index}
          disabled={disabled}
          onTitle={(value) => onTitle(option, value)}
          onDetails={() => onDetails(option.id)}
          onRemove={() =>
            onChange(options.filter((row) => row.id !== option.id))
          }
          onMoveUp={index > 0 ? () => move(index, -1) : undefined}
          onMoveDown={
            index < options.length - 1 ? () => move(index, 1) : undefined
          }
        />
      ))}

    </View>
  );
}

function ChoiceRow({
  option,
  index,
  disabled,
  onTitle,
  onDetails,
  onRemove,
  onMoveUp,
  onMoveDown,
}: {
  option: ComposerOption;
  index: number;
  disabled: boolean;
  onTitle: (value: string) => void;
  onDetails: () => void;
  onRemove: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}) {
  const { colors, styles } = useTheme();
  const anchor = useRef<View>(null);
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const name = option.payload.title.trim() || `Choice ${index + 1}`;
  function select(action: () => void) {
    setOpen(false);
    action();
  }
  return (
    <View style={{
      flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 12,
      backgroundColor: colors.surface, borderRadius: 14,
      borderWidth: 1, borderColor: focused ? colors.accent : "transparent",
    }}>
      <Text style={{ color: colors.accent, fontSize: 13, fontWeight: "700", minWidth: 16, fontVariant: ["tabular-nums"] }}>
        {index + 1}
      </Text>
      <TextInput
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel="Activity option"
        placeholder={
          index === 0 ? "Pizza" : index === 1 ? "Burgers" : "Another choice"
        }
        placeholderTextColor={colors.muted}
        value={option.payload.title}
        maxLength={120}
        editable={!disabled}
        onChangeText={onTitle}
        style={[styles.body, { flex: 1, minWidth: 0, minHeight: 46, paddingVertical: 7 }]}
      />
      <View ref={anchor} collapsable={false}>
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => ({ width: 44, minHeight: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
          accessibilityLabel={`More for ${name}`}
          disabled={disabled}
          onPress={() => setOpen(true)}
        >
          <MoreHorizontal size={19} color={colors.muted} aria-hidden />
        </Pressable>
      </View>
      {open && (
        <ContextMenu
          title={name}
          visible={open}
          anchorRef={anchor}
          onClose={() => setOpen(false)}
        >
          <ActionRow label="Edit details or location" detail={option.payload.label || option.payload.category}
            icon={<MapPin size={17} color={colors.primary} />} trailing={<RowChevron color={colors.muted} />}
            onPress={() => select(onDetails)} />
          {onMoveUp && (
            <ActionRow label="Move up" icon={<ArrowUp size={17} color={colors.muted} />} onPress={() => select(onMoveUp)} />
          )}
          {onMoveDown && (
            <ActionRow label="Move down" icon={<ArrowDown size={17} color={colors.muted} />} onPress={() => select(onMoveDown)} />
          )}
          <MenuGroup><ActionRow
            label="Remove choice"
            icon={<Trash2 size={17} color={colors.danger} />}
            danger
            onPress={() => select(onRemove)}
          /></MenuGroup>
        </ContextMenu>
      )}
    </View>
  );
}
