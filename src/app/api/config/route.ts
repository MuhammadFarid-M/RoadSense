import { route } from "@/lib/api";
import { getSettings } from "@/lib/settings";
import { emailConfigured } from "@/lib/notify";

/** Public runtime configuration: which integrations are actually configured (the UI never pretends otherwise). */
export const GET = route(async () => {
  const s = await getSettings();
  return {
    map: {
      lat: Number(process.env.NEXT_PUBLIC_MAP_CENTER_LAT ?? 10.7905),
      lng: Number(process.env.NEXT_PUBLIC_MAP_CENTER_LNG ?? 78.7047),
      zoom: Number(process.env.NEXT_PUBLIC_MAP_ZOOM ?? 13),
      tileUrl: process.env.NEXT_PUBLIC_TILE_URL ?? "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      attribution: process.env.NEXT_PUBLIC_TILE_ATTRIBUTION ?? "&copy; OpenStreetMap contributors",
    },
    integrations: {
      detection: !!process.env.DETECTION_API_URL,
      routing: !!process.env.ROUTING_URL,
      geocoding: !!process.env.GEOCODER_URL,
      email: emailConfigured(),
      departmentWebhook: !!process.env.DEPARTMENT_WEBHOOK_URL,
    },
    severity: s.severity, proximityOptionsM: s.proximityOptionsM, maxUploadMb: Number(process.env.MAX_UPLOAD_MB ?? 8),
  };
});
