import {useEffect,useState} from "react";
import {AppState} from "react-native";
import {foregroundSupported,sharingPoint,stopDeviceLocation} from "@/src/platform/device";
import {publishingSession} from "./locationSharing";
import {rpc} from "./supabase";
import type {Data} from "./types";

export function useForegroundSharing(data:Data,latest:{current:Data},viewer:string|null,demo:boolean,epoch:{current:number}){
 const [failed,setFailed]=useState<string>();
 const id=publishingSession(data,viewer,demo,true);
 useEffect(()=>{void stopDeviceLocation().catch(()=>{});},[]);
 useEffect(()=>{
 if(!viewer||!id||!foregroundSupported)return;
 const generation=epoch.current;
 let closed=false,busy=false;
 const current=()=>!closed && epoch.current===generation &&
 publishingSession(latest.current,viewer,demo,AppState.currentState==="active")===id;
 async function publish(){
 if(busy||!current())return;
 busy=true;
 try {
 const sample=await sharingPoint();
 if(!current())return;
 await rpc("location_publish",{id,...sample},undefined,viewer,()=>{if(!current())throw new Error("Sharing paused");});
 if(current())setFailed(undefined);
 } catch {if(current())setFailed(id)}
 finally{busy=false}
 }
 void publish();
 const timer=setInterval(()=>void publish(),60000);
 return ()=>{closed=true;clearInterval(timer)};
 },[viewer,id,demo,latest,epoch]);
 return !!id && (!foregroundSupported || failed===id);
}
