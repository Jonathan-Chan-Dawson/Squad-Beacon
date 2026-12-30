import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Check, RotateCcw, Shuffle } from "lucide-react-native";
import { MiniAvatar } from "@/src/features/people/MiniAvatar";
import { useDesignTheme } from "@/src/shared/design-system";
import { Postcard } from "@/src/shared/Postcard";
import { avatarChoice, changeAvatarPart, hairstyles, shirts, skin, type AvatarPart } from "../avatarArt";

const options = {
  Hair: hairstyles,
  Tone: ["Peach", "Umber", "Honey", "Deep brown", "Sand", "Caramel"],
  Outfit: ["Violet", "Sea green", "Apricot", "Rose", "Sky", "Lime"],
};

export function PortraitStage({ children, left, right }: {
  children: React.ReactNode;
  left?: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <View style={{ backgroundColor: "#19213D", borderRadius: 20, overflow: "hidden",
      flexDirection: "row", alignItems: "center", paddingVertical: 13, paddingHorizontal: 8 }}>
      <Postcard scene="twilight" />
      <View style={{ flex: 1, alignItems: "center" }}>{left}</View>
      <View style={{ borderWidth: 2, borderColor: "#FFFFFFCC", padding: 3,
        borderRadius: 56, backgroundColor: "#101828" }}>
        {children}
      </View>
      <View style={{ flex: 1, alignItems: "center" }}>{right}</View>
    </View>
  );
}

function StudioTool({ label, title, icon: Icon, disabled, onPress }: {
  label: string;
  title: string;
  icon: typeof Shuffle;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ alignItems: "center", justifyContent: "center", gap: 4,
        minWidth: 44, minHeight: 48, opacity: pressed ? 0.6 : disabled ? 0.55 : 1 })}>
      <View style={{ backgroundColor: "#10182ECC", borderRadius: 12, padding: 9 }}>
        <Icon size={18} color="#fff" />
      </View>
      <Text style={{ color: "#fff", fontSize: 12, fontWeight: "600", textAlign: "center" }}>{title}</Text>
    </Pressable>
  );
}

export function AvatarStudio({ seed, original, disabled, onChange }: {
  seed: number;
  original: number;
  disabled: boolean;
  onChange: (next: number) => void;
}) {
  const { colors } = useDesignTheme();
  const [part, setPart] = useState<AvatarPart>("Hair");
  const selected = avatarChoice(seed, part);
  const shuffle = () => {
    // Pick any other hair/outfit combination without changing the person's skin.
    const next = (Math.floor(seed / 6) + 1 + Math.floor(Math.random() * 35)) % 36;
    onChange(next * 6 + seed % 6);
  };
  return (
    <View style={{ gap: 6 }}>
      <PortraitStage
        left={<StudioTool label="Restore saved avatar" title="Reset" icon={RotateCcw}
          disabled={disabled || original === seed} onPress={() => onChange(original)} />}
        right={<StudioTool label="Shuffle hair and outfit" title="Shuffle" icon={Shuffle}
          disabled={disabled} onPress={shuffle} />}
      >
        <MiniAvatar seed={seed} name="Your avatar preview" size={90} />
      </PortraitStage>
      <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 4 }}>
        {(["Hair", "Tone", "Outfit"] as const).map((key) => (
          <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: part === key }}
            aria-selected={part === key} onPress={() => setPart(key)}
            style={{ flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center",
              borderBottomWidth: 2, borderColor: part === key ? colors.accent : "transparent" }}>
            <Text style={{ fontSize: 14, fontWeight: "600", textAlign: "center",
              color: part === key ? colors.accent : colors.textSecondary }}>
              {key === "Tone" ? "Skin tone" : key}
            </Text>
          </Pressable>
        ))}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={part}
        style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-evenly" }}>
        {options[part].map((label, i) => {
          const next = changeAvatarPart(seed, part, i);
          const checked = i === selected;
          return (
            <Pressable key={label} accessibilityLabel={label} accessibilityRole="radio"
              accessibilityState={{ checked, disabled }} aria-checked={checked}
              disabled={disabled} onPress={() => onChange(next)}
              style={({ pressed }) => ({ width: 44, height: 48, alignItems: "center",
                justifyContent: "center", opacity: pressed ? 0.65 : 1 })}>
              <View style={{ padding: 2, borderRadius: 24, borderWidth: 2,
                borderColor: checked ? colors.accent : "transparent" }}>
                {part === "Hair" ? <MiniAvatar seed={next} name={label} size={36} /> : (
                  <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center",
                    backgroundColor: (part === "Tone" ? skin : shirts)[i] }}>
                    {checked && <View style={{ padding: 2, borderRadius: 10, backgroundColor: "#171B39" }}>
                      <Check size={14} color="#FFFFFF" />
                    </View>}
                  </View>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
      <Text accessibilityLiveRegion="polite" style={{ color: colors.textSecondary, textAlign: "center", fontSize: 12, fontWeight: "600" }}>
        {options[part][selected]}
      </Text>
    </View>
  );
}
