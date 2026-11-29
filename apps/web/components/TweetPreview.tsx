"use client";

import { EmbeddedTweet, TweetSkeleton, useTweet } from "react-tweet";
import type { Tweet } from "react-tweet/api";

function normalizeEntities(entities: Tweet["entities"]) {
  return {
    hashtags: Array.isArray(entities?.hashtags) ? entities.hashtags : [],
    user_mentions: Array.isArray(entities?.user_mentions)
      ? entities.user_mentions
      : [],
    urls: Array.isArray(entities?.urls) ? entities.urls : [],
    symbols: Array.isArray(entities?.symbols) ? entities.symbols : [],
    media:
      Array.isArray(entities?.media) && entities.media.length > 0
        ? entities.media
        : undefined,
  };
}

export default function TweetPreview({ link }: { link?: string }) {
  const id = link?.match(/\/status\/(\d+)(?=[/?#]|$)/)?.[1];
  const { data, error, isLoading } = useTweet(id);

  if (id && isLoading) return <TweetSkeleton />;

  if (error || !data) {
    return (
      <p className="px-3.5 pb-1 text-sm text-dim">
        Tweet preview unavailable.
        {id && (
          <>
            {" "}
            <a
              href={`https://x.com/i/status/${id}`}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              Open on X
            </a>
          </>
        )}
      </p>
    );
  }

  const quotedTweet = data.quoted_tweet;
  return (
    <EmbeddedTweet
      tweet={{
        ...data,
        entities: normalizeEntities(data.entities),
        quoted_tweet: quotedTweet && {
          ...quotedTweet,
          entities: normalizeEntities(quotedTweet.entities),
        },
      }}
    />
  );
}
