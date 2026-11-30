import { getUserId } from "lib/auth/session";
import { z } from "zod";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import {
  embeddingModel,
  googleGenaiApiKey,
  qdrantCollectionName,
} from "../../../config";
import { TaskType } from "@google/generative-ai";
import { client } from "@repo/qdrantdb/client";
import OpenAI from "openai";

export async function POST(req: Request) {
  let stage = "session";

  try {
    const userId = await getUserId();
    if (!userId) {
      return new Response("Unauthorized", { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = z
      .object({ query: z.string().trim().min(1) })
      .safeParse(body);
    if (!parsed.success) {
      return new Response("A question is required.", { status: 400 });
    }

    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
      console.error("[chat] DEEPSEEK_API_KEY is missing");
      return new Response("Chat is unavailable.", { status: 503 });
    }

    const { query } = parsed.data;
    stage = "gemini-embedding";
    const embeddings = new GoogleGenerativeAIEmbeddings({
      model: embeddingModel,
      taskType: TaskType.RETRIEVAL_QUERY,
      apiKey: googleGenaiApiKey,
    });

    const vector = await embeddings.embedQuery(query);

    stage = "qdrant-search";
    const { points: chunks } = await client.query(qdrantCollectionName!, {
      query: vector,
      limit: 3,
      filter: {
        must: [
          {
            key: "userId",
            match: {
              value: userId,
            },
          },
        ],
      },
      with_payload: true,
      with_vector: false,
    });

    const context = chunks.map(({ payload }) => ({
      title: payload?.title,
      type: payload?.type,
      content: payload?.chunkText,
    }));
    stage = "deepseek-completion";
    const deepseek = new OpenAI({
      apiKey,
      baseURL: "https://api.deepseek.com",
    });
    const upstream = new AbortController();
    const signal = AbortSignal.any([req.signal, upstream.signal]);
    // DeepSeek extends Chat Completions with a provider-specific thinking toggle.
    const completionRequest = {
      model: "deepseek-flash",
      stream: true,
      thinking: { type: "disabled" },
      messages: [
        {
          role: "system",
          content:
            "You are Braincache, a personal assistant for recalling saved memories. " +
            "Use the relevant excerpts as reference data and mention the source at the start. " +
            "If sources differ, explain what each says. If the excerpts are insufficient, say so. " +
            "Answer in a casual tone in at most 10 lines.",
        },
        {
          role: "user",
          content: JSON.stringify({ question: query, memoryExcerpts: context }),
        },
      ],
    } satisfies OpenAI.ChatCompletionCreateParamsStreaming & {
      thinking: { type: "disabled" };
    };
    const responseStream = await deepseek.chat.completions.create(
      completionRequest,
      { signal },
    );
    const iterator = responseStream[Symbol.asyncIterator]();
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          while (!signal.aborted) {
            const { value, done } = await iterator.next();
            if (signal.aborted) break;
            if (done) {
              controller.close();
              return;
            }
            const content = value.choices[0]?.delta.content;
            if (content) {
              controller.enqueue(encoder.encode(content));
              return;
            }
          }
        } catch {
          if (!signal.aborted) {
            controller.enqueue(
              encoder.encode("\n[Chat response interrupted.]\n"),
            );
          }
        }
        if (!upstream.signal.aborted) controller.close();
      },
      cancel() {
        upstream.abort();
        return iterator.return?.().then(() => undefined);
      },
    });

    // Which memories the answer drew on, deduplicated, for the client to cite.
    const seen = new Set<string>();
    const sources = chunks
      .map((c) => ({
        contentId: String(c.payload?.contentId ?? ""),
        title: String(c.payload?.title ?? ""),
        type: String(c.payload?.type ?? ""),
      }))
      .filter(
        (s) => s.contentId && !seen.has(s.contentId) && seen.add(s.contentId),
      );

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
        // URI-encoded because header values must be ASCII
        "X-Braincache-Sources": encodeURIComponent(JSON.stringify(sources)),
      },
    });
  } catch (error) {
    if (!req.signal.aborted) {
      const status =
        error instanceof Error &&
        "status" in error &&
        typeof error.status === "number"
          ? error.status
          : error instanceof Error &&
              error.name === "QdrantClientUnexpectedResponseError"
            ? Number(
                /^Unexpected Response: (\d{3})\b/.exec(error.message)?.[1],
              ) || undefined
            : undefined;

      console.error("[chat] Request failed", { stage, status });
    }
    return new Response("Chat is unavailable.", { status: 500 });
  }
}
