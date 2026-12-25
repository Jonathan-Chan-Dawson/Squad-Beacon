import React from "react";
import { Redirect, useGlobalSearchParams, useIsFocused, usePathname } from "expo-router";
import { useBeacon } from "@/src/shared/store";
import { accountReadiness } from "@/src/shared/accountReadiness";
import { Action, Loading, Screen, Txt } from "@/src/shared/ui";
import { Onboard } from "./Auth";
import { LoginToUse } from "./LoginToUse";
import { tutorialHandled } from "@/src/features/onboarding/visitorEntry";
import { SectionTutorial, type Tutorial } from "@/src/features/onboarding/SectionTutorial";

const InitialHome = React.createContext<boolean | null>(false);
const subscribe = () => () => {};
const client = () => true;
const server = () => false;

// Keep launch state above account remounts so a later Map tap still opens "/".
export function LaunchProvider({ children }: React.PropsWithChildren) {
  const path = usePathname();
  const params = useGlobalSearchParams();
  // Static HTML has no query string. Wait for hydration before choosing a tab.
  const hydrated = React.useSyncExternalStore(subscribe, client, server);
  const plainRoot = path === "/" && Object.keys(params).length === 0;
  const [launching, setLaunching] = React.useState(plainRoot);
  if (launching && !plainRoot) setLaunching(false);
  return <InitialHome.Provider value={hydrated ? launching && plainRoot : null}>{children}</InitialHome.Provider>;
}

const tutorialByRoute: Partial<Record<string, Tutorial>> = {
  index: "map",
  squads: "squads",
  profile: "profile",
  create: "create",
};

/** Mount the navigator first; gate its screens before personal code can mount. */
export function AccountGate({
  name,
  children,
}: {
  name: string;
  children: React.ReactNode;
}) {
  const account = useBeacon();
  const focused = useIsFocused();
  const path = usePathname();
  const params = useGlobalSearchParams<Record<string, string | string[]>>();
  const readiness = accountReadiness(account);
  const launching = React.useContext(InitialHome);
  if (launching === null && focused && name === "index") return null;
  if (launching && focused && name === "index") return <Redirect href="/activities" />;
  const publicRoute =
    name.startsWith("auth/") ||
    name === "+not-found" ||
    name === "legal" ||
    name === "help" ||
    name.startsWith("g/") ||
    name === "invite";
  const signedOutBrowsing =
    readiness.state === "signed-out" &&
    ["index", "activities", "two", "squads", "profile", "create", "beacon-templates", "browse-beacons", "discover/[id]"].includes(
      name,
    );
  if (publicRoute || readiness.state === "ready" || signedOutBrowsing) {
    const tutorial = tutorialByRoute[name];
    return (
      <>
        {children}
        {tutorial && focused && !account.demo && (!signedOutBrowsing || tutorialHandled("guided")) &&
          Object.keys(params).every(key => key === "mapDiscovery") && <SectionTutorial item={tutorial} />}
      </>
    );
  }
  if (!focused) return null;
  if (readiness.state === "loading") return <Loading />;
  if (readiness.state === "signed-out") {
    return (
      <Screen title={privateTitle(name)} eyebrow="" compactHeader create={false}>
        <LoginToUse
          destination={path}
          params={Object.fromEntries(Object.entries(params).filter((entry): entry is [string, string] => typeof entry[1] === "string"))}
          detail="Sign in to open this section."
          dismissible={false}
          resumeCurrentPage
        />
      </Screen>
    );
  }
  if (readiness.state === "needs-profile")
    return <Onboard key={`${account.userId}:${account.viewerEpoch}`} />;
  return (
    <Screen title="Let’s reconnect." eyebrow="CONNECTION" create={false}>
      <Txt>
        {account.error ??
          "Your account is not ready yet. Retry to load your profile."}
      </Txt>
      <Action title="Retry" run={account.refresh} />
    </Screen>
  );
}

function privateTitle(name: string) {
  const titles: Record<string, string> = {
    activity: "Beacon", person: "Profile", responses: "Responses & Invitations",
    messages: "Conversation", "squad-chat": "Squad chat", "your-activity": "Your Activity",
    "plan-editor": "Create Plan", planning: "Create", "guest-claim": "Claim your responses",
  };
  const route = name.split("/")[0];
  return titles[route] ?? route.replace(/(^|-)([a-z])/g, (_, separator: string, letter: string) =>
    `${separator ? " " : ""}${letter.toUpperCase()}`);
}
