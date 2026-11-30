import { textSplitter } from "../textSplitter.js";
import { fetchTranscript } from "youtube-transcript-plus";

const missingTranscriptMessage =
  "No accessible captions were found for this YouTube video. Braincache needs a transcript to index it for chat.";

export async function videoIngest(link: string) {
  const transcriptResponse = await fetchTranscript(link).catch(
    (error: unknown) => {
      if (
        error instanceof Error &&
        (error.name === "YoutubeTranscriptNotAvailableError" ||
          error.name === "YoutubeTranscriptDisabledError")
      ) {
        throw new Error(missingTranscriptMessage, { cause: error });
      }
      throw error;
    },
  );

  const transcript = transcriptResponse
    .map(({ text }) => text)
    .join(" ")
    .trim();
  if (!transcript) {
    throw new Error(missingTranscriptMessage);
  }

  const chunks = await textSplitter.createDocuments([transcript]);
  if (chunks.length === 0) {
    throw new Error(missingTranscriptMessage);
  }

  return chunks.map((chunk) => chunk.pageContent);
}
