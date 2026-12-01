import type { ChannelKey, Pillar, PostStatus } from "@/lib/types";

export function Bolt({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M13 2 4 14h7l-1 8 10-14h-7l0-6z" fill="currentColor" />
    </svg>
  );
}

export function ChannelDot({ channel }: { channel: string }) {
  return <span className={`cdot c-${channel.toLowerCase()}`} title={channel} />;
}

export function ChannelFace({ channel, avatarUrl }: { channel: string; avatarUrl?: string | null }) {
  if (avatarUrl) {
    return (
      <span className="avatar" title={channel}>
        <img src={avatarUrl} alt="" />
      </span>
    );
  }
  return <ChannelDot channel={channel} />;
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
