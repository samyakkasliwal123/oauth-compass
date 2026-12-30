import type { Metadata } from "next";
import { SharedGuide } from "@/components/SharedGuide";

export const metadata: Metadata = {
  title: "Shared OAuth setup guide | OAuth Compass",
  robots: { index: false },
};

export default function SharedGuidePage() {
  return <SharedGuide />;
}
