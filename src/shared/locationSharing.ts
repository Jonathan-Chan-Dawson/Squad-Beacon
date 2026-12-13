import type {Data,LocationGrant} from "./types";
export function sharingState(data:Data,viewer:string|null,now=Date.now()){
 const own=viewer && viewer===data.viewer_id;
 const session=own?data.locations.find(l=>l.owner_id===viewer && Date.parse(l.expires_at)>now):undefined;
 const grants=own?(data.location_grants??[]).filter(g=>g.owner_id===viewer && Date.parse(g.expires_at)>now):[];
 const regular=grants.find(g=>g.kind==="friends"||g.kind==="selected");
 const temporary=grants.filter(g=>g.kind==="direct"||g.kind==="activity");
 return {session,regular,temporary,grants};
}
export function sharingLabel(regular:LocationGrant|undefined,expires?:string,now=Date.now()){
 if(regular?.kind==="friends")return "Sharing with friends";
 if(regular)return "Sharing with "+regular.recipients.length+(regular.recipients.length===1?" friend":" friends");
 return expires?"Sharing · "+Math.max(1,Math.ceil((Date.parse(expires)-now)/60000))+"m left":"Location off";
}
export function publishingSession(data:Data,viewer:string|null,demo:boolean,active:boolean){
 if(!active||demo||data.is_demo||!data.capabilities?.location_sharing)return;
 const {session,grants}=sharingState(data,viewer);
 return session?.foreground && grants.length ? session.id : undefined;
}
export function updatedLabel(time:string|null,now:number){
 if(!time||now-Date.parse(time)>=8*3600000)return "Location unavailable";
 const minutes=Math.max(0,Math.floor((now-Date.parse(time))/60000));
 return minutes<1?"Updated just now":"Updated "+(minutes<60?minutes+"m":Math.floor(minutes/60)+"h")+" ago";
}
