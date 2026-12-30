import React, { useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { Check, UserPlus } from "lucide-react-native";
import { router } from "expo-router";
import { ProfileAvatar } from "../profile/ProfileAvatar";
import { Field, Sheet, useTheme, Button } from "@/src/shared/ui";
import type { Profile } from "@/src/shared/types";

export function FriendPicker({
  friends,
  status,
  selected,
  onPick,
  onClose,
}: {
  friends: Profile[];
  status?: (id: string) => string | undefined;
  selected: string[];
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const { colors } = useTheme();
  return (
    <Sheet visible scrollable={false} title="Choose a friend" onClose={onClose}>
      <Field label="Search friends" value={search} onChangeText={setSearch} />
      <FlatList
        style={{ maxHeight: 320 }}
        keyboardShouldPersistTaps="handled"
        data={friends.filter((f) =>
          (f.name + " " + f.username)
            .toLowerCase()
            .includes(search.trim().toLowerCase()),
        )}
        ListEmptyComponent={
          <Text style={{ color: colors.muted }}>No friends found.</Text>
        }
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.name + " @" + item.username}
            accessibilityState={{ selected: selected.includes(item.id) }}
            onPress={() => onPick(item.id)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              minHeight: 58,
            }}
          >
            <ProfileAvatar profile={item} size={36} />
            <View style={{ flex: 1 }}>
              <Text
                style={{ color: colors.ink, fontSize: 16, fontWeight: "600" }}
              >
                {item.name}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 13 }}>
                {status?.(item.id) || "@" + item.username}
              </Text>
            </View>
            {selected.includes(item.id) && (
              <Check color={colors.accent} size={19} />
            )}
          </Pressable>
        )}
      />
    </Sheet>
  );
}

export function AddFriends() {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 16, paddingVertical: 40 }}>
      <UserPlus color={colors.accent} size={30} />
      <Text style={{ color: colors.ink, fontSize: 22, fontWeight: "700" }}>
        Start with a friend
      </Text>
      <Text style={{ color: colors.muted, fontSize: 16 }}>
        Once you’ve both accepted, you can plan together here.
      </Text>
      <Button
        title="Find friends"
        onPress={() => router.push("/find-friends")}
      />
    </View>
  );
}
