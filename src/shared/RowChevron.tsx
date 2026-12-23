import { ChevronRight } from "lucide-react-native";
import { I18nManager, View } from "react-native";

/** A passive end slot. The containing row owns the press target and end inset. */
export function RowChevron({
  color,
  compact = false,
}: {
  color: string;
  compact?: boolean;
}) {
  const size = compact ? 16 : 20;
  return (
    <View
      pointerEvents="none"
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <ChevronRight
        size={size - 2}
        strokeWidth={2}
        color={color}
        aria-hidden
        style={I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : undefined}
      />
    </View>
  );
}
