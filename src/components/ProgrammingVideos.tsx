
import { useEffect, useRef, useState } from "react";

import {
  Video,
  PlayCircle,
  Search,
  Bookmark,
  CheckCircle2,
  Circle,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  Cloud,
  AlertCircle,
} from "lucide-react";

import {
  searchProgrammingVideos,
  getVideoProgress,
  updateVideoProgress,
} from "../services/programmingVideoService";

import type {
  VideoLanguage,
  VideoProgress,
} from "../services/programmingVideoService";

import type {
  ProgrammingVideo,
} from "../types/programming";

import { auth } from "../services/firebase";

import "../styles/programmingVideos.css";

interface ProgrammingVideosProps {
  languageId: string;
  language: string;
  topicId: string;
  topic: string;
  youtubeQuery: string;
}

const tutorialLanguages = [
  { id: "en", name: "English" },
  { id: "te", name: "Telugu" },
  { id: "hi", name: "Hindi" },
] as const;

function decodeTitle(title: string) {
  return title
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

export default function ProgrammingVideos(
  props: ProgrammingVideosProps
) {
  const userId = auth.currentUser?.uid ?? "";

  return (
    <VideoWorkspace
      key={`${userId}:${props.languageId}:${props.topicId}`}
      {...props}
      userId={userId}
    />
  );
}

function VideoWorkspace({
  languageId,
  language,
  topicId,
  topic,
  youtubeQuery,
  userId,
}: ProgrammingVideosProps & {
  userId: string;
}) {

  const [tutorialLanguage, setTutorialLanguage] =
    useState<VideoLanguage>("en");

  const [videos, setVideos] =
    useState<ProgrammingVideo[]>([]);

  const [selectedVideo, setSelectedVideo] =
    useState<ProgrammingVideo | null>(null);

  const [progress, setProgress] = useState<
    Record<string, VideoProgress>
  >({});

  const [filter, setFilter] =
    useState("all");

  const [loading, setLoading] =
    useState(false);

  const [loadingProgress, setLoadingProgress] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [cached, setCached] =
    useState(false);

  const [searched, setSearched] =
    useState(false);

  const [error, setError] =
    useState("");

  const [progressError, setProgressError] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  const searchBusy = useRef(false);
  const saveBusy = useRef(false);

  const searchQuery =
    youtubeQuery ||
    `${language} ${topic} programming tutorial`;

  const fallbackUrl =
    "https://www.youtube.com/results?search_query=" +
    encodeURIComponent(
      `${searchQuery} ${
        tutorialLanguages.find(
          (item) => item.id === tutorialLanguage
        )?.name || ""
      }`
    );

  // RESTORE FIREBASE PROGRESS

  useEffect(() => {
    let cancelled = false;

    async function loadProgress() {
      setLoadingProgress(true);
      setProgressError("");

      try {
        if (
          !userId ||
          auth.currentUser?.uid !== userId
        ) {
          throw new Error("Please sign in again.");
        }

        const result = await getVideoProgress(
          languageId,
          topicId
        );

        if (
          !cancelled &&
          auth.currentUser?.uid === userId
        ) {
          setProgress(result);
        }
      } catch {
        if (!cancelled) {
          setProgressError(
            "Unable to load saved video progress."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingProgress(false);
        }
      }
    }

    void loadProgress();

    return () => {
      cancelled = true;
    };
  }, [
    languageId,
    topicId,
    userId,
    reloadKey,
  ]);

  // FETCH RECOMMENDATIONS

  async function findVideos() {
    if (searchBusy.current) return;

    searchBusy.current = true;

    setLoading(true);
    setError("");
    setSelectedVideo(null);

    try {
      const result =
        await searchProgrammingVideos(
          searchQuery,
          tutorialLanguage
        );

      if (auth.currentUser?.uid !== userId) {
        return;
      }

      setVideos(result.videos);
      setCached(result.cached);
      setSearched(true);
      setFilter("all");

    } catch (err) {
      setVideos([]);
      setSearched(true);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to find video tutorials."
      );
    } finally {
      searchBusy.current = false;
      setLoading(false);
    }
  }

  // SAVE BOOKMARK OR WATCHED STATUS

  async function toggleProgress(
    videoId: string,
    field: "watched" | "bookmarked"
  ) {
    if (
      loadingProgress ||
      progressError ||
      saveBusy.current ||
      auth.currentUser?.uid !== userId
    ) {
      return;
    }

    saveBusy.current = true;
    setSaving(true);

    const previous = progress[videoId] ?? {
      videoId,
      watched: false,
      bookmarked: false,
    };

    const next = {
      ...previous,
      [field]: !previous[field],
    };

    try {
      await updateVideoProgress(
        languageId,
        topicId,
        videoId,
        { [field]: next[field] }
      );

      setProgress((current) => ({
        ...current,
        [videoId]: next,
      }));

    } catch {
      setProgressError(
        "Unable to save video progress. Please retry."
      );
    } finally {
      saveBusy.current = false;
      setSaving(false);
    }
  }

  // FILTER RECOMMENDATIONS

  const filteredVideos = videos.filter((video) => {
    if (filter === "bookmarked") {
      return progress[video.id]?.bookmarked;
    }

    if (filter === "watched") {
      return progress[video.id]?.watched;
    }

    return true;
  });

  const watchedCount = videos.filter(
    (video) => progress[video.id]?.watched
  ).length;

  const bookmarkedCount = videos.filter(
    (video) => progress[video.id]?.bookmarked
  ).length;

  const progressDisabled =
    saving || loadingProgress || !!progressError;

  return (
    <section className="dashboard-panel programming-videos">

      {/* HEADER */}

      <div className="panel-header">

        <div>

          <h2>YouTube Video Learning</h2>

          <p>
            {language} · {topic}
          </p>

        </div>

        <Video
          size={30}
          color="#ef4444"
        />

      </div>

      {/* LANGUAGE SELECTOR */}

      <div className="video-language-selector">

        {tutorialLanguages.map((item) => (
          <button
            key={item.id}
            disabled={loading}
            className={
              `video-language-button ` +
              `${tutorialLanguage === item.id ? "active" : ""}`
            }
            onClick={() => {
              setTutorialLanguage(item.id);
              setVideos([]);
              setSelectedVideo(null);
              setSearched(false);
              setError("");
              setCached(false);
            }}
          >
            {item.name}
          </button>
        ))}

      </div>

      <button
        className="primary-button"
        disabled={loading}
        onClick={() => void findVideos()}
      >
        {loading ? (
          <LoaderCircle
            size={18}
            className="loading-spinner"
          />
        ) : searched ? (
          <RefreshCw size={18} />
        ) : (
          <Search size={18} />
        )}

        {loading
          ? "Finding tutorials..."
          : searched
            ? "Reload Recommendations"
            : "Find Video Tutorials"}

      </button>

      {/* API ERRORS */}

      {error && (
        <div className="auth-error" role="alert">

          <AlertCircle size={18} />

          <span>{error}</span>

        </div>
      )}

      {/* STORAGE ERRORS */}

      {progressError && (
        <div className="video-progress-error">

          <p>{progressError}</p>

          <button
            className="secondary-button"
            onClick={() =>
              setReloadKey((value) => value + 1)
            }
          >
            Retry
          </button>

        </div>
      )}

      {/* EMBEDDED VIDEO PLAYER */}

      {selectedVideo ? (
        <div className="video-player-container">

          <div className="video-player">

            <iframe
              key={selectedVideo.id}
              src={
                "https://www.youtube-nocookie.com/embed/" +
                selectedVideo.id
              }
              title={decodeTitle(selectedVideo.title)}
              allow={
                "accelerometer; autoplay; " +
                "clipboard-write; encrypted-media; " +
                "gyroscope; picture-in-picture; " +
                "web-share"
              }
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />

          </div>

          <div className="video-player-information">

            <h2>
              {decodeTitle(selectedVideo.title)}
            </h2>

            <p>
              {decodeTitle(selectedVideo.channelTitle)}
            </p>

            <a
              href={selectedVideo.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="secondary-button"
            >
              Open in YouTube
              <ExternalLink size={17} />
            </a>

          </div>

        </div>

      ) : (
        <div className="video-player-empty">

          <PlayCircle
            size={60}
            color="#ef4444"
          />

          <h2>
            {loading
              ? "Finding video tutorials..."
              : "Learn through video tutorials"}
          </h2>

          <p>
            Select a recommended video to start watching
            directly inside AuraOS.
          </p>

        </div>
      )}

      {/* RECOMMENDATION STATISTICS */}

      {videos.length > 0 && (
        <>

          <div className="video-metrics">

            <article>

              <Video size={22} />

              <strong>{videos.length}</strong>

              <span>Recommended</span>

            </article>

            <article>

              <CheckCircle2
                size={22}
                color="#22c55e"
              />

              <strong>{watchedCount}</strong>

              <span>Watched</span>

            </article>

            <article>

              <Bookmark
                size={22}
                color="#eab308"
              />

              <strong>{bookmarkedCount}</strong>

              <span>Bookmarked</span>

            </article>

          </div>

          {/* FILTER TOOLBAR */}

          <div className="video-filter-toolbar">

            <h2>Recommended Tutorials</h2>

            <select
              value={filter}
              aria-label="Filter videos"
              onChange={(event) =>
                setFilter(event.target.value)
              }
            >
              <option value="all">
                All Videos
              </option>

              <option value="bookmarked">
                Bookmarked
              </option>

              <option value="watched">
                Watched
              </option>
            </select>

          </div>

          {cached && (
            <div className="ai-storage-status">

              <Cloud size={17} />

              Loaded cached recommendations

            </div>
          )}

          {/* VIDEO CARDS */}

          <div className="programming-video-grid">

            {filteredVideos.map((video) => {

              const status = progress[video.id];

              const active =
                selectedVideo?.id === video.id;

              return (
                <article
                  key={video.id}
                  className={
                    `programming-video-card ` +
                    `${active ? "active" : ""}`
                  }
                >

                  <button
                    type="button"
                    className="video-thumbnail"
                    onClick={() =>
                      setSelectedVideo(video)
                    }
                    aria-label={
                      `Play ${decodeTitle(video.title)}`
                    }
                  >

                    <img
                      src={video.thumbnail}
                      alt={decodeTitle(video.title)}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />

                    <div className="video-play-overlay">

                      <PlayCircle size={42} />

                    </div>

                  </button>

                  <div className="video-card-body">

                    <button
                      className="video-title-button"
                      onClick={() =>
                        setSelectedVideo(video)
                      }
                    >
                      {decodeTitle(video.title)}
                    </button>

                    <p>
                      {decodeTitle(video.channelTitle)}
                    </p>

                    <div className="video-card-actions">

                      <button
                        className="secondary-button"
                        disabled={progressDisabled}
                        aria-pressed={
                          !!status?.watched
                        }
                        onClick={() =>
                          void toggleProgress(
                            video.id,
                            "watched"
                          )
                        }
                      >

                        {status?.watched ? (
                          <CheckCircle2
                            size={17}
                            color="#22c55e"
                          />
                        ) : (
                          <Circle size={17} />
                        )}

                        {status?.watched
                          ? "Watched"
                          : "Mark Watched"}

                      </button>

                      <button
                        className="secondary-button"
                        disabled={progressDisabled}
                        aria-label="Toggle bookmark"
                        aria-pressed={
                          !!status?.bookmarked
                        }
                        onClick={() =>
                          void toggleProgress(
                            video.id,
                            "bookmarked"
                          )
                        }
                      >

                        <Bookmark
                          size={18}
                          color={
                            status?.bookmarked
                              ? "#eab308"
                              : undefined
                          }
                          fill={
                            status?.bookmarked
                              ? "#eab308"
                              : "none"
                          }
                        />

                      </button>

                    </div>

                    <a
                      href={video.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="video-external-link"
                    >
                      Open in YouTube
                      <ExternalLink size={14} />
                    </a>

                  </div>

                </article>
              );
            })}

          </div>

          {filteredVideos.length === 0 && (
            <p>No videos match this filter.</p>
          )}

        </>
      )}

      {searched &&
        !loading &&
        !error &&
        videos.length === 0 && (
          <p>
            No matching videos were found.
            Try another tutorial language.
          </p>
      )}

      {/* FALLBACK SEARCH */}

      <div className="video-fallback">

        <p>
          Can't find the tutorial you need?
        </p>

        <a
          href={fallbackUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="secondary-button"
        >

          Search on YouTube

          <ExternalLink size={17} />

        </a>

      </div>

      <p className="ai-disclaimer">
        Videos are provided by YouTube.
        Tutorial language is a search preference.
        Watched status is manually recorded.
      </p>

    </section>
  );
}
