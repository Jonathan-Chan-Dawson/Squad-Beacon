import React, { useEffect, useState } from "react";
import { CommunityCover } from "../components/CommunityCard";
import { Pressable, Share, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, List, Plus } from "lucide-react-native";
import { communityTypePlural } from "@/src/features/social/communityPresentation";
import { useBeacon } from "@/src/shared/store";
import { openGuestEntry } from "@/src/features/auth/guestEntry";
import { inviteContact } from "@/src/platform/contacts";
import { friendInviteMessage } from "../friendInvite";
import { InviteQR } from "../InviteQR";
import { CommunicationHub, type ChatFilter } from "../CommunicationHub";
import { PrivateListsSheet } from "../components/PrivateListsSheet";
import type { PeopleListSelection } from "../privateLists";
import { HubHeader } from "@/src/shared/HubHeader";
import { Action, Button, Field, Sheet, Txt, useTheme } from "@/src/shared/ui";

export default function MessagingHubScreen({
  communities = false,
  directory = false,
}: {
  communities?: boolean;
  directory?: boolean;
}) {
  const { styles, colors, tokens, semanticColors } = useTheme();
  const params = useLocalSearchParams<{
    tab?: string;
    peopleLists?: string;
    new?: string;
    section?: string;
    type?: string;
    discover?: string;
  }>();
  const focusedType = directory
    ? params.type === "organization" || params.type === "space"
      ? params.type
      : "squad"
    : undefined;
  const [exploring, setExploring] = useState(params.discover === "yes");
  const discoverOnly = directory ? params.discover === "yes" : exploring;
  const { data, userId, act, demo } = useBeacon();
  const [section, setSection] = useState<"Chats" | "Communities">(
    directory ||
      communities ||
      params.section === "Communities" ||
      params.tab === "Organizations"
      ? "Communities"
      : "Chats",
  );
  const [filter, setFilter] = useState<ChatFilter>(
    params.tab === "Friends" ? "Friends" : "All",
  );
  const [selection, setSelection] = useState<PeopleListSelection | null>(null);
  const [listsOpen, setListsOpen] = useState(params.peopleLists === "yes");
  const [newChat, setNewChat] = useState(params.new === "yes");
  const [queries, setQueries] = useState({ Chats: "", Communities: "", Explore: "" });
  const [createSpace, setCreateSpace] = useState(false);
  const [createOrganization, setCreateOrganization] = useState(false);
  const [squadOpen, setSquadOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const me = data.profiles.find((profile) => profile.id === userId);
  if (
    selection?.startsWith("custom:") &&
    userId &&
    data.viewer_id === userId &&
    !data.lists.some(
      (list) => list.owner_id === userId && selection === `custom:${list.id}`,
    )
  )
    setSelection(null);
  const routeKey = JSON.stringify([
    params.section,
    params.tab,
    params.peopleLists,
    params.discover,
  ]);
  const [lastRoute, setLastRoute] = useState(routeKey);
  if (lastRoute !== routeKey) {
    setLastRoute(routeKey);
    if (params.discover === "yes") setExploring(true);
    if (params.section === "Communities" || params.tab === "Organizations")
      setSection("Communities");
    if (params.tab === "Friends") {
      setSection("Chats");
      setFilter("Friends");
      setSelection(null);
    }
    if (params.tab === "Chats") setSection("Chats");
    if (params.peopleLists === "yes") setListsOpen(true);
  }
  useEffect(() => {
    if (params.tab === "Pings") {
      router.setParams({ tab: undefined });
      router.push("/responses");
    }
  }, [params.tab]);
  function changeFilter(next: ChatFilter) {
    setFilter(next);
    if (next !== "Friends") setSelection(null);
  }
  function openNewMenu(open: boolean) {
    if (open && !userId)
      openGuestEntry("/squads", section === "Chats" ? "chats" : "squads", undefined, { section, new: "yes" });
    else setNewChat(open);
  }
  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      {!focusedType ? <HubHeader title="Squads" showActions={!!userId} testID="squads-header-column" /> : null}
      <View
        testID="chats-content-column"
        style={{
          flex: 1,
          minHeight: 0,
          width: "100%",
          maxWidth: tokens.layout.contentMaxWidth,
          alignSelf: "center",
        }}
      >
        {focusedType ? (
          <View
            style={[
              styles.row,
              { paddingHorizontal: tokens.layout.screenGutter, gap: 12 },
            ]}
          >
            <HeaderAction
              label="Back"
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace("/communities");
              }}
            >
              <ArrowLeft size={20} color={colors.ink} />
            </HeaderAction>
            <Text accessibilityRole="header" style={styles.h2}>
              {discoverOnly ? "Discover " : "Your "}
              {communityTypePlural(focusedType)}
            </Text>
          </View>
        ) : (
          <View
            style={{
              paddingHorizontal: tokens.layout.screenGutter,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <View
              testID="messaging-primary-tabs"
              style={{
                flexDirection: "row", flex: 1, minWidth: 0, gap: 3,
              }}
            >
              {(["Chats", "Communities"] as const).map((destination) => (
                <Pressable
                  key={destination}
                  accessibilityRole="button"
                  accessibilityLabel={destination}
                  accessibilityState={{ selected: section === destination }}
                  aria-pressed={section === destination}
                  style={({ pressed }) => ({
                    flex: 1, minWidth: 0, minHeight: 44, alignItems: "center", justifyContent: "center",
                    opacity: pressed ? 0.75 : 1,
                  })}
                  onPress={() => {
                    setSection(destination);
                    if (params.section || params.tab)
                      router.setParams({ section: undefined, tab: undefined });
                  }}
                >
                  <Text maxFontSizeMultiplier={tokens.type.denseMaxMultiplier} style={{
                    backgroundColor: section === destination ? semanticColors.surfaceSelected : semanticColors.surface,
                    borderRadius: 10, overflow: "hidden", alignSelf: "stretch", paddingVertical: 8, lineHeight: 19,
                    color: section === destination ? colors.ink : colors.muted, fontSize: 13, textAlign: "center",
                    fontWeight: section === destination ? "700" : "500",
                  }}>{destination}</Text>
                </Pressable>
              ))}
            </View>
            {section === "Chats" ? (
              <HeaderAction
                label="Private Lists"
                onPress={() => userId ? setListsOpen(true) : openGuestEntry("/squads", "chats", undefined, { peopleLists: "yes" })}
              >
                <List size={20} color={colors.muted} />
              </HeaderAction>
            ) : null}
          </View>
        )}
        {!focusedType && section === "Communities" && (
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 4, paddingHorizontal: tokens.layout.screenGutter }}>
            {(["Mine", "Explore"] as const).map(scope => {
              const selected = (scope === "Explore") === exploring;
              return (
                <Pressable key={scope} accessibilityRole="button" accessibilityLabel={scope === "Explore" ? "Explore Communities" : scope}
                  accessibilityState={{ selected }} aria-pressed={selected}
                  onPress={() => {
                    setExploring(scope === "Explore");
                    if (params.discover) router.setParams({ discover: undefined });
                  }}
                  style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 9,
                    borderBottomWidth: 2, borderBottomColor: selected ? semanticColors.accent : "transparent" }}>
                  <Text style={{ color: selected ? colors.ink : colors.muted, fontSize: 14, fontWeight: selected ? "700" : "500" }}>{scope}</Text>
                </Pressable>
              );
            })}
            <Pressable accessibilityRole="button" accessibilityLabel="Create community" onPress={() => openNewMenu(true)}
              style={{ marginLeft: "auto", minHeight: 44, flexDirection: "row", alignItems: "center", gap: 3 }}>
              <Plus size={16} color={semanticColors.accent} />
              <Text style={{ color: semanticColors.accent, fontSize: 13, fontWeight: "700" }}>Create community</Text>
            </Pressable>
          </View>
        )}
        <CommunicationHub
          focusedType={focusedType}
          discoverOnly={discoverOnly}
          initialSection={section}
          section={section}
          onSectionChange={setSection}
          conversationFilter={filter}
          onConversationFilterChange={changeFilter}
          activeList={selection}
          onClearList={() => setSelection(null)}
          searchOpen
          query={queries[section === "Communities" && discoverOnly ? "Explore" : section]}
          onQueryChange={(query, destination = section) =>
            setQueries((previous) => ({ ...previous, [destination === "Communities" && discoverOnly ? "Explore" : destination]: query }))
          }
          queries={discoverOnly ? { ...queries, Communities: queries.Explore } : queries}
          onSearchOpenChange={() => {}}
          newMenuOpen={!!userId && newChat}
          onNewMenuOpenChange={openNewMenu}
          createSpaceOpen={createSpace}
          onCreateSpaceOpenChange={setCreateSpace}
          createOrganizationOpen={createOrganization}
          onCreateOrganizationOpenChange={setCreateOrganization}
          openSquad={(id) =>
            router.push({ pathname: "/squad/[id]", params: { id } })
          }
          findFriends={() => router.push("/find-friends")}
          inviteFriends={() => setInviteOpen(true)}
          createSquad={() => {
            setName("");
            setDescription("");
            setSquadOpen(true);
          }}
        />
      </View>
      <PrivateListsSheet
        visible={!!userId && listsOpen}
        onClose={() => {
          setListsOpen(false);
          if (params.peopleLists) router.setParams({ peopleLists: undefined });
        }}
        onSelect={(next) => {
          setSelection(next);
          setFilter("Friends");
          setSection("Chats");
        }}
      />
      <Sheet
        title="Create a Squad"
        visible={squadOpen}
        onClose={() => setSquadOpen(false)}
      >
        <CommunityCover compact type="squad" name={name || "Your Squad"}>
          <Txt muted>Plan and chat with your people.</Txt>
        </CommunityCover>
        <Field label="Name" placeholder="Friday night crew" value={name} onChangeText={setName} />
        <Field
          label="What brings you together?"
          placeholder="Weekend games and coffee"
          multiline
          value={description}
          onChangeText={setDescription}
        />
        <Action
          title="Create"
          run={async () => {
            if (!name.trim()) throw new Error("Enter a name.");
            await act("create_squad", { name: name.trim(), description });
            setSquadOpen(false);
          }}
        />
      </Sheet>
      <Sheet
        title="Invite friends"
        visible={inviteOpen}
        onClose={() => setInviteOpen(false)}
      >
        <Txt muted>
          Find someone by username, choose a contact, or share your invitation.
        </Txt>
        <Button
          secondary
          title="Find by username"
          onPress={() => {
            setInviteOpen(false);
            router.push("/find-friends");
          }}
        />
        <Action
          secondary
          title="Connect with a contact"
          run={async () => {
            if (demo || !me)
              throw new Error("Sign in on your phone to invite a contact.");
            await inviteContact(me.username);
          }}
        />
        {me && data.viewer_id === userId ? (
          <>
            <InviteQR username={me.username} />
            <Action
              secondary
              title="Share my invitation link"
              run={() => Share.share({ message: friendInviteMessage(me.username) })}
            />
          </>
        ) : null}
      </Sheet>
    </SafeAreaView>
  );
}

function HeaderAction({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        minWidth: 44,
        minHeight: 44,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {children}
    </Pressable>
  );
}
