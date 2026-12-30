import { Redirect } from "expo-router";

export default function DropIn() {
  return <Redirect href={{ pathname: "/create", params: { kind: "drop-in", editor: "yes" } }} />;
}
