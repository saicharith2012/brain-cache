import { UnrecoverableError } from "bullmq";
import { load } from "cheerio";
import { textSplitter } from "../textSplitter.js";

export async function linkIngest(link: string) {
  const response = await fetch(link, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) {
    throw Object.assign(new Error("The page could not be fetched"), { status: response.status });
  }

  const $ = load(await response.text());
  const text = $("body").text().trim();
  if (!text) throw new UnrecoverableError("The page has no indexable text");

  const chunks = await textSplitter.createDocuments([
    `${text} from source: ${link}`,
  ]);
  return chunks.map((chunk) => chunk.pageContent);
}
