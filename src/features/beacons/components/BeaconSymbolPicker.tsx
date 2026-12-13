import React, { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { onColor } from "@/src/theme/data";
import { Check, Pipette } from "lucide-react-native";
import Svg, { G, Rect } from "react-native-svg";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Button, Field, useTheme } from "@/src/shared/ui";
import { makeBeaconPinImage } from "@/src/features/maps/beaconPinArtwork";
import { beaconIcons, iconGroups } from "../beaconIconLibrary";

const swatches = {
  Ocean: "#2357B4", Violet: "#6940AC", Berry: "#A52766", Coral: "#B53737",
  Sky: "#67CDF0", Indigo: "#4537CA", Pink: "#FF96C6", Peach: "#FF9966",
  Gold: "#FFCA45", Mint: "#62E4BA",
  Amber: "#995207", Forest: "#137144", Teal: "#006D77", Slate: "#394860",
};
const pageSize = 20;
type SymbolChoice = typeof beaconIcons[number];

// Use the same bounded JPEG contract as uploaded Map artwork.
export function BeaconSymbolPicker({ onApply, onBusy }: {
  onApply: (image: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  const { styles, colors, semanticColors } = useTheme();
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("All");
  const [limit, setLimit] = useState(pageSize);
  const [selected, select] = useState<SymbolChoice | null>(null);
  const [color, setColor] = useState(swatches.Ocean);
  const [custom, setCustom] = useState<string | null>(null);
  const valid = custom === null || /^#?[0-9a-f]{6}$/i.test(custom.trim());
  const ink = onColor(color);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const preview = useRef<Svg>(null);
  const current = useRef(0);
  useEffect(() => () => { current.current++; }, []);
  const term = query.trim().toLowerCase();
  const matches = beaconIcons.filter((row) =>
    (group === "All" || group === row.group) &&
    (row.name + " " + row.group).toLowerCase().includes(term));
  async function apply() {
    const svg = preview.current;
    if (!svg || saving || !valid) return;
    const revision = ++current.current;
    setSaving(true);
    setError(false);
    onBusy(true);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const png = await new Promise<string>((resolve, reject) => {
        timer = setTimeout(() => reject(new Error("Icon unavailable")), 6000);
        svg.toDataURL(resolve, { width: 96, height: 96 });
      });
      const editor = ImageManipulator.manipulate("data:image/png;base64," + png.replace(/\s/g, ""));
      editor.resize({ width: 96, height: 96 });
      const frame = await editor.renderAsync();
      const jpeg = await frame.saveAsync({ format: SaveFormat.JPEG, compress: 0.9, base64: true });
      const image = makeBeaconPinImage(jpeg.base64 ?? "");
      if (!image) throw new Error("Invalid icon");
      if (current.current === revision) onApply(image);
    } catch {
      if (current.current === revision) setError(true);
    } finally {
      clearTimeout(timer);
      if (current.current === revision) {
        setSaving(false);
        onBusy(false);
      }
    }
  }

  return (
    <View style={{ gap: 12 }}>
      <Field label="Search icons" placeholder={`Search ${beaconIcons.length} icons`} value={query}
        onChangeText={(text) => { setQuery(text); setGroup("All"); setLimit(pageSize); }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {["All", ...iconGroups].map((item) => (
          <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: group === item }}
            onPress={() => { setGroup(item); setLimit(pageSize); setQuery(""); }}
            style={{ minHeight: 44, paddingHorizontal: 10, justifyContent: "center",
              borderBottomWidth: 2, borderBottomColor: group === item ? colors.primary : "transparent" }}>
            <Text style={[styles.label, { color: group === item ? colors.primary : colors.muted }]}>{item}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {matches.slice(0, limit).map((row) => (
          <Pressable key={row.name} accessibilityRole="button" accessibilityLabel={`Choose ${row.name} symbol`}
            disabled={saving} accessibilityState={{ selected: row === selected }}
            onPress={() => { select(row); setError(false); }}
            style={{ width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center",
              backgroundColor: row === selected ? color : semanticColors.surfaceRaised }}>
            <row.Icon size={22} color={row === selected ? ink : semanticColors.textPrimary} />
          </Pressable>
        ))}
      </View>
      {matches.length === 0 && <Text style={styles.muted}>No icons found. Try another name.</Text>}
      {matches.length > limit && <Button title="More icons" compact secondary onPress={() => setLimit(limit + pageSize)} />}
      {selected && <>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ borderRadius: 14, overflow: "hidden" }}>
            <Svg ref={preview} width={56} height={56} viewBox="0 0 56 56">
              <Rect width={56} height={56} fill={color} />
              <G transform="translate(10 10)">
                <selected.Icon size={36} color={ink} strokeWidth={2} />
              </G>
            </Svg>
          </View>
          <Text style={[styles.label, {flex: 1}]}>{selected.name}</Text>
          <Button compact title={saving ? "Saving…" : "Use icon"} disabled={saving || !valid} onPress={apply} />
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 2 }}>
          {Object.entries(swatches).map(([name, hex]) => (
            <Pressable key={name} accessibilityRole="button" accessibilityLabel={`Icon color: ${name}`}
              accessibilityState={{ selected: color === hex }} disabled={saving} onPress={() => { setCustom(null); setColor(hex); }}
              style={{ padding: 6 }}>
              <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: hex, alignItems: "center", justifyContent: "center" }}>
                {color === hex && <Check size={18} color={ink} />}
              </View>
            </Pressable>
          ))}
        </View>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: custom !== null }}
          disabled={saving} onPress={() => setCustom(custom === null ? color : null)}
          style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 }}>
          <Pipette size={18} color={colors.primary} />
          <Text style={[styles.label, { color: colors.primary }]}>Custom color</Text>
          <Text style={styles.muted}>{color}</Text>
        </Pressable>
        {custom !== null && <>
          <Field label="Hex color" value={custom} placeholder="#2357B4" autoCorrect={false}
            autoCapitalize="characters" editable={!saving} selectTextOnFocus
            onChangeText={(text) => {
              setCustom(text);
              const hex = text.trim().replace(/^#/, "");
              if (/^[0-9a-f]{6}$/i.test(hex)) setColor("#" + hex.toUpperCase());
            }} />
          {!valid && <Text style={styles.muted}>Enter six hex digits, like #2357B4.</Text>}
        </>}
        {error && <Text accessibilityRole="alert" style={styles.error}>Couldn’t prepare the icon. Try again or choose a standard icon.</Text>}
      </>}
    </View>
  );
}
