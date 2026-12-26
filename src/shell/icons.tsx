import type { Tab } from "@/shell/nav";

/** The line icon of a tab (the More page's tiles use the same ones). The dots are the "More" tab itself. */
export function TabIcon({ tab, size = 22 }: { tab: Tab; size?: number }) {
  const p = { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": true } as const;
  if (tab === "messenger") return <svg {...p}><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>;
  if (tab === "forum") return <svg {...p}><path d="M4 6h16M4 12h16M4 18h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>;
  if (tab === "journal") return <svg {...p}><path d="M6 4h11a1 1 0 0 1 1 1v15H7a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><path d="M9.5 9h5M9.5 13h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>;
  if (tab === "lore") return <svg {...p}><path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H19v13H6.5A1.5 1.5 0 0 0 5 18.5zM5 18.5A1.5 1.5 0 0 0 6.5 20H19v-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" /><path d="M12.5 7.2l.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3z" fill="currentColor" /></svg>;
  if (tab === "city") return <svg {...p}><path d="M4 20V10l5-3v13M9 20V5l6 3v12M15 20v-8l5 2v6M3 20h18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" /></svg>;
  if (tab === "crossings") return <RailIcon name="crossings" size={size} />;
  if (tab === "sites") return <RailIcon name="sites" size={size} />;
  if (tab === "profiles") return <svg {...p}><circle cx="12" cy="9" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M5 20c1-4 4-5.5 7-5.5s6 1.5 7 5.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>;
  return <svg {...p}><circle cx="5.5" cy="12" r="1.6" fill="currentColor" /><circle cx="12" cy="12" r="1.6" fill="currentColor" /><circle cx="18.5" cy="12" r="1.6" fill="currentColor" /></svg>;
}

/** The rail's own icons: Crossings (two hearts), Sites (a globe), the bell of the replies, the Phone and its stub apps (bank, work, delivery). */
export function RailIcon({ name, size = 20 }: { name: "crossings" | "sites" | "mail" | "phone" | "bank" | "work" | "delivery" | "calendar" | "apartment"; size?: number }) {
  const p = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
  if (name === "apartment") return <svg {...p}><path d="M4 11 12 4l8 7M6 9.5V20h12V9.5M10 20v-5.5h4V20" /></svg>;
  if (name === "phone") return <svg {...p}><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M10.5 18.5h3" /></svg>;
  if (name === "bank") return <svg {...p}><path d="M3.5 9.5 12 4l8.5 5.5zM6 12v6M10 12v6M14 12v6M18 12v6M4 20h16" /></svg>;
  if (name === "work") return <svg {...p}><rect x="3.5" y="7.5" width="17" height="12" rx="2" /><path d="M9 7.5v-2a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3.5 13h17" /></svg>;
  if (name === "delivery") return <svg {...p}><path d="M3.5 7.5 12 4l8.5 3.5v9L12 20l-8.5-3.5zM3.5 7.5 12 11l8.5-3.5M12 11v9" /></svg>;
  if (name === "calendar") return <svg {...p}><rect x="4" y="5.5" width="16" height="14.5" rx="2.5" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M8 14h2M14 14h2" /></svg>;
  if (name === "crossings") return <svg {...p}><path d="M9 17.5c-3.5-2.4-5.5-4.3-5.5-6.8a3 3 0 0 1 5.5-1.7 3 3 0 0 1 5.5 1.7c0 2.5-2 4.4-5.5 6.8z" /><path d="M15.5 12.2a3 3 0 0 1 5 2.3c0 1.9-1.5 3.3-3.7 4.8" /></svg>;
  if (name === "sites") return <svg {...p}><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.5 2.4 3.6 5.2 3.6 8.5s-1.1 6.1-3.6 8.5c-2.5-2.4-3.6-5.2-3.6-8.5s1.1-6.1 3.6-8.5z" /></svg>;
  return <svg {...p}><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" /></svg>;
}

export function Gear({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
