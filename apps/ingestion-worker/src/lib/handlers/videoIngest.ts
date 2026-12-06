import { textSplitter } from "../textSplitter.js";
import { supadataApiKey } from "../../config.js";
import { UnrecoverableError } from "bullmq";

const missingTranscriptMessage =
  "No accessible captions were found for this YouTube video. Braincache needs a transcript to index it for chat.";

function youtubeVideoId(link: string) {
  const idPattern = /^[\w-]{11}$/;
  if (idPattern.test(link)) return link;

  let url: URL;
  try {
    url = new URL(link);
  } catch {
    throw new UnrecoverableError("A valid YouTube video URL is required");
  }
  if (!["https:", "http:"].includes(url.protocol)) {
    throw new UnrecoverableError("A valid YouTube video URL is required");
  }

  const host = url.hostname.replace(/^www\./, "");
  const [, path, pathId] = url.pathname.split("/");
  let id: string | null | undefined;
  if (host === "youtu.be") {
    id = path;
  } else if (
    [
      "youtube.com",
      "m.youtube.com",
      "music.youtube.com",
      "youtube-nocookie.com",
    ].includes(host)
  ) {
    if (path === "watch") id = url.searchParams.get("v");
    else if (["shorts", "live", "embed", "v"].includes(path ?? "")) id = pathId;
  }

  if (!id || !idPattern.test(id)) {
    throw new UnrecoverableError("A valid YouTube video URL is required");
  }
  return id;
}

export async function videoIngest(link: string) {
  if (!supadataApiKey?.trim()) {
    throw new UnrecoverableError("The YouTube transcript service is missing configuration");
  }

  const endpoint = new URL("https://api.supadata.ai/v1/transcript");
  endpoint.search = new URLSearchParams({
    url: `https://www.youtube.com/watch?v=${youtubeVideoId(link)}`,
    text: "true",
    mode: "native",
  }).toString();

  const response = await fetch(endpoint, {
    headers: { "x-api-key": supadataApiKey.trim() },
    redirect: "error",
    signal: AbortSignal.timeout(20_000),
  });

  if (response.status === 206) throw new UnrecoverableError(missingTranscriptMessage);
  if (response.status === 401 || response.status === 403) {
    throw new UnrecoverableError(`The transcript service rejected its credentials (HTTP ${response.status})`);
  }
  if (response.status === 400 || response.status === 404 || response.status === 410 || response.status === 422) {
    throw new UnrecoverableError(missingTranscriptMessage);
  }
  if (response.status === 429) {
    throw new Error(
      "Supadata transcript rate or quota limit exceeded (HTTP 429)",
    );
  }
  if (response.status !== 200) {
    throw new Error(
      `Supadata transcript request failed (HTTP ${response.status})`,
    );
  }

  const result: unknown = await response.json().catch(() => null);
  if (
    !result ||
    typeof result !== "object" ||
    !("content" in result) ||
    typeof result.content !== "string"
  ) {
    throw new Error("Supadata returned an invalid transcript response");
  }

  const transcript = result.content.trim();
  if (!transcript) {
    throw new UnrecoverableError(missingTranscriptMessage);
  }

  const chunks = await textSplitter.createDocuments([transcript]);
  if (chunks.length === 0) {
    throw new UnrecoverableError(missingTranscriptMessage);
  }

  return chunks.map((chunk) => chunk.pageContent);
}
