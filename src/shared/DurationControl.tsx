import { Dialog } from "./Dialogs";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Clock3 } from "lucide-react-native";
import { Button, useTheme } from "./ui";

export function durationSummary(minutes: number) {
  if (!Number.isFinite(minutes) || minutes < 0) return "Choose duration";
  const hours = Math.floor(minutes / 60),
    rest = minutes % 60;
  return [
    hours ? `${hours} ${hours === 1 ? "hour" : "hours"}` : "",
    rest || !hours ? `${rest} min` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function DurationControl({
  value,
  onChange,
  minimum = 1,
  maximum,
  presets = [30, 60, 120],
  label = "Duration",
}: {
  value: number;
  onChange(minutes: number): void;
  minimum?: number;
  maximum?: number;
  presets?: number[];
  label?: string;
}) {
  const { styles, tokens, semanticColors: colors } = useTheme();
  const [custom, setCustom] = useState(!presets.includes(value));
  const [unit, setUnit] = useState<"Hours" | "Minutes" | null>(null);
  const [offset, setOffset] = useState(0);
  const hours = Number.isFinite(value) ? Math.floor(value / 60) : 0;
  const minutes = Number.isFinite(value) ? value % 60 : 0;
  const limit =
    unit === "Minutes"
      ? 59
      : maximum == null
        ? Infinity
        : Math.floor(maximum / 60);
  const invalid =
    !Number.isInteger(value) ||
    value < minimum ||
    (maximum != null && value > maximum);
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Clock3 size={16} color={colors.textSecondary} />
        <Text style={styles.label}>{label}</Text>
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Duration"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}
      >
        {[...presets, -1].map((amount) => {
          const checked = amount === -1 ? custom : !custom && value === amount;
          return (
            <Pressable
              key={amount}
              accessibilityRole="radio"
              accessibilityLabel={
                amount === -1 ? "Custom duration" : durationSummary(amount)
              }
              accessibilityState={{ checked }}
              aria-checked={checked}
              onPress={() => {
                setCustom(amount === -1);
                if (amount !== -1) onChange(amount);
              }}
              style={{
                minHeight: 44,
                flexGrow: 1,
                minWidth: 48,
                paddingHorizontal: 4,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 10,
                backgroundColor: checked ? colors.surfaceRaised : "transparent",
              }}
            >
              <Text
                style={{ ...tokens.type.secondary, color: checked ? colors.accent : colors.textPrimary, fontWeight: checked ? "700" : "500" }}
              >
                {amount === -1 ? "Custom" : durationSummary(amount)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {custom && (
        <View style={{ flexDirection: "row", gap: 10 }}>
          {(["Hours", "Minutes"] as const).map((which) => (
            <View key={which} style={{ flex: 1, gap: 4 }}>
              <Text style={styles.muted}>{which}</Text>
              <Button
                secondary
                accessibilityLabel={which}
                title={String(which === "Hours" ? hours : minutes)}
                onPress={() => {
                  setUnit(which);
                  setOffset(
                    which === "Hours" ? Math.floor(hours / 24) * 24 : 0,
                  );
                }}
              />
            </View>
          ))}
          <Dialog
            visible={!!unit}
            title={unit || "Duration"}
            footer={
              <Button secondary title="Cancel" onPress={() => setUnit(null)} />
            }
            onClose={() => setUnit(null)}
          >
            {unit && (
              <View style={{ gap: 8 }}>
                {unit === "Hours" && limit >= 24 && (
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <Button
                      compact
                      secondary
                      title="Earlier"
                      disabled={offset === 0}
                      onPress={() => setOffset(offset - 24)}
                    />
                    <Button
                      compact
                      secondary
                      title="More"
                      disabled={offset + 24 > limit}
                      onPress={() => setOffset(offset + 24)}
                    />
                  </View>
                )}
                <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                  {Array.from(
                    {
                      length: Math.min(
                        unit === "Hours" ? 24 : 60,
                        limit - offset + 1,
                      ),
                    },
                    (_, i) => i + offset,
                  ).map((n) => {
                    const selected = n === (unit === "Hours" ? hours : minutes);
                    return (
                      <Pressable
                        key={n}
                        accessibilityRole="button"
                        accessibilityLabel={String(n)}
                        accessibilityState={{ selected }}
                        style={{
                          width: unit === "Hours" ? "25%" : "20%",
                          minHeight: 44,
                          alignItems: "center",
                          justifyContent: "center",
                          borderRadius: 10,
                          backgroundColor: selected
                            ? colors.primary
                            : colors.surface,
                        }}
                        onPress={() => {
                          onChange(
                            unit === "Hours"
                              ? n * 60 + minutes
                              : hours * 60 + n,
                          );
                          setUnit(null);
                        }}
                      >
                        <Text
                          style={{
                            color: selected
                              ? colors.onPrimary
                              : colors.textPrimary,
                            fontWeight: "600",
                          }}
                        >
                          {n}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
          </Dialog>
        </View>
      )}
      {invalid && (
        <Text accessibilityRole="alert" style={styles.error}>
          Choose {minimum}
          {maximum != null ? `–${maximum}` : " or more"} minutes; minutes must
          be 0–59.
        </Text>
      )}
    </View>
  );
}
