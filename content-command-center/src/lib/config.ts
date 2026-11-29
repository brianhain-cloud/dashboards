import type { ChannelKey, ChannelRecord } from "./types";

export const BUFFER_API_URL = "https://api.buffer.com";

export function bufferOrganizationId(): string {
  return process.env.BUFFER_ORGANIZATION_ID?.trim() || "68125e8099360c933053c318";
}

export function defaultChannels(): ChannelRecord[] {
  return [
    {
      id: "ch_linkedin",
      key: "LinkedIn",
      service: "linkedin",
      bufferChannelId: process.env.BUFFER_LINKEDIN_CHANNEL_ID?.trim() || "68125eab3dcfffe9e720a162",
      name: "LinkedIn",
      handle: null,
      avatarUrl: null,
      connected: false,
      manual: false,
    },
    {
      id: "ch_x",
      key: "X",
      service: "twitter",
      bufferChannelId: process.env.BUFFER_X_CHANNEL_ID?.trim() || "681260a43dcfffe9e7428db7",
      name: "X",
      handle: null,
      avatarUrl: null,
      connected: false,
      manual: false,
    },
    {
      id: "ch_threads",
      key: "Threads",
      service: "threads",
      bufferChannelId: process.env.BUFFER_THREADS_CHANNEL_ID?.trim() || "6a551c8c80cc80cdcaac5399",
      name: "Threads",
      handle: null,
      avatarUrl: null,
      connected: false,
      manual: false,
    },
    {
      id: "ch_instagram",
      key: "Instagram",
      service: "instagram",
      bufferChannelId: null,
      name: "Instagram",
      handle: null,
      avatarUrl: null,
      connected: false,
      manual: true,
    },
    {
      id: "ch_substack",
      key: "Substack",
      service: "substack",
      bufferChannelId: null,
      name: "Substack",
      handle: null,
      avatarUrl: null,
      connected: false,
      manual: true,
    },
  ];
}

export function bufferChannelId(key: ChannelKey, channels: ChannelRecord[]): string | null {
  const row = channels.find((channel) => channel.key === key);
  if (!row || row.manual) return null;
  return row.bufferChannelId;
}

export function isBufferConfigured(): boolean {
  return Boolean(process.env.BUFFER_API_KEY?.trim());
}
