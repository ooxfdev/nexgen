export function Icon({
  name,
  size = 18
}: {
  name:
    | "home"
    | "discover"
    | "trade"
    | "community"
    | "profile"
    | "search"
    | "bell"
    | "book"
    | "chart"
    | "journal"
    | "plus"
    | "arrow";
  size?: number;
}) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true
  };

  const paths = {
    home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5.5 9.5V21h13V9.5" /></>,
    discover: <><circle cx="12" cy="12" r="8" /><path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8z" /></>,
    trade: <><path d="M4 17l5-5 3 3 7-8" /><path d="M15 7h4v4" /></>,
    community: <><circle cx="9" cy="9" r="3" /><circle cx="17" cy="10" r="2.5" /><path d="M3.5 20c.5-3.4 2.5-5 5.5-5s5 1.6 5.5 5" /><path d="M14 16c2.8-.8 5.7.5 6.5 3.5" /></>,
    profile: <><circle cx="12" cy="8" r="4" /><path d="M4 21c.7-4.2 3.3-6 8-6s7.3 1.8 8 6" /></>,
    search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></>,
    bell: <><path d="M6 9a6 6 0 0 1 12 0c0 6 2 6 2 6H4s2 0 2-6" /><path d="M10 19h4" /></>,
    book: <><path d="M5 4.5h9a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z" /><path d="M8 20a3 3 0 0 1 3-3h6" /></>,
    chart: <><path d="M4 19V9" /><path d="M10 19V5" /><path d="M16 19v-7" /><path d="M22 19V3" /></>,
    journal: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 7h6M9 11h6M9 15h4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    arrow: <><path d="M5 12h14M14 7l5 5-5 5" /></>
  };

  return <svg {...common}>{paths[name]}</svg>;
}
