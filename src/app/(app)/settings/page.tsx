import type { Metadata } from "next";
import { SettingsPage } from "@/features/settings/settings";

export const metadata: Metadata = { title: "Settings" };

export default function Settings() {
  return <SettingsPage />;
}
