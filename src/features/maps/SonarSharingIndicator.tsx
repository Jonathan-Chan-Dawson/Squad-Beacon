import React from "react";
import {Pressable,Text,View} from "react-native";
import {MapPin} from "lucide-react-native";
import {useBeacon} from "@/src/shared/store";
import {useTheme} from "@/src/shared/ui";
import {useNow} from "@/src/shared/useNow";
import {sharingState,sharingLabel} from "@/src/shared/locationSharing";

export function SonarSharingIndicator({onOpen}:{onOpen:()=>void}){
 const {data,userId,locationUnavailable}=useBeacon();
 const {semanticColors:colors,tokens}=useTheme();
 const now=useNow();
 const {session,regular}=sharingState(data,userId,now);
 const status=locationUnavailable?"Location unavailable":sharingLabel(regular,session?.expires_at,now);
 return <Pressable accessibilityRole="button" accessibilityLabel={"Location sharing, "+status} onPress={onOpen} style={{minHeight:44,justifyContent:"center",flexShrink:1}}>
 <View style={{minHeight:32,paddingHorizontal:10,borderRadius:18,flexDirection:"row",alignItems:"center",gap:5,backgroundColor:colors.surface}}>
 <MapPin size={14} color={session?colors.accent:colors.textSecondary}/>
 <Text numberOfLines={1} style={{...tokens.type.caption,color:colors.textPrimary,flexShrink:1}}>{status}</Text>
 </View></Pressable>
}
