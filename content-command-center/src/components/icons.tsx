export function Icon({ name, size = 16 }: { name: string; size?: number }) {
  const props = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  switch (name) {
    case "home":
      return (
        <svg {...props}>
          <path d="M4 11.2 12 4l8 7.2V20a1 1 0 0 1-1 1h-5.2v-6.2H10.2V21H5a1 1 0 0 1-1-1v-8.8z" />
        </svg>
      );
    case "create":
      return (
        <svg {...props}>
          <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.2 11.1c.4.4.7 1 .8 1.6h4.8c.1-.6.4-1.2.8-1.6A6 6 0 0 0 12 3z" />
        </svg>
      );
    case "publish":
      return (
        <svg {...props}>
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M8 3.5v3M16 3.5v3M4 10h16" />
        </svg>
      );
    case "insights":
      return (
        <svg {...props}>
          <path d="M4 19V5M4 19h16" />
          <path d="M8 16v-4M12 16V8M16 16v-6" />
        </svg>
      );
    case "plus":
      return (
        <svg {...props}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case "filter":
      return (
        <svg {...props}>
          <path d="M4 6h16M7 12h10M10 18h4" />
        </svg>
      );
    case "globe":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="8" />
          <path d="M4 12h16M12 4c2.2 2.4 3.2 5.2 3.2 8s-1 5.6-3.2 8c-2.2-2.4-3.2-5.2-3.2-8s1-5.6 3.2-8z" />
        </svg>
      );
    case "more":
      return (
        <svg {...props}>
          <circle cx="6" cy="12" r="1" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
          <circle cx="18" cy="12" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "pencil":
      return (
        <svg {...props}>
          <path d="M4 20h4l10.5-10.5a1.8 1.8 0 0 0 0-2.5L16.9 5.4a1.8 1.8 0 0 0-2.5 0L4 15.8V20z" />
        </svg>
      );
    case "tag":
      return (
        <svg {...props}>
          <path d="M4 12.5 12.2 4H20v7.8l-8.5 8.5a1.5 1.5 0 0 1-2.1 0L4 14.6a1.5 1.5 0 0 1 0-2.1z" />
          <circle cx="15.5" cy="8.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "close":
      return (
        <svg {...props}>
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      );
    case "chevron":
      return (
        <svg {...props}>
          <path d="M9 6l6 6-6 6" />
        </svg>
      );
    case "chevron-left":
      return (
        <svg {...props}>
          <path d="M15 6l-6 6 6 6" />
        </svg>
      );
    case "menu":
      return (
        <svg {...props}>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      );
    case "thumb":
      return (
        <svg {...props}>
          <path d="M8 11v9H5a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3zM8 11l3.2-6.2A1.6 1.6 0 0 1 14 5.6V9h4.2a2 2 0 0 1 2 2.3l-.8 6.2a2 2 0 0 1-2 1.5H8" />
        </svg>
      );
    case "comment":
      return (
        <svg {...props}>
          <path d="M6 17.5 4 20v-4.2A7 7 0 1 1 12 19H8" />
        </svg>
      );
    case "eye":
      return (
        <svg {...props}>
          <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" />
          <circle cx="12" cy="12" r="2.2" />
        </svg>
      );
    case "reach":
      return (
        <svg {...props}>
          <path d="M12 19V6M7 10l5-5 5 5" />
        </svg>
      );
    case "external":
      return (
        <svg {...props}>
          <path d="M14 5h5v5M19 5l-8 8" />
          <path d="M17 13.5V19H5V7h5.5" />
        </svg>
      );
    case "settings":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M18.4 5.6 16.9 7.1M7.1 16.9 5.6 18.4" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}
