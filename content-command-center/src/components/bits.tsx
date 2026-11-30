import type { ChannelKey, Pillar, PostStatus } from "@/lib/types";

const CHANNEL_COLOR: Record<string, string> = {
  LinkedIn: "#0a66c2",
  X: "#111111",
  Threads: "#111111",
  Instagram: "#d62976",
  Substack: "#ff6719",
};

export function Bolt({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M13 2 4 14h7l-1 8 10-14h-7l0-6z" fill="currentColor" />
    </svg>
  );
}

export function ChannelFace({ channel, avatarUrl }: { channel: string; avatarUrl?: string | null }) {
  const letter = channel === "X" ? "𝕏" : channel.slice(0, 1);
  return (
    <span className="avatar" style={{ background: CHANNEL_COLOR[channel] ?? "#64748b" }} title={channel}>
      {avatarUrl ? <img src={avatarUrl} alt="" /> : letter}
    </span>
  );
}

export function PillarChip({ pillar }: { pillar: Pillar | null }) {
  if (!pillar) return null;
  return <span className={`mini ${pillar.toLowerCase()}`}>{pillar}</span>;
}

export function statusLabel(status: PostStatus): string {
  if (status === "Posted") return "Published";
  if (status === "Drafting") return "Draft";
  return status;
}

export function StatusChip({ status }: { status: PostStatus }) {
  return <span className={`status-pill ${status.toLowerCase()}`}>{statusLabel(status)}</span>;
}

export function ChannelFaces({ channels, avatars }: { channels: ChannelKey[]; avatars?: Record<string, string | null> }) {
  if (!channels.length) return <span className="muted">No channel</span>;
  return (
    <span className="avatar-row">
      {channels.map((channel) => (
        <ChannelFace key={channel} channel={channel} avatarUrl={avatars?.[channel]} />
      ))}
    </span>
  );
}

export function Bar({ value, max, hot = false }: { value: number; max: number; hot?: boolean }) {
  const width = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className={hot && value > 0 ? "bar hot" : "bar"} aria-hidden="true">
      <span style={{ width: `${width}%` }} />
    </div>
  );
}
