import { getTweet } from "react-tweet/api";
import { UnrecoverableError } from "bullmq";
import { textSplitter } from "../textSplitter.js";
export async function tweetIngest(link: string) {
  const postId = new URL(link).pathname.split("/").filter(Boolean).at(-1);

  if (!postId || !/^\d{1,40}$/.test(postId)) {
    throw new UnrecoverableError("The memory has no valid tweet ID");
  }

  const tweet = await getTweet(postId, { signal: AbortSignal.timeout(10_000) });

  if (!tweet) {
    throw new UnrecoverableError("The tweet could not be found");
  }

  const text = `tweet: ${tweet?.text}, username:${tweet.user.name}, screenname:${tweet.user.screen_name}`;
  const docs = [];
  docs.push(text);

  const chunks = await textSplitter.createDocuments(docs);

  if (!chunks || chunks?.length === 0) {
    throw new Error("no data in memory.");
  }

  const textsForEmbeddings = chunks.map((chunk) => chunk.pageContent);

  return textsForEmbeddings;
}
