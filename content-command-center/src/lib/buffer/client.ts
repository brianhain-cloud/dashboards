/**
 * Buffer GraphQL client (https://api.buffer.com).
 *
 * DRAFTS AND IDEAS ONLY.
 * This module can list channels, posts, ideas, and aggregated metrics, and it
 * can create a draft (`createPost` with `saveToDraft: true`) or an idea.
 * It cannot queue, schedule, share now, or publish. There is no function for
 * those operations. createDraftPost builds the payload itself and every
 * mutation is checked by assertDraftOnly before it is sent.
 *
 * Buffer's createPost input requires a ShareMode even for drafts. The official
 * "Create Draft Post" example sends mode addToQueue together with
 * saveToDraft: true, and documents that the post is stored as a draft and is
 * not published until someone schedules it later. This client always sends
 * that pair, never a dueAt, and never any other mutation.
 */

import { BUFFER_API_URL, bufferOrganizationId } from "../config";
import { assertDraftOnly, DraftOnlyError } from "./guard";

export interface BufferClientOptions {
  apiKey: string;
  organizationId?: string;
  fetch?: typeof fetch;
  endpoint?: string;
}

export interface BufferChannel {
  id: string;
  name: string;
  displayName: string | null;
  service: string;
  avatar: string | null;
  timezone: string | null;
  isDisconnected: boolean;
}

export interface BufferMetric {
  type: string;
  name?: string;
  value: number;
  unit: string;
}

export interface BufferPost {
  id: string;
  text: string;
  status: string;
  dueAt: string | null;
  sentAt: string | null;
  createdAt: string | null;
  channelId: string;
  channelService: string | null;
  externalLink: string | null;
  metrics: BufferMetric[] | null;
  metricsUpdatedAt: string | null;
}

export interface BufferIdea {
  id: string;
  title: string | null;
  text: string | null;
  createdAt: string | null;
}

export interface BufferAggregate {
  metrics: BufferMetric[];
  metricsUpdatedAt: string | null;
}

interface GraphQLResponse<T> {
  data?: T;
  errors?: { message: string }[];
}

export class BufferApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BufferApiError";
  }
}

