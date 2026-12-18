const P = {
  hanger: <path d="M12 8V6.5a2 2 0 112-2M12 8l9 6a1.5 1.5 0 01-.9 2.7H3.9A1.5 1.5 0 013 14z" />,
  pin: <g><path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.6" /></g>,
  medal: <g><circle cx="12" cy="14.5" r="5.5" /><path d="M8.5 9.8L6 3h4l2 4 2-4h4l-2.5 6.8" /></g>,
  shield: <path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6z" />,
  heart: <path d="M12 21s-7-4.6-9.3-9C1.2 8.8 3 5.5 6.2 5.5c1.9 0 3.3 1 3.8 2.3h.0c.5-1.3 1.9-2.3 3.8-2.3 3.2 0 5 3.3 3.5 6.5C19 16.4 12 21 12 21z" />,
  trophy: <path d="M8 4h8v5a4 4 0 01-8 0V4zM8 6H4v1a4 4 0 004 4M16 6h4v1a4 4 0 01-4 4M12 13v4M8 21h8M10 17h4" />,
  coin: <g><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5v9M9.5 10c0-1 1-1.6 2.5-1.6s2.5.6 2.5 1.6-1 1.4-2.5 1.6-2.5.6-2.5 1.6 1 1.6 2.5 1.6 2.5-.6 2.5-1.6" /></g>,
  target: <g><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" /></g>,
  bulb: <path d="M12 3a6 6 0 00-3 11v3h6v-3a6 6 0 00-3-11zM10 21h4" />,
  spark: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM18 16l.8 2.2L21 19l-2.2.8L18 22l-.8-2.2L15 19l2.2-.8L18 16z" />,
  gift: <path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0" />,
  undo: <path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3" />,
  restart: <path d="M20 11a8 8 0 10-2.3 6M20 4v7h-7" />,
  play: <path d="M7 4l13 8-13 8z" />,
  pause: <path d="M8 5v14M16 5v14" />,
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z" />,
  lock: <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3" />,
  music: <path d="M9 18V6l10-2v12M9 18a3 3 0 11-3-3 3 3 0 013 3zm10-2a3 3 0 11-3-3 3 3 0 013 3z" />,
  sound: <path d="M4 9v6h4l5 4V5L8 9H4zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" />,
  mute: <path d="M4 9v6h4l5 4V5L8 9H4zM17 9l4 6M21 9l-4 6" />,
  back: <path d="M15 5l-7 7 7 7" />,
  home: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />,
  user: <g><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></g>,
  list: <path d="M5 6h14M5 12h14M5 18h14" />,
  settings: <g><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /></g>,
  help: <g><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.5M12 17h.01" /></g>,
  logout: <path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9" />,
  wallet: <path d="M4 7h14a2 2 0 012 2v9a2 2 0 01-2 2H4zM4 7l12-3v3M16 13h4" />,
  chart: <path d="M5 20V10M12 20V4M19 20v-7" />,
  up: <path d="M6 15l6-6 6 6" />,
  down: <path d="M6 9l6 6 6-6" />,
  left: <path d="M15 6l-6 6 6 6" />,
  right: <path d="M9 6l6 6-6 6" />,
  check: <path d="M5 12l5 5 9-10" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  tv: <path d="M4 7h16v11H4zM9 3l3 4 3-4" />,
};
export default function Icon({ name, size = 20, stroke = 2, fill = 'none', className = '' }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[name]}
    </svg>
  );
}
