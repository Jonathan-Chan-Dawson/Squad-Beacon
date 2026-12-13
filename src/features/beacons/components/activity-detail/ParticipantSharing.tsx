import React,{useState} from "react";
import {View} from "react-native";
import {useBeacon} from "@/src/shared/store";
import {useNow} from "@/src/shared/useNow";
import {Button,Sheet,Txt} from "@/src/shared/ui";
import {friendIds} from "@/src/shared/domain";
import {sharingState} from "@/src/shared/locationSharing";
import {useSharingActions} from "@/src/features/profile/components/ProfileSonarCard";
import type {Activity} from "@/src/shared/types";

export function ParticipantSharing({activity}:{activity:Activity}){
 const {data,userId}=useBeacon();
 const now=useNow();
 const [review,setReview]=useState<string[]>();
 const {busy,share,error,stop,unavailable,clear}=useSharingActions();
 if(!userId||data.viewer_id!==userId||activity.status!=="scheduled"||activity.mode==="solo"||
 now<Date.parse(activity.starts_at)-1800000||now>=Date.parse(activity.ends_at)||
 !data.places.some(p=>p.activity_id===activity.id&&!p.online_url))return null;
 const going=new Set([activity.owner_id,...data.rsvps.filter(r=>r.activity_id===activity.id&&r.status==="going"&&r.approved).map(r=>r.user_id)]);
 if(!going.has(userId))return null;
 const eligible=friendIds(data,userId).filter(id=>going.has(id)&&data.profiles.some(p=>p.id===id));
 const active=sharingState(data,userId,now).temporary.find(g=>g.activity_id===activity.id);
 if(!eligible.length&&!active)return null;
 const end=new Date(Math.min(Date.parse(activity.ends_at),now+14400000));
 return <View style={{gap:6}}>
 <Button secondary title={active?"Stop sharing with participants":"Share my location with participants"} disabled={busy} onPress={()=>{clear();if(active)void stop(active.id);else setReview(eligible)}}/>
 <Txt muted>{active?"Sharing with "+active.recipients.length+" friends until "+new Date(active.expires_at).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}):"Help friends at this Beacon find you."}</Txt>
 {!review&&!!error&&<Txt muted>{error}</Txt>}
 <Sheet title="Share location" visible={!!review} onClose={()=>setReview(undefined)}>
 <View style={{gap:12}}>
 <Txt>Share your approximate location with {review?.length} attending {review?.length===1?"friend":"friends"} until {end.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}?</Txt>
 <Txt muted>{review?.map(id=>data.profiles.find(p=>p.id===id)?.name).join(", ")}</Txt>
 <Txt muted>Updates while using the app. People who join later won’t see it.</Txt>
 {!!(error||unavailable)&&<Txt muted>{error||unavailable}</Txt>}
 <Button title="Share location" disabled={busy||!!unavailable||review?.some(id=>!eligible.includes(id))} onPress={async()=>{if(review&&await share("activity",review,activity.id))setReview(undefined)}}/>
 <Button secondary title="Cancel" onPress={()=>setReview(undefined)}/>
 </View></Sheet></View>
}
