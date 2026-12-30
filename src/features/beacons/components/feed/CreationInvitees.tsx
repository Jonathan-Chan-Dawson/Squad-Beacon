import { PlanningDisclosure } from "@/src/features/planning/PlanningControls";
import { ProfileAvatar } from "@/src/features/profile/ProfileAvatar";
import React, { useCallback, useId, useMemo, useRef, useState } from "react";
import {
  View,
  Pressable,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useBeacon } from "@/src/shared/store";
import { useNow } from "@/src/shared/useNow";
import { Button, Txt, useTheme } from "@/src/shared/ui";
import { SafeAreaView } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { useReducedMotion } from "@/src/shared/design-system";
import { socialFriends } from "../../socialFriends";
import { UserRoundPlus, X } from "lucide-react-native";
import { CreationRow, CreationRowIcon } from "../CreationControls";
import { SocialSelector } from "@/src/features/people/components/SocialSelector";
import { Dialog } from "@/src/shared/Dialogs";
import { DialogPortal } from "@/src/shared/DialogPortal";
import { useOverlayPresence, useTopOverlay } from "@/src/shared/overlays";
import {
  focusOverlay,
  useOverlayKeyboardFocus,
} from "@/src/shared/overlayFocus";

export const CreationInvitees = React.memo(function CreationInvitees({
  ids,
  onChange,
  allowedIds,
}: {
  ids: string[];
  allowedIds?: string[];
  onChange: (ids: string[]) => void;
}) {
  const { data, userId } = useBeacon();
  const { styles, colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const now = useNow();
  const [open, setOpen] = useState(false);
  const [draftIds, setDraftIds] = useState<string[]>([]);
  const overlayId = useId();
  const dialogRef = useRef<View>(null);
  const fullscreen = Platform.OS !== "web";
  useOverlayPresence(overlayId, open && fullscreen, "Invite friends");
  const top = useTopOverlay(overlayId);
  const closePicker = useCallback(() => setOpen(false), []);
  const focus = useCallback(() => focusOverlay(dialogRef, "Cancel"), []);
  useOverlayKeyboardFocus(
    dialogRef,
    open && fullscreen && top,
    closePicker,
    focus,
  );
  const openPicker = () => {
    setDraftIds([...ids]);
    setOpen(true);
  };

  const needsDirectory = open || ids.length > 0;
  const friends = useMemo(
    () =>
      !needsDirectory ? [] : socialFriends(data, userId, now).filter(
        (friend) => !allowedIds || allowedIds.includes(friend.id),
      ),
    [needsDirectory, data, userId, now, allowedIds],
  );
  const unavailable = (open ? draftIds : ids).filter(
    (id) => !friends.some((friend) => friend.id === id),
  );
  const apply = () => {
    onChange(draftIds);
    closePicker();
  };
  const pickerContent = open ? (
    <>
      <Txt muted>Invitations send when you create the Beacon.</Txt>
      {draftIds.length > 50 && (
        <Txt muted>
          Review this list before sending more than 50 invitations.
        </Txt>
      )}
      {!!unavailable.length && (
        <PlanningDisclosure
          title="Unavailable invitations"
          summary={`${unavailable.length} people need review`}
        >
          {unavailable.map((id) => (
            <Button
              key={id}
              compact
              secondary
              title="Remove unavailable friend"
              onPress={() =>
                setDraftIds(draftIds.filter((value) => value !== id))
              }
            />
          ))}
        </PlanningDisclosure>
      )}
      <SocialSelector
        groupBehavior="filterFriends"
        friends={friends}
        selected={draftIds.map((id) => ({ kind: "friend", id }))}
        onChange={(rows) => {
          const ids = rows
            .filter((row) => row.kind === "friend")
            .map((row) => row.id);
          setDraftIds(ids);
        }}
        supportedKinds={["friend"]}
        compactFilters
        bulk
      />
    </>
  ) : null;
  return (
    <View>
      {!ids.length ? (
        <CreationRow
          title="Add friends"
          accessibilityLabel="Add friends"
          detail="Invitations are sent when you create the Beacon."
          icon={<CreationRowIcon icon={UserRoundPlus} />}
          onPress={openPicker}
        />
      ) : (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            paddingHorizontal: 12,
            paddingVertical: 8,
          }}
        >
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {ids.slice(0, 3).map((id) => (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${friends.find((friend) => friend.id === id)?.name ?? "unavailable friend"}`}
                  onPress={() => onChange(ids.filter((value) => value !== id))}
                  style={{
                    minWidth: 44,
                    minHeight: 44,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ProfileAvatar
                    profile={data.profiles.find((person) => person.id === id)}
                    size={30}
                  />
                  <View
                    style={{
                      position: "absolute",
                      right: 1,
                      top: 1,
                      padding: 2,
                      backgroundColor: colors.bg,
                      borderRadius: 8,
                    }}
                  >
                    <X size={12} color={colors.muted} />
                  </View>
                </Pressable>
              ))}
              {ids.length > 3 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Review all ${ids.length} invited people`}
                  onPress={openPicker}
                  style={{
                    minWidth: 44,
                    minHeight: 44,
                    justifyContent: "center",
                  }}
                >
                  <Txt>+{ids.length - 3}</Txt>
                </Pressable>
              ) : null}
            </View>
            <View>
              {ids.length === 1 && (
                <Text numberOfLines={1} style={styles.body}>
                  {friends.find((friend) => friend.id === ids[0])?.name ??
                    "Unavailable friend"}
                </Text>
              )}
              <Text style={[styles.muted, { fontSize: 12 }]}>
                {ids.length} selected
              </Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit invited friends"
            onPress={openPicker}
            style={{
              minHeight: 44,
              paddingHorizontal: 10,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              borderWidth: 1,
              borderColor: colors.line,
              borderRadius: 12,
              justifyContent: "center",
              backgroundColor: colors.bg,
            }}
          >
            <UserRoundPlus size={16} color={colors.ink} />
            <Text style={[styles.body, { fontSize: 13, fontWeight: "500" }]}>
              Edit
            </Text>
          </Pressable>
        </View>
      )}
      {unavailable.length ? (
        <Txt>
          {unavailable.length} selected friend(s) are no longer eligible. Review
          or remove them before publishing.
        </Txt>
      ) : null}
      {!fullscreen ? (
        <Dialog
          title="Invite friends"
          visible={open}
          onClose={closePicker}
          footer={
            <View
              style={{
                flexDirection: "row",
                justifyContent: "flex-end",
                gap: 8,
              }}
            >
              <Button compact secondary title="Cancel" onPress={closePicker} />
              <Button compact title="Done" onPress={apply} />
            </View>
          }
        >
          {pickerContent}
        </Dialog>
      ) : (
        <DialogPortal
          visible={open}
          presentationStyle="fullScreen"
          animationType={reducedMotion ? "none" : "fade"}
          onRequestClose={closePicker}
          onShow={focus}
        >
          <GestureHandlerRootView style={{ flex: 1 }}>
            <BottomSheetModalProvider>
              <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
                <KeyboardAvoidingView
                  behavior={Platform.OS === "ios" ? "padding" : "height"}
                  style={{ flex: 1 }}
                >
                  <View
                    ref={dialogRef}
                    aria-hidden={!top}
                    pointerEvents={top ? "auto" : "none"}
                    accessibilityViewIsModal
                    role="dialog"
                    aria-modal
                    accessibilityLabel="Invite friends"
                    style={{ flex: 1 }}
                  >
                    <View
                      style={{
                        paddingHorizontal: 16,
                        paddingVertical: 8,
                        borderBottomWidth: 1,
                        borderColor: colors.line,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <Button
                        compact
                        secondary
                        title="Cancel"
                        onPress={() => setOpen(false)}
                      />
                      <Text
                        accessibilityRole="header"
                        style={[styles.h2, { flex: 1 }]}
                      >
                        Invite friends
                      </Text>
                      <Button compact title="Done" onPress={apply} />
                    </View>
                    <ScrollView
                      keyboardShouldPersistTaps="handled"
                      contentContainerStyle={{
                        padding: 16,
                        gap: 12,
                        width: "100%",
                        maxWidth: 720,
                        alignSelf: "center",
                      }}
                    >
                      {pickerContent}
                    </ScrollView>
                  </View>
                </KeyboardAvoidingView>
              </SafeAreaView>
            </BottomSheetModalProvider>
          </GestureHandlerRootView>
        </DialogPortal>
      )}
    </View>
  );
});
