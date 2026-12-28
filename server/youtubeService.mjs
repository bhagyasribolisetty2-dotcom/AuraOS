
const videoCache = new Map();
const pendingRequests = new Map();

const CACHE_DURATION = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 1500;

const languages = {
  en: "English",
  te: "Telugu",
  hi: "Hindi",
};

function clearExpiredCache() {
  const now = Date.now();

  for (const [key, value] of videoCache) {
    if (value.expiresAt <= now) {
      videoCache.delete(key);
    }
  }

  while (videoCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = videoCache.keys().next().value;
    videoCache.delete(firstKey);
  }
}

// REQUEST YOUTUBE VIDEOS

async function fetchYouTubeVideos(query, language) {
  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!apiKey) {
    throw new Error("YouTube API key is not configured.");
  }

  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    q: `${query} ${languages[language]}`,
    maxResults: "8",
    order: "relevance",
    relevanceLanguage: language,
    safeSearch: "strict",
    videoEmbeddable: "true",
    videoSyndicated: "true",
    key: apiKey,
  });

  const response = await fetch(
    `https://www.googleapis.com/youtube/v3/search?${params}`,
    {
      signal: AbortSignal.timeout(15000),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    const reason =
      result.error?.errors?.[0]?.reason;

    if (
      reason === "quotaExceeded" ||
      reason === "dailyLimitExceeded"
    ) {
      throw new Error(
        "YouTube daily search quota reached. Please try again later."
      );
    }

    throw new Error(
      "YouTube search is currently unavailable. Check the backend API configuration."
    );
  }

  return (result.items || [])
    .filter(
      (item) =>
        /^[a-zA-Z0-9_-]{11}$/.test(
          item.id?.videoId || ""
        ) && item.snippet
    )
    .map((item) => ({
      id: item.id.videoId,
      title: item.snippet.title || "",
      description: item.snippet.description || "",
      channelTitle: item.snippet.channelTitle || "",

      thumbnail:
        item.snippet.thumbnails?.high?.url ||
        item.snippet.thumbnails?.medium?.url ||
        item.snippet.thumbnails?.default?.url ||
        "",

      publishedAt: item.snippet.publishedAt || "",

      videoUrl:
        `https://www.youtube.com/watch?v=${item.id.videoId}`,

      embeddable: true,
    }));
}

// SHARED VIDEO CACHE

export async function searchYouTubeVideos(
  query,
  language = "en"
) {
  const cleanQuery =
    typeof query === "string"
      ? query.trim().replace(/\s+/g, " ")
      : "";

  if (
    cleanQuery.length < 2 ||
    cleanQuery.length > 180
  ) {
    throw new Error("Invalid video search query.");
  }

  if (!Object.hasOwn(languages, language)) {
    throw new Error("Invalid tutorial language.");
  }

  clearExpiredCache();

  const cacheKey =
    `${language}:${cleanQuery.toLowerCase()}`;

  const cached = videoCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return {
      videos: cached.videos,
      cached: true,
    };
  }

  if (pendingRequests.has(cacheKey)) {
    return pendingRequests.get(cacheKey);
  }

  const request = (async () => {
    const videos = await fetchYouTubeVideos(
      cleanQuery,
      language
    );

    videoCache.set(cacheKey, {
      videos,
      expiresAt: Date.now() + CACHE_DURATION,
    });

    return {
      videos,
      cached: false,
    };
  })();

  pendingRequests.set(cacheKey, request);

  try {
    return await request;
  } finally {
    pendingRequests.delete(cacheKey);
  }
}
