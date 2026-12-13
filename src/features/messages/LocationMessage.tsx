import React from "react";
import {View} from "react-native";
import {router} from "expo-router";
import {useSharingActions} from "@/src/features/profile/components/ProfileSonarCard";
import {useBeacon} from "@/src/shared/store";
import {useNow} from "@/src/shared/useNow";
import {locationIsFresh} from "@/src/shared/domain";
import {updatedLabel} from "@/src/shared/locationSharing";
import {Button,Txt,useTheme} from "@/src/shared/ui";

export function LocationMessage({author,id}:{author:string;id:string}){
 const {data,userId}=useBeacon();
 const {styles}=useTheme();
 const now=useNow();
 const {stop,busy,error}=useSharingActions();
 const grant=data.viewer_id===userId&&data.location_grants?.find(g=>g.kind==="direct"&&g.id===id&&g.owner_id===author&&Date.parse(g.expires_at)>now);
 const point=data.locations.find(l=>l.owner_id===author&&l.latitude!=null&&l.longitude!=null&&locationIsFresh(l,new Date(now)));
 return <View style={[styles.card,{alignSelf:userId===author?"flex-end":"flex-start",maxWidth:"92%",gap:6}]}>
 {!grant?<Txt muted>Location sharing ended</Txt>:<>
 <Txt>Approximate location · {Math.ceil((Date.parse(grant.expires_at)-now)/60000)}m left</Txt>
 <Txt muted>{point?updatedLabel(point.updated_at,now):"Waiting for a location update"}</Txt>
 {point&&<Button compact title="View on Map" onPress={()=>router.push({pathname:"/(tabs)",params:{person:author}})}/>}
 {author===userId&&<Button secondary compact title="Stop sharing" disabled={busy} onPress={()=>void stop(id)}/>}
 {!!error&&<Txt muted>{error}</Txt>}
 </>}
 </View>
}
