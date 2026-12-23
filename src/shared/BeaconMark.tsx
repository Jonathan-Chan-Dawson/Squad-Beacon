import { Image } from "react-native";

export function BeaconMark({ size = 44 }: { size?: number }) {
  return (
    <Image
      accessible={false}
      source={require("../../assets/images/beacon-mark.png")}
      style={{ width: size, height: size, borderRadius: size * 0.26 }}
    />
  );
}
