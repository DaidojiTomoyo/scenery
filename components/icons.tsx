const paths = {
  boat: "M2 14h20l-3.2 4H5.2z M6 14v-3a6 6 0 0 1 12 0v3 M9 14v-3a10 10 0 0 1 2-6 M2 21q2.5-2 5 0t5 0q2.5-2 5 0t5 0",
  sound: "M3 9h4l5-4v14l-5-4H3z M16 8a6 6 0 010 8m3-11a10 10 0 010 14",
  mute: "M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5l-5 5",
  expand: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  shrink: "M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5",
  rain: "M6 14a4 4 0 1 1 .7-7.94A6 6 0 0 1 18 8a3.1 3.1 0 0 1 .1 6H6ZM8.5 17l-1.7 3m6.1-3-2.3 4.7m6.7-4.7-1.7 3",
  moon: "M20.5 14.5A9 9 0 0 1 9.5 3.4a9 9 0 1 0 11 11.1ZM17 3v5m-2.5-2.5h5M21 9v2m-1-1h2",
  dawn: "M2 17h20M6 21h12M6 17a6 6 0 0 1 12 0M12 4v3M4 8l2 2m14-2-2 2",
  sun: "M7 12a5 5 0 1 1 10 0 5 5 0 1 1-10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  dusk: "M2 17h20M6 21h12M6 17a6 6 0 0 1 12 0M12 2v6m-3-3 3 3 3-3",
  switch: "M3 8h17l-4-4m5 12H4l4 4",
  down: "m6 9 6 6 6-6",
  right: "m9 6 6 6-6 6",
  map: "m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15",
  help: "M2.3 12a9.7 9.7 0 1 0 19.4 0 9.7 9.7 0 1 0-19.4 0 M9 9a3 3 0 1 1 4.5 2.6c-1.2.7-1.5 1.1-1.5 2.4m0 2.7v.3",
  close: "M5 5l14 14M19 5 5 19",
  check: "m4 12 5 5 11-11",
  mouse: "M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0z M12 6v4",
  hide: "M3 3l18 18M9.4 5.3A12 12 0 0 1 12 5c6 0 10 7 10 7a22 22 0 0 1-3.3 4.1M6 6.6A23 23 0 0 0 2 12s4 7 10 7c1.7 0 3.2-.5 4.5-1.2M9 9a4 4 0 0 0 6 6",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12 M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  pin: "M12 22s7.5-7.3 7.5-12.5a7.5 7.5 0 1 0-15 0C4.5 14.7 12 22 12 22M9.5 9.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0",
};

export function Icon({ name, size = 21 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function Brand({ name, city }: { name: string; city: string }) {
  return (
    <div className="brand">
      <svg
        aria-hidden="true"
        viewBox="0 0 64 50"
        width="57"
        height="46"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="41" cy="12" r="6" fill="currentColor" stroke="none" />
        <path d="M2 34Q9 32 18 19L25 9Q36 28 45 31M9 34q10-2 16-16l6 7m4 2 4-4 9 9m-6-6 6-8q6 12 14 16M3 35h58M10 40h16m5 0h21m-36 5h26" />
      </svg>
      <h1>{name}漫游</h1>
      <span>{city}</span>
    </div>
  );
}