export function createBufferClient(options: BufferClientOptions) {
  const apiKey = options.apiKey?.trim();
  if (!apiKey) throw new BufferApiError("BUFFER_API_KEY is not set.");
  const fetcher = options.fetch ?? fetch;
  const endpoint = options.endpoint ?? BUFFER_API_URL;
  const organizationId = options.organizationId ?? bufferOrganizationId();

  async function request<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
    assertDraftOnly(query, variables);
    let response: Response;
    try {
      response = await fetcher(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ query, variables }),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Network error";
      throw new BufferApiError(`Buffer request failed: ${message}`);
    }
    if (!response.ok) {
      throw new BufferApiError(`Buffer returned HTTP ${response.status}.`);
    }
    const payload = (await response.json()) as GraphQLResponse<T>;
    if (payload.errors?.length) {
      throw new BufferApiError(payload.errors.map((error) => error.message).join("; "));
    }
    if (!payload.data) throw new BufferApiError("Buffer returned an empty response.");
    return payload.data;
  }

  return {
    organizationId,

    async listChannels(): Promise<BufferChannel[]> {
      const data = await request<{ channels: BufferChannel[] }>(
        `query Channels($input: ChannelsInput!) {
          channels(input: $input) {
            id
            name
            displayName
            service
            avatar
            timezone
            isDisconnected
          }
        }`,
        { input: { organizationId } },
      );
      return data.channels ?? [];
    },

    async listPosts(options?: { channelIds?: string[]; status?: string[]; pageSize?: number }): Promise<BufferPost[]> {
      const pageSize = Math.min(options?.pageSize ?? 50, 100);
      const posts: BufferPost[] = [];
      let after: string | null = null;
      for (let page = 0; page < 40; page += 1) {
        const filter: Record<string, unknown> = {};
        if (options?.channelIds?.length) filter.channelIds = options.channelIds;
        if (options?.status?.length) filter.status = options.status;
        const data: PostsData = await request<PostsData>(
          `query Posts($input: PostsInput!, $first: Int!, $after: String) {
            posts(first: $first, after: $after, input: $input) {
              edges {
                node {
                  id
                  text
                  status
                  dueAt
                  sentAt
                  createdAt
                  channelId
                  channelService
                  externalLink
                  metrics { type name value unit }
                  metricsUpdatedAt
                }
              }
              pageInfo { hasNextPage endCursor }
            }
          }`,
          { input: { organizationId, filter }, first: pageSize, after },
        );
        const edges = data.posts?.edges ?? [];
        for (const edge of edges) {
          if (edge?.node) posts.push(normalizePost(edge.node));
        }
        if (!data.posts?.pageInfo?.hasNextPage) break;
        after = data.posts.pageInfo.endCursor ?? null;
        if (!after) break;
      }
      return posts;
    },

    async aggregatedMetrics(startDateTime: string, endDateTime: string, channelIds?: string[]): Promise<BufferAggregate> {
      const input: Record<string, unknown> = { organizationId, startDateTime, endDateTime };
      if (channelIds?.length) input.channelIds = channelIds;
      const data = await request<{ aggregatedPostMetrics: { metrics: BufferMetric[]; metricsUpdatedAt: string | null } }>(
        `query Aggregated($input: AggregatedPostMetricsInput!) {
          aggregatedPostMetrics(input: $input) {
            metrics { type value unit }
            metricsUpdatedAt
          }
        }`,
        { input },
      );
      return {
        metrics: data.aggregatedPostMetrics?.metrics ?? [],
        metricsUpdatedAt: data.aggregatedPostMetrics?.metricsUpdatedAt ?? null,
      };
    },

    async listIdeas(): Promise<BufferIdea[]> {
      const ideas: BufferIdea[] = [];
      let after: string | null = null;
      for (let page = 0; page < 20; page += 1) {
        const data: IdeasData = await request<IdeasData>(
          `query Ideas($input: IdeasInput!, $first: Int!, $after: String) {
            ideas(first: $first, after: $after, input: $input) {
              edges {
                node {
                  id
                  createdAt
                  content { title text }
                }
              }
              pageInfo { hasNextPage endCursor }
            }
          }`,
          { input: { organizationId }, first: 50, after },
        );
        for (const edge of data.ideas?.edges ?? []) {
          if (!edge?.node) continue;
          ideas.push({
            id: edge.node.id,
            title: edge.node.content?.title ?? null,
            text: edge.node.content?.text ?? null,
            createdAt: normalizeTimestamp(edge.node.createdAt),
          });
        }
        if (!data.ideas?.pageInfo?.hasNextPage) break;
        after = data.ideas.pageInfo.endCursor ?? null;
        if (!after) break;
      }
      return ideas;
    },

    /**
     * Create a Buffer draft. This never queues or publishes.
     * saveToDraft is hard-coded true inside this function.
     */
    async createDraftPost(args: { channelId: string; text: string }): Promise<{ id: string; text: string; status: string | null }> {
      if (!args.channelId.trim()) throw new DraftOnlyError("A channel id is required.");
      if (!args.text.trim()) throw new DraftOnlyError("Draft text is empty.");
      const input = {
        text: args.text,
        channelId: args.channelId,
        schedulingType: "automatic",
        mode: "addToQueue",
        saveToDraft: true,
        assets: [] as [],
        source: "content-command-center",
      };
      const data = await request<{
        createPost: { __typename?: string; message?: string; post?: { id: string; text: string; status?: string } };
      }>(
        `mutation CreateDraft($input: CreatePostInput!) {
          createPost(input: $input) {
            __typename
            ... on PostActionSuccess { post { id text status } }
            ... on MutationError { message }
          }
        }`,
        { input },
      );
      const result = data.createPost;
      if (!result?.post?.id) {
        throw new BufferApiError(result?.message || "Buffer did not create a draft.");
      }
      return { id: result.post.id, text: result.post.text, status: result.post.status ?? "draft" };
    },

    /** Create an organization-level idea. Ideas are not scheduled and have no channel. */
    async createIdea(args: { title?: string; text: string }): Promise<{ id: string; title: string | null; text: string | null }> {
      if (!args.text.trim() && !args.title?.trim()) throw new DraftOnlyError("Idea text is empty.");
      const input = {
        organizationId,
        content: {
          title: args.title?.trim() || null,
          text: args.text,
        },
      };
      const data = await request<{
        createIdea: { __typename?: string; message?: string; id?: string; content?: { title?: string | null; text?: string | null } };
      }>(
        `mutation CreateIdea($input: CreateIdeaInput!) {
          createIdea(input: $input) {
            __typename
            ... on Idea { id content { title text } }
            ... on MutationError { message }
          }
        }`,
        { input },
      );
      if (!data.createIdea?.id) {
        throw new BufferApiError(data.createIdea?.message || "Buffer did not create an idea.");
      }
      return {
        id: data.createIdea.id,
        title: data.createIdea.content?.title ?? args.title ?? null,
        text: data.createIdea.content?.text ?? args.text,
      };
    },
  };
}

export type BufferClient = ReturnType<typeof createBufferClient>;

interface PostsData {
  posts?: {
    edges?: { node?: BufferPost | null }[] | null;
    pageInfo?: { hasNextPage?: boolean; endCursor?: string | null } | null;
  } | null;
}

interface IdeasData {
  ideas?: {
    edges?: { node?: { id: string; createdAt?: string | number | null; content?: { title?: string | null; text?: string | null } | null } | null }[] | null;
    pageInfo?: { hasNextPage?: boolean; endCursor?: string | null } | null;
  } | null;
}

function normalizePost(node: BufferPost): BufferPost {
  return {
    ...node,
    dueAt: node.dueAt ?? null,
    sentAt: node.sentAt ?? null,
    createdAt: node.createdAt ?? null,
    externalLink: node.externalLink ?? null,
    metrics: node.metrics ?? null,
    metricsUpdatedAt: node.metricsUpdatedAt ?? null,
    channelService: node.channelService ?? null,
  };
}

function normalizeTimestamp(value: string | number | null | undefined): string | null {
  if (value == null) return null;
  if (typeof value === "number") {
    const ms = value < 10_000_000_000 ? value * 1000 : value;
    return new Date(ms).toISOString();
  }
  return value;
}

export function metricValue(metrics: BufferMetric[] | null | undefined, type: string): number | null {
  const found = metrics?.find((metric) => metric.type === type);
  return found ? found.value : null;
}
