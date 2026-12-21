import type { Metadata, Viewport } from "next";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import { UiProvider } from "@/components/ui";

export const metadata: Metadata = {
  title: { default: "RoadSense — Detect. Report. Track. Make Roads Safer.", template: "%s · RoadSense" },
  description: "Pothole detection and road damage monitoring for citizens, vehicle owners and road authorities.",
  icons: { icon: "/icon.svg" },
};
export const viewport: Viewport = { themeColor: "#0759A8", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><UiProvider>{children}</UiProvider></body>
    </html>
  );
}
