import { ConfirmDialog } from "@/src/shared/Dialogs";
import { useBeacon } from "@/src/shared/store";
import { Button, Sheet, Txt, useTheme } from "@/src/shared/ui";
import { router, useFocusEffect } from "expo-router";
import { FilePenLine, Trash2 } from "lucide-react-native";
import { useCallback, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  discardCreationDraft,
  listCreationDraftSummaries,
  type CreationDraftSummary,
} from "../creationDraftStorage";

export function CreationSavedDrafts({ savedToken }: { savedToken?: string }) {
  const { userId, getViewerEpoch } = useBeacon();
  const { styles, colors } = useTheme();
  const [rows, setRows] = useState<CreationDraftSummary[]>([]),
    [notice, setNotice] = useState("");
  const [all, setAll] = useState(false);
  const [removing, setRemoving] = useState<{
    row: CreationDraftSummary;
    epoch: number;
  } | null>(null);
  const request = useRef(0);
  const load = useCallback(async () => {
    if (!userId) return;
    const id = ++request.current,
      epoch = getViewerEpoch();
    try {
      const result = await listCreationDraftSummaries(userId);
      if (request.current === id && getViewerEpoch() === epoch) {
        setRows(result);
        setNotice(
          result.some((row) => row.status === "unavailable")
            ? "Some saved drafts could not be verified. Their data is protected."
            : "",
        );
      }
    } catch (error) {
      if (request.current === id && getViewerEpoch() === epoch)
        setNotice(
          error instanceof Error
            ? error.message
            : "Drafts could not be loaded. Retry without replacing saved data.",
        );
    }
  }, [userId, getViewerEpoch]);
  useFocusEffect(
    useCallback(() => {
      void load();
      return () => {
        request.current++;
      };
    }, [load]),
  );
  function resume(row: CreationDraftSummary) {
    if (row.status === "unavailable") {
      setNotice(
        "This draft could not be verified. Its saved data is protected. Retry loading it before continuing.",
      );
      void load();
      return;
    }
    router.push({ pathname: "/create", params: { resumeDraft: row.token } });
  }
  if (!rows.length && !notice && !savedToken) return null;
  function draftRow(row: CreationDraftSummary) {
    return (
      <View
        key={row.token}
        style={{
          flexDirection: "row",
          alignItems: "center",
          borderBottomWidth: 1,
          borderBottomColor: colors.line,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${row.status === "recovery" ? "Resume recovery" : row.status === "unavailable" ? "Retry loading" : "Resume draft"}: ${row.title}`}
          onPress={() => resume(row)}
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 48,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            paddingVertical: 6,
          }}
        >
          <FilePenLine size={17} color={colors.green} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              numberOfLines={2}
              style={[styles.body, { fontSize: 14, fontWeight: "600" }]}
            >
              {row.title}
            </Text>
            {row.status !== "draft" ? (
              <Text style={styles.muted}>
                {row.status === "recovery"
                  ? "Recovery required"
                  : "Unavailable · Retry"}
              </Text>
            ) : null}
          </View>
        </Pressable>
        {row.status === "draft" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete draft: ${row.title}`}
            onPress={() => {
              setAll(false);
              setRemoving({ row, epoch: getViewerEpoch() });
            }}
            style={{
              minWidth: 44,
              flexShrink: 0,
              minHeight: 44,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Trash2 size={17} color={colors.muted} />
          </Pressable>
        ) : (
          <View style={{ width: 12 }} />
        )}
      </View>
    );
  }
  return (
    <View style={{ gap: 4 }}>
      {savedToken ? (
        <Text accessibilityLiveRegion="polite" style={styles.muted}>
          Draft saved on this device
        </Text>
      ) : null}
      {notice ? (
        <View>
          <Text accessibilityRole="alert" style={styles.error}>
            {notice}
          </Text>
          <Button
            compact
            secondary
            title="Retry saved drafts"
            onPress={() => void load()}
          />
        </View>
      ) : null}
      {rows.length ? (
        <>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text style={styles.label}>Saved Drafts</Text>
            {rows.length > 3 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="See all saved drafts"
                onPress={() => setAll(true)}
                style={{ minHeight: 44, justifyContent: "center" }}
              >
                <Txt>See All ({rows.length})</Txt>
              </Pressable>
            ) : null}
          </View>
          <View>{rows.slice(0, 3).map(draftRow)}</View>
        </>
      ) : null}
      <Sheet
        title="Saved drafts"
        visible={all}
        onClose={() => setAll(false)}
        footer={<Button title="Done" onPress={() => setAll(false)} />}
      >
        {rows.map(draftRow)}
      </Sheet>
      <ConfirmDialog
        title="Delete saved draft?"
        visible={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!userId || !removing) return;
          const { row, epoch } = removing;
          await discardCreationDraft(
            userId,
            row.token,
            () => getViewerEpoch() === epoch,
          );
          if (getViewerEpoch() !== epoch) return;
          setRemoving(null);
          await load();
        }}
        confirmLabel="Delete draft"
        cancelLabel="Keep draft"
        closeOnConfirm={false}
        destructive
      >
        <Txt>“{removing?.row.title}” will be removed from this device.</Txt>
        <Txt muted>Templates and published Beacons stay as they are.</Txt>
      </ConfirmDialog>
    </View>
  );
}
