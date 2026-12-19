// Line icons share a 24 px grid. Their neighbouring text gives the accessible name.
const paths = {
  installation: "M4 3.5h16a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Zm1 10v-3h14v3M17 7h1.7M7 16.5c0 2-1.6 2.2-1.6 4m6.6-4v4.3m5-4.3c0 2 1.6 2.2 1.6 4",
  maintenance: "M12 14a2 2 0 1 0 0-4 2 2 0 1 0 0 4Zm-1.8-3.1C7.2 6 10 2 14.1 2.2c2.6.1 3.7 2.5 1.9 4.3L13 10.3m.8 2.7c5.8-.8 8.6 3.8 6.4 7-1.4 2.1-4.1 2-4.9-.5L12.6 14m-2.1-.7C8.3 18.7 3.1 18.9 2 15.2c-.8-2.5.8-4.6 3.1-4.2l4.9.9",
  survey: "M3 19.5V4.8A1.8 1.8 0 0 1 4.8 3H20v6.2H9.2V21H4.6A1.6 1.6 0 0 1 3 19.5ZM7.5 3v2.8M12 3v2m4.5-2v2.8M3 10h2.5M3 15h2m8.5 4.7.7-3L20 11l2.2 2.2-5.7 5.7-3 .8Z",
  other: "M21.3 6.8a5.6 5.6 0 0 1-7.5 6.7L6.9 20.4a2.3 2.3 0 0 1-3.3-3.3l6.9-6.9a5.6 5.6 0 0 1 6.7-7.5l-3.4 3.4.9 3.2 3.2.9 3.4-3.4Z",
  calendar: "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2-3v6m10-6v6M3 11h18m-13 5h2m4 0h2",
  day: "M3 9h18v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19V9Zm0 0 2-4h14l2 4M9 5V3h6v2M3 13h18m-13-1.5v3m8-3v3",
  list: "M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1",
  quotes: "M6 3h8l5 5v13H5V3h1m8 0v6h5M9 13h6m-6 4h4",
  stock: "m3 7 9-5 9 5v10l-9 5-9-5V7m0 0 9 5 9-5m-9 5v10M7 5l9 5",
  search: "M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0m-2 6 5 5",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-5v5l3 2",
  pin: "M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  call: "M4 3h4l2 5-2.7 2.5a15 15 0 0 0 6.2 6.2L16 14l5 2v4a1.5 1.5 0 0 1-1.7 1.5A19 19 0 0 1 2.5 4.7 1.5 1.5 0 0 1 4 3Z",
  route: "m21 3-7.1 18-3.1-7.8L3 10.1 21 3Z",
  plus: "M12 5v14M5 12h14",
  prev: "m15 6-6 6 6 6",
  next: "m9 6 6 6-6 6",
  done: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 12l3 3 5-6",
  note: "M6 4h12a2 2 0 0 1 2 2v9l-5 5H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm9 16v-5h5M8 9h8m-8 4h4",
  map: "m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2V5Zm6-2v15m6-12v15",
  folder: "M3 7V5a1 1 0 0 1 1-1h5l3 3h8a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm0 3h18",
  settings: "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm6 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
  customer: "M15 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M12 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM19 7v6m-3-3h6",
};

export function WorkdayIcon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>;
}
