import {useForegroundSharing} from "./useForegroundSharing";
import {reconcileDemoBoosts} from "@/src/features/people/squadBoosts";
import { pauseDemoPremiumRoutines, type PremiumTier } from "./entitlements";
import { randomUUID } from "expo-crypto";
import { demoRoutineCalendar, parseRoutineCalendarResult, validateRoutineCalendarRange, type RoutineCalendarRange, type RoutineCalendarResult } from "@/src/features/beacons/calendarRoutineProjection";
import { applyConfirmedBookmark } from "@/src/features/beacons/moduleCollections";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AppState, Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { normalizeProfileQuery, parseProfileContentPage, profilePermissionKey, selectProfileContent, type ProfileContentQuery, type ProfileContentPage } from "@/src/features/profile/profileContent";
import * as Network from "expo-network";
import type { Session } from "@supabase/supabase-js";
import { supabase, rpc, clearPendingRequests } from "@/src/shared/supabase";
import { DEMO_ID, demoAction, makeDemo } from "@/src/shared/demo";
import type { DemoScenario } from "@/src/features/onboarding/scenarios";
import { firstSuccessCandidate } from "@/src/features/onboarding/presentation";
import { reportOnboardingSuccess } from "@/src/features/onboarding/progress";
import { actionNoticeFor, type ActionNoticeKind } from "./actionNotice";
import { clearEntryIntent } from "@/src/features/auth/entryIntent";
import { requestSignIn } from "@/src/features/auth/navigation";
import { clearAuthLink } from "@/src/features/auth/authLink";
import {
  normalizeActivityHistoryQuery,
  parseActivityHistoryPage,
  searchActivityHistoryInData,
  type ActivityHistoryPage,
  type ActivityHistoryQuery,
} from "@/src/features/beacons/activityHistory";
import {
  Data,
  Payload,
  emptyData,
  normalizeData,
  type Profile,
} from "@/src/shared/types";
import { clearPush, stopDeviceLocation } from "@/src/platform/device";
import {
  normalizeSocialDirectoryQuery,
  getCommunitySummary,
  parseCommunityProfileSummary,
  searchSocialDirectoryInData,
  type SocialDirectoryQuery,
} from "@/src/features/social/directory";
import {
  parseSocialDirectoryRows,
  type SocialDirectorySummary,
  type SocialEntityType,
} from "@/src/features/social/types";
type Store = {
  data: Data;
  userId: string | null;
  demo: boolean;
  demoScenario: DemoScenario;
  setDemoTier: (tier: PremiumTier) => void;
  switchDemoScenario: (scenario: DemoScenario) => void;
  loading: boolean;
  error: string | null;
  session: Session | null;
  refresh: () => Promise<void>;
  getCurrentProfile: () => Profile | null;
  getCurrentData: () => Data | null;
  getViewerEpoch: () => number;
  viewerEpoch: number;
  locationUnavailable?: boolean;
  actionNotice: { kind: ActionNoticeKind; id: number } | null;
  dismissActionNotice: () => void;
  act: (action: string, payload?: Payload, requestId?: string, deferPlanningRefresh?: boolean) => Promise<Record<string, unknown>>;
  loadRoutineCalendar: (range: RoutineCalendarRange) => Promise<RoutineCalendarResult>;
  searchDirectory: (
    input: SocialDirectoryQuery,
  ) => Promise<SocialDirectorySummary[]>;
  loadCommunitySummary: (
    type: SocialEntityType,
    id: string,
  ) => Promise<SocialDirectorySummary | null>;
  loadActivityHistory: (input?: ActivityHistoryQuery) => Promise<ActivityHistoryPage>;
  loadProfileContent: (input: ProfileContentQuery) => Promise<ProfileContentPage>;
  startDemo: () => void;
  signOut: () => Promise<void>;
};
const Context = createContext<Store | null>(null);
export function BeaconProvider({ children }: { children: React.ReactNode }) {
  const [data, setDataState] = useState<Data>(emptyData),
    [demo, setDemo] = useState(false),
    [session, setSession] = useState<Session | null>(null),
    [loading, setLoading] = useState(!!supabase),
    [error, setError] = useState<string | null>(null);
  const dataRef = useRef(data);
  const sessionRef = useRef(session);
  const [demoScenario, setDemoScenario] = useState<DemoScenario>("populated");
  const demoRequests = useRef(new Map<string, Record<string, unknown>>());
  const setData = useCallback((next: Data) => {
    // Sequential actions can reuse a callback before React commits the next render.
    dataRef.current = next;
    setDataState(next);
  }, []);
  const getCurrentProfile = useCallback(() => {
    const viewer = demo ? DEMO_ID : (session?.user.id ?? null);
    const snapshot = dataRef.current;
    if (!viewer || snapshot.viewer_id !== viewer ||
      (!demo && sessionRef.current?.user.id !== viewer)) return null;
    const profile = snapshot.profiles.find((person) => person.id === viewer);
    return profile ? structuredClone(profile) : null;
  }, [demo, session?.user.id]);
  const getCurrentData = useCallback(() => {
    const viewer = demo ? DEMO_ID : sessionRef.current?.user.id;
    return viewer && dataRef.current.viewer_id === viewer ? structuredClone(dataRef.current) : null;
  },[demo]);
  const epoch = useRef(0),
    fetchId = useRef(0);
  const [viewerEpoch, setViewerEpoch] = useState(0);
  const viewerEpochRef = useRef(0);
  const [notice, setNotice] = useState<{ kind: ActionNoticeKind; epoch: number; id: number } | null>(null);
  const noticeId = useRef(0);
  const voteNotices = useRef({ epoch: 0, votes: 0 });
  const seenFirstConnection = useRef(new Set<string>());
  const dismissActionNotice = useCallback(() => setNotice(null), []);
  const reportActionFeedback = useCallback((before: Data, after: Data, viewer: string, action: string, payload: Payload) => {
    const successKey = firstSuccessCandidate(before, after, viewer, action);
    let kind = actionNoticeFor(before, after, viewer, action, payload);
    if (kind === "beacon" && successKey === "success.firstBeacon.v1") kind = "firstBeacon";
    const currentEpoch = viewerEpochRef.current;
    const connection = after.demo_session_id ?? viewer;
    if (successKey === "success.firstConnection.v1" && !seenFirstConnection.current.has(connection)) {
      seenFirstConnection.current.add(connection);
      const id = ++noticeId.current;
      void (async () => {
        if (!after.is_demo) {
          const key = `beacon.firstConnectionNotice.${viewer}`;
          try {
            if (Platform.OS === "web") {
              if (localStorage.getItem(key)) return;
              localStorage.setItem(key, "1");
            } else {
              if (await SecureStore.getItemAsync(key)) return;
              await SecureStore.setItemAsync(key, "1");
            }
          } catch {
            // Session deduplication still applies if device storage is unavailable.
          }
        }
        if (viewerEpochRef.current === currentEpoch && noticeId.current === id)
          setNotice({ kind: "friend", epoch: currentEpoch, id });
      })();
    }
    if (kind === "voted") {
      if (voteNotices.current.epoch !== currentEpoch)
        voteNotices.current = { epoch: currentEpoch, votes: 0 };
      if (++voteNotices.current.votes % 3 !== 0) kind = null;
    }
    if (kind) {
      const next = { kind, epoch: currentEpoch, id: ++noticeId.current };
      setNotice((previous) => next.kind === "voted" && previous?.epoch === currentEpoch ? previous : next);
    }
    if (successKey) reportOnboardingSuccess({
      viewer, epoch: currentEpoch, key: successKey,
      quiet: !!kind || successKey === "success.firstConnection.v1",
    });
  }, []);
  const getViewerEpoch = useCallback(() => viewerEpochRef.current, []);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const generation = epoch.current;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active || generation !== epoch.current) return;
      sessionRef.current = data.session;
      setSession(data.session);
      if (error) setError(error.message);
      setLoading(!!data.session);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === "SIGNED_OUT" || event === "SIGNED_IN" || event === "PASSWORD_RECOVERY" ||
        sessionRef.current?.user.id !== next?.user.id) {
        epoch.current++;
        viewerEpochRef.current++;
        setViewerEpoch(viewerEpochRef.current);
        setData(emptyData());
        clearPendingRequests();
        if (event === "SIGNED_OUT") { clearEntryIntent(); clearAuthLink(); }
      }
      sessionRef.current = next;
      setSession(next);
      setDemo(false);
      if (event === "SIGNED_OUT") { setLoading(false); setError(null); }
      if (next && event !== "TOKEN_REFRESHED" && event !== "USER_UPDATED") setLoading(true);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, [setData]);
  const completedFetch = useRef(0);
  const refresh = useCallback(async () => {
    if (demo || !session || !supabase) return;
    const generation = epoch.current,
      sequence = ++fetchId.current;
    const [{ data: next, error: failure }, { data: recipients }] =
      await Promise.all([
        supabase.rpc("beacon_snapshot"),
        supabase.rpc("beacon_location_recipients"),
      ]);
    if (generation !== epoch.current || sequence !== fetchId.current) return;
    if (failure) {
      setData(emptyData());
      setError(failure.message);
    } else {
      // First sign-in can precede profile creation. Presence needs an existing owner.
      if (next?.capabilities?.living_activity === true &&
          next.profiles?.some((profile: { id: string }) => profile.id === session.user.id)) {
        const result=await supabase.rpc("beacon_action",{action:"reconcile_current_activity",payload:{},request_id:randomUUID()});
        if (generation !== epoch.current || sequence !== fetchId.current) return;
        if (!result.error) {
          const updated=await supabase.rpc("beacon_snapshot");
          if (generation !== epoch.current || sequence !== fetchId.current) return;
          if (!updated.error) Object.assign(next,updated.data);
        }
      }
      setData({
        ...normalizeData(next),
        viewer_id: session.user.id,
        location_recipients: recipients ?? [],
      });
      setError(null);
    }
    completedFetch.current = sequence;
    setLoading(false);
  }, [session, demo, setData]);
  const loadRoutineCalendar = useCallback(async (input: RoutineCalendarRange) => {
    const range=validateRoutineCalendarRange(input);
    if (demo) return demoRoutineCalendar(dataRef.current,DEMO_ID,range,Date.now());
    if (!session || !supabase || dataRef.current.viewer_id!==session.user.id) throw new Error("Refresh your profile before loading Routine dates.");
    const viewer=session.user.id, generation=epoch.current;
    const {data: result,error: failure}=await supabase.rpc("calendar_routine_occurrences",{start_on:range.startOn,end_on:range.endOn});
    const {data: auth}=await supabase.auth.getSession();
    if (generation!==epoch.current || auth.session?.user.id!==viewer || dataRef.current.viewer_id!==viewer) throw new Error("Your calendar session changed. Refresh to continue.");
    if (failure) throw new Error(failure.code==="PGRST202" || failure.code==="42883" ? "Routine calendar needs a backend update; existing activities remain available." : failure.message);
    return parseRoutineCalendarResult(result,viewer,range);
  },[demo,session]);
  const searchDirectory = useCallback(
    async (input: SocialDirectoryQuery) => {
      const query = normalizeSocialDirectoryQuery(input);
      if (!query) return [];
      if (demo) return searchSocialDirectoryInData(data, DEMO_ID, query);
      if (!session || !supabase || data.viewer_id !== session.user.id)
        return [];
      const viewerId = session.user.id;
      const generation = epoch.current;
      const { data: rows, error: failure } = await supabase.rpc(
        "social_directory_search",
        {
          p_query: query.query,
          p_entity_type: query.entityType ?? "all",
          p_page_size: query.pageSize ?? 20,
          p_page_offset: query.pageOffset ?? 0,
          p_parent_type: query.parentType ?? null,
          p_parent_id: query.parentId ?? null,
        },
      );
      const { data: currentAuth } = await supabase.auth.getSession();
      if (
        generation !== epoch.current ||
        currentAuth.session?.user.id !== viewerId ||
        !session ||
        session.user.id !== viewerId
      )
        return [];
      if (failure) throw new Error(failure.message);
      return parseSocialDirectoryRows(rows);
    },
    [data, demo, session],
  );
  const loadCommunitySummary = useCallback(
    async (type: SocialEntityType, id: string) => {
      if (demo) return getCommunitySummary(type, id, dataRef.current, DEMO_ID);
      const snapshot = dataRef.current;
      if (!id || id.length > 100 || !session || !supabase || snapshot.viewer_id !== session.user.id)
        return null;
      const viewerId = session.user.id;
      const generation = epoch.current;
      const { data: rows, error: failure } = await supabase.rpc(
        "community_profile_summary",
        { p_entity_type: type, p_entity_id: id },
      );
      const { data: currentAuth } = await supabase.auth.getSession();
      if (
        generation !== epoch.current ||
        currentAuth.session?.user.id !== viewerId ||
        !session ||
        session.user.id !== viewerId ||
        dataRef.current.viewer_id !== viewerId ||
        dataRef.current !== snapshot
      )
        return null;
      if (failure) throw new Error(failure.message);
      return parseCommunityProfileSummary(rows, type, id);
    },
    [demo, session],
  );
  const loadActivityHistory = useCallback(async (input: ActivityHistoryQuery = {}) => {
    const query = normalizeActivityHistoryQuery(input);
    if (demo) return searchActivityHistoryInData(dataRef.current, DEMO_ID, query);
    if (!session || !supabase || dataRef.current.viewer_id !== session.user.id)
      throw new Error("Refresh your profile before loading activity history.");
    const viewer = session.user.id;
    const generation = epoch.current;
    const { data: result, error: failure } = await supabase.rpc("activity_history_page", {
      p_query: query.query || null,
      p_cursor: query.cursor,
      p_page_size: query.pageSize,
    });
    const { data: currentAuth } = await supabase.auth.getSession();
    if (
      generation !== epoch.current ||
      currentAuth.session?.user.id !== viewer ||
      !session ||
      session.user.id !== viewer ||
      dataRef.current.viewer_id !== viewer
    )
      throw new Error("Your activity history session changed. Refresh to continue.");
    if (failure) throw new Error(failure.message);
    return parseActivityHistoryPage(result);
  }, [demo, session]);
  const loadProfileContent = useCallback(
    async (input: ProfileContentQuery) => {
      const query = normalizeProfileQuery(input);
      const snapshot = dataRef.current;
      if (demo) return selectProfileContent(snapshot, DEMO_ID, query);
      if (!session || !supabase || snapshot.viewer_id !== session.user.id)
        throw new Error("Refresh your profile before loading experiences.");
      const viewer = session.user.id;
      const generation = epoch.current;
      const { data: result, error: failure } = await supabase.rpc(
        "profile_content_page",
        {
          p_person: query.personId,
          p_filter: query.filter,
          p_query: query.query || null,
          p_cursor: query.cursor,
          p_page_size: query.pageSize,
        },
      );
      const { data: auth } = await supabase.auth.getSession();
      if (
        generation !== epoch.current ||
        auth.session?.user.id !== viewer ||
        profilePermissionKey(dataRef.current) !== profilePermissionKey(snapshot)
      )
        throw new Error("Your profile access changed. Please retry.");
      if (failure) throw new Error(failure.message);
      return parseProfileContentPage(result);
    },
    [demo, session],
  );
  useEffect(() => {
    if (demo || !session || !supabase) return;
    let active = true;
    // Defer the initial read, and do not start it after this account unmounts.
    void Promise.resolve().then(() => { if (active) void refresh(); });
    const timer = setInterval(() => {
      // A slow snapshot must be allowed to finish. Starting a newer poll
      // invalidates the older result, even if it is the initial sign-in read.
      if (completedFetch.current === fetchId.current &&
          (AppState.currentState === "active" || AppState.currentState == null))
        void refresh();
    }, 15000);
    const channel = supabase
      .channel("inbox-" + session.user.id)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notices",
          filter: "recipient_id=eq." + session.user.id,
        },
        () => {
          void refresh();
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "group_messages",
        },
        () => {
          void refresh();
        },
      )
      .on("postgres_changes", {event:"*",schema:"public",table:"plan_stops"},()=>{void refresh();})
      .on("postgres_changes", {event:"*",schema:"public",table:"plans"},()=>{void refresh();})
      .on("postgres_changes", {event:"*",schema:"public",table:"planning_threads"},()=>{void refresh();})
      .on("postgres_changes", {event:"*",schema:"public",table:"planning_availability"},()=>{void refresh();})
      .on("postgres_changes", {event:"*",schema:"public",table:"planning_approval_ballots"},()=>{void refresh();})
      .subscribe();
    const listener = AppState.addEventListener("change", (state) => {
      epoch.current++;
      setData(emptyData());
      setLoading(true);
      clearPendingRequests();
      if (state === "active") {
        supabase!.auth.startAutoRefresh();
        void refresh();
      } else supabase!.auth.stopAutoRefresh();
    });
    return () => {
      active = false;
      clearInterval(timer);
      listener.remove();
      void supabase!.removeChannel(channel);
    };
  }, [session, demo, refresh, setData]);
  const act = useCallback(
    async (action: string, payload: Payload = {}, requestId?: string, deferPlanningRefresh = false) => {
      if (!demo && action.startsWith("demo_rewards_"))
        throw new Error("Open the demo to use demo Coins.");
      if (demo) {
        const baseData = dataRef.current;
        if (baseData.viewer_id !== DEMO_ID)
          throw new Error(
            "The demo session ended. Open the demo again to continue.",
          );
        const atomic = action === "create_activity_with_invitees" || action === "create_plan_beacon_with_invitees";
        const requestKey = requestId ? `${DEMO_ID}:${action}:${requestId}` : "";
        if (requestKey && demoRequests.current.has(requestKey)) return demoRequests.current.get(requestKey)!;
        let next: Data;
        try { next = demoAction(baseData, action, payload); }
        catch (failure) {
          if ((atomic || action === "rsvp") && failure instanceof Error) Object.assign(failure,{definitive:true});
          throw failure;
        }
        // Keep the action snapshot synchronous, but let the tapped control paint first.
        if (action === "save_beacon" || action === "demo_rewards_tap") {
          React.startTransition(() => setData(next));
        } else setData(next);
        if (action === "demo_rewards_tap" && next.demo_rewards) {
          return {
            coin_units: next.demo_rewards.balance - (baseData.demo_rewards?.balance ?? 0),
            unlocked: !baseData.demo_rewards?.stage && !!next.demo_rewards.stage,
          };
        }
        reportActionFeedback(baseData, next, DEMO_ID, action, payload);
        if (atomic) {
          const created=next.activities.find((item)=>!baseData.activities.some((previous)=>previous.id===item.id));
          const result={id:created?.id,event:action,committed:true,invited_ids:payload.invitee_ids};
          if (requestKey) demoRequests.current.set(requestKey,result);
          return result;
        }
        if (["save_activity_note","end_activity_note","update_presence","reconcile_current_activity"].includes(action)) {
          const note=next.activities.find(a => a.owner_id===DEMO_ID && a.solo_purpose==="activity_note" && (!baseData.activities.some(b => b.id===a.id) || a.id===payload.id));
          const result={event:action,id:note?.id ?? payload.id,committed:true};
          if(requestKey) demoRequests.current.set(requestKey,result);
          return result;
        }
        if (action === "save_status_note" || action === "clear_status_notes") {
          const created = next.activities.find((item) => !baseData.activities.some((old) => old.id === item.id));
          const edited = next.activities.find((item) => baseData.activities.some((old) => old.id === item.id && old.status === "scheduled" && item.status === "scheduled" && (old.title !== item.title || old.ends_at !== item.ends_at)));
          const source = baseData.activities.filter((item) => item.owner_id === DEMO_ID && item.mode === "solo" && item.status === "scheduled" && Date.parse(item.starts_at) <= Date.now() && Date.parse(item.ends_at) > Date.now()).sort((a,b) => b.starts_at.localeCompare(a.starts_at))[0];
          const cleared = baseData.activities.filter((old) => old.status === "scheduled" && next.activities.some((item) => item.id === old.id && item.status === "cancelled")).length;
          return { event: action, cleared_count: cleared, ...(action === "save_status_note" ? { id: created?.id ?? edited?.id ?? payload.source_id ?? source?.id } : {}) };
        }
        if (action === "react_status") return { event: action, id: payload.id };
        if (action === "join_public_beacon") return { status: next.rsvps.find(row => row.activity_id === payload.activity_id && row.user_id === DEMO_ID)?.status ?? "going" };
        if (action === "create_space") {
          const space = next.spaces.find(
            (item) => !baseData.spaces.some((old) => old.id === item.id),
          );
          return space ? { id: space.id, space_id: space.id } : {};
        }
        if (action === "create_space_from_squads") {
          const space = next.spaces.find(
            (item) => !baseData.spaces.some((old) => old.id === item.id),
          );
          return space
            ? {
                id: space.id,
                space_id: space.id,
                linked_squad_count: next.space_squads.filter(
                  (row) => row.space_id === space.id,
                ).length,
              }
            : {};
        }
        if (action === "organize_squad_into_space") {
          const space = next.spaces.find(
            (item) => !baseData.spaces.some((old) => old.id === item.id),
          );
          if (!space) return {};
          const sourceSquadId = String(payload.squad_id ?? "");
          return {
            id: space.id,
            space_id: space.id,
            source_squad_id: sourceSquadId,
            copied_member_count: next.space_members.filter(
              (row) =>
                row.space_id === space.id && row.user_id !== space.owner_id,
            ).length,
            skipped_member_count: Math.max(
              0,
              baseData.squad_members.filter(
                (row) =>
                  row.squad_id === sourceSquadId &&
                  row.user_id !== space.owner_id,
              ).length -
                next.space_members.filter(
                  (row) =>
                    row.space_id === space.id && row.user_id !== space.owner_id,
                ).length,
            ),
          };
        }
        if (action === "create_organization") {
          const organization = next.organizations.find(
            (item) => !baseData.organizations.some((old) => old.id === item.id),
          );
          return organization
            ? { id: organization.id, organization_id: organization.id }
            : {};
        }
        if (["add_plan_stop","save_living_plan_template"].includes(action)) {
          const row = action === "add_plan_stop" ? next.plan_stops?.find(s=>!baseData.plan_stops?.some(old=>old.id===s.id)) : next.plan_templates.find(s=>!baseData.plan_templates.some(old=>old.id===s.id));
          const result = row ? {id:row.id,plan_id:payload.plan_id} : {};
          if(requestKey) demoRequests.current.set(requestKey,result);
          return result;
        }
        if (action === "create_activity" || action === "create_plan_beacon") {
          const activity = next.activities.find(
            (item) => !baseData.activities.some((old) => old.id === item.id),
          );
          const result=activity ? { id: activity.id } : {};
          if(requestKey)demoRequests.current.set(requestKey,result);
          return result;
        }
        if (action === "save_plan_editor" || action === "schedule_plan_editor") {
          const plan = next.plans.find(p => p.id === payload.plan_id) ?? next.plans.find(p => !baseData.plans.some(old => old.id === p.id));
          const result = plan ? { id: plan.id, plan_id: plan.id, revision: plan.revision ?? 0, publications: Object.fromEntries((next.plan_stops ?? []).filter(s=>s.plan_id===plan.id && s.activity_id).map(s=>[s.id,s.activity_id])) } : {};
          if (requestKey) demoRequests.current.set(requestKey,result);
          return result;
        }
        if (action === "create_living_plan" || action === "create_plan" || action === "run_routine_once" || action === "run_routine_now") {
          const plan = next.plans.find(
            (item) => !baseData.plans.some((old) => old.id === item.id),
          );
          const result = plan ? { id: plan.id, plan_id: plan.id, occurrence_plan_id: plan.id } : {};
          if(requestKey) demoRequests.current.set(requestKey,result);
          return result;
        }
        if (action === "create_routine" || action === "repeat_beacon") {
          const routine = next.plan_routines.find(item=>!baseData.plan_routines.some(old=>old.id===item.id)) ?? next.plan_routines.find(item=>item.status!=="ended"&&(action==="create_routine"?item.plan_id===payload.plan_id:next.plans.some(p=>p.id===item.plan_id&&p.routine_source&&p.owner_id===DEMO_ID&&next.plan_stops?.some(s=>s.plan_id===p.id&&s.activity_id===payload.activity_id))));
          const result=routine?{id:routine.id,plan_id:routine.plan_id,next_occurrence_on:routine.next_occurrence_on}:{};
          if(requestKey)demoRequests.current.set(requestKey,result);
          return result;
        }

        if (action === "send_group_message") {
          const message = next.group_messages.find(
            (item) =>
              !baseData.group_messages.some((old) => old.id === item.id),
          );
          return message
            ? {
                id: message.id,
                scope: message.scope,
                organization_id: message.organization_id,
                squad_id: message.squad_id,
                created_at: message.created_at,
              }
            : {};
        }
        if (action === "mark_group_chat_read") {
          const scope = payload.scope;
          const row = next.group_message_reads.find(
            (item) =>
              item.user_id === next.viewer_id &&
              item.scope === scope &&
              (scope === "organization"
                ? item.organization_id === payload.organization_id
                : item.squad_id === payload.squad_id),
          );
          return row
            ? {
                scope: row.scope,
                organization_id: row.organization_id,
                squad_id: row.squad_id,
                read_at: row.last_read_at,
              }
            : {};
        }
        if (action === "create_planning_thread") {
          const thread =
            next.planning_threads.find((item) => item.id === payload.id) ??
            next.planning_threads.find(
              (item) =>
                !baseData.planning_threads.some((old) => old.id === item.id),
            );
          const result=thread ? { id: thread.id, status: thread.status } : {};
          if(requestKey)demoRequests.current.set(requestKey,result);
          return result;
        }
        if (action === "claim_planning_host") {
          const claim = next.planning_claims?.find(c => c.thread_id === payload.thread_id && c.user_id === next.viewer_id);
          const thread = next.planning_threads.find(t=>t.id===payload.thread_id);
          return thread?.materialized_activity_id ? {id:thread.materialized_activity_id,already_published:true} : {thread_id:payload.thread_id,claim_token:claim?.token,expires_at:claim?.expires_at};
        }
        if (action === "publish_planning_beacon") {
          const thread=next.planning_threads.find(t=>t.id===payload.thread_id);
          return {id:thread?.materialized_activity_id,activity_id:thread?.materialized_activity_id,already_published:baseData.planning_threads.some(t=>t.id===payload.thread_id&&!!t.materialized_activity_id)};
        }
        if (action === "convert_planning_ping") {
          const thread = next.planning_threads.find(
            (item) => item.id === payload.thread_id,
          );
          return thread?.materialized_activity_id
            ? {
                id: thread.materialized_activity_id,
                activity_id: thread.materialized_activity_id,
                status: thread.status,
              }
            : {};
        }
        if (action === "add_council_proposal") {
          const proposal =
            next.planning_proposals.find((item) => item.id === payload.id) ??
            next.planning_proposals.find(
              (item) =>
                !baseData.planning_proposals.some((old) => old.id === item.id),
            );
          const result=proposal ? { id: proposal.id, thread_id: proposal.thread_id } : {};
          if(requestKey)demoRequests.current.set(requestKey,result);
          return result;
        }
        if (
          action === "resolve_planning_thread" ||
          action === "replace_council_winner"
        ) {
          const thread = next.planning_threads.find(
            (item) => item.id === payload.thread_id,
          );
          return {
            id: thread?.materialized_activity_id ?? null,
            activity_id: thread?.materialized_activity_id ?? null,
            status: thread?.status,
            winner_proposal_id: thread?.winner_proposal_id ?? null,
          };
        }
        return {};
      }
      if (!session) { requestSignIn(); throw new Error("Sign in to continue."); }
      const generation = epoch.current;
      const viewer = session.user.id;
      const beforeAction = dataRef.current;
      const profileAction = action === "onboard" || action === "save_profile";
      const atomicCreation = action === "create_activity_with_invitees" || action === "create_plan_beacon_with_invitees";
      const actorScoped = action === "save_beacon" || action.startsWith("location_") || action === "set_notification_preference" || action === "send_message" || action === "send_group_message" || /(?:boost|checklist|supply|tool_config|tool_preset|journal_details|memory_recap|beacon_topic|beacon_map_icon)/.test(action) || action === "save_template" || action === "delete_template" || action.includes("plan") || action.includes("routine") || action.includes("planning") || action.includes("council") || atomicCreation || action === "create_activity" || action === "create_plan_beacon" || ["rsvp","start_location","stop_location","save_activity_note","end_activity_note","update_presence","save_status_note","create_planning_thread","add_council_proposal"].includes(action);
      const assertAtomicViewer = () => {
        if (profileAction && (generation !== epoch.current ||
          sessionRef.current?.user.id !== viewer ||
          (action === "save_profile" && (dataRef.current.viewer_id !== viewer ||
            !dataRef.current.profiles.some((profile) => profile.id === viewer)))))
          throw new Error("Your account changed. Reopen your profile to continue.");
        if (actorScoped && (generation !== epoch.current || dataRef.current.viewer_id !== viewer)) throw new Error(action === "rsvp" ? "Your account changed. Refresh before responding." : "Your account changed before publication. Return to the account that started this Beacon.");
      };
      assertAtomicViewer();
      const network = await Network.getNetworkStateAsync();
      assertAtomicViewer();
      if (
        network.isConnected === false ||
        network.isInternetReachable === false
      )
        throw new Error("Reconnect to save changes. Nothing was queued.");
      const result = await rpc(action, payload, requestId, actorScoped || profileAction ? viewer : undefined, profileAction || action === "save_beacon" || action.startsWith("location_") ? assertAtomicViewer : undefined);
      assertAtomicViewer();
      // The save RPC returns the authorized ID and state. If a snapshot was already
      // loading, supersede it through the normal refresh path to avoid stale results.
      if (action === "save_beacon" && completedFetch.current === fetchId.current &&
          typeof payload.activity_id === "string" && typeof payload.saved === "boolean" &&
          result?.activity_id === payload.activity_id && result.saved === payload.saved) {
        const next = applyConfirmedBookmark(dataRef.current, viewer, payload.activity_id, payload.saved);
        React.startTransition(() => setData(next));
        return result;
      }
      // The last write in a planning publication refreshes the account snapshot.
      if (deferPlanningRefresh && (action === "create_planning_thread" || action === "add_council_proposal"))
        return result;
      if (generation === epoch.current) await refresh();
      assertAtomicViewer();
      if (profileAction && (dataRef.current.viewer_id !== viewer ||
        !dataRef.current.profiles.some((profile) => profile.id === viewer)))
        throw new Error("Your profile could not be confirmed. Reconnect and retry.");
      if (generation === epoch.current && dataRef.current.viewer_id === viewer) {
        reportActionFeedback(beforeAction, dataRef.current, viewer, action, payload);
      }
      return result;
    },
    [demo, session, refresh, setData, reportActionFeedback],
  );
  async function signOut() {
    if (!demo && session) {
      const missingProfile = !loading && !error && dataRef.current.viewer_id === session.user.id &&
        !dataRef.current.profiles.some((profile) => profile.id === session.user.id);
      // A positively confirmed new account cannot have started sharing yet.
      if (!missingProfile) await rpc("stop_location");
      await stopDeviceLocation();
      await clearPush();
      const { error: failure } = await supabase!.auth.signOut();
      if (failure) throw failure;
    }
    epoch.current++;
    viewerEpochRef.current++;
    setViewerEpoch(viewerEpochRef.current);
    clearPendingRequests();
    clearEntryIntent();
    clearAuthLink();
    demoRequests.current.clear();
    setDemo(false);
    setSession(null);
    sessionRef.current = null;
    setLoading(false);
    setData(emptyData());
    setError(null);
  }
  const locationUnavailable=useForegroundSharing(data,dataRef,session?.user.id??null,demo,epoch);
  return (
    <Context.Provider
      value={{
        data,
        userId: demo ? DEMO_ID : (session?.user.id ?? null),
        demo,
        demoScenario,
        setDemoTier: (tier) => {
          if (!demo || !dataRef.current.is_demo || !["free", "plus", "pro"].includes(tier)) return;
          setData(pauseDemoPremiumRoutines(reconcileDemoBoosts({ ...dataRef.current, demo_premium_tier: tier })));
        },
        switchDemoScenario: (scenario) => {
          if (!__DEV__ || !demo) return;
          epoch.current++;
          viewerEpochRef.current++;
          setViewerEpoch(viewerEpochRef.current);
          clearPendingRequests();
          demoRequests.current.clear();
          setDemoScenario(scenario);
          // Erased with the __DEV__ branch; fixtures must not enter production bundles.
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          setData(pauseDemoPremiumRoutines({ ...require("@/src/features/onboarding/scenarios").makeScenario(scenario).data, demo_squad_boosts:dataRef.current.demo_squad_boosts, boost_allocations:dataRef.current.boost_allocations, squad_premium:dataRef.current.squad_premium, demo_boost_clock:dataRef.current.demo_boost_clock, demo_session_id: dataRef.current.demo_session_id, demo_premium_tier: dataRef.current.demo_premium_tier ?? "free" }));
          setLoading(false);
          setError(null);
        },
        session,
        loading,
        error,
        refresh,
        getCurrentProfile,
        getCurrentData,
        locationUnavailable,
        getViewerEpoch,
        viewerEpoch,
        actionNotice: notice?.epoch === viewerEpoch ? notice : null,
        dismissActionNotice,
        act,
        searchDirectory,
        loadCommunitySummary,
        loadActivityHistory,
        loadProfileContent,
        loadRoutineCalendar,
        startDemo: () => {
          setDemoScenario("populated");
          demoRequests.current.clear();
          epoch.current++;
          viewerEpochRef.current++;
          setViewerEpoch(viewerEpochRef.current);
          setDemo(true);
          setData(pauseDemoPremiumRoutines({ ...normalizeData(makeDemo()), demo_session_id: randomUUID(), demo_premium_tier: "free" }));
          setLoading(false);
          setError(null);
        },
        signOut,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useBeacon() {
  const value = useContext(Context);
  if (!value) throw new Error("BeaconProvider required");
  return value;
}
