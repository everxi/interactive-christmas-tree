import React, { useEffect, useRef, useState } from "react";
import { useStore } from "../store";
import { TreeMorphState } from "../types";
import { saveWish } from "../utils/wishes";
import { THEMES } from "../constants";

// How long the wish bar stays visible after the last pointer/keyboard activity.
const WISH_BAR_IDLE_MS = 3500;

const UI: React.FC = () => {
  const {
    triggerWish,
    isFlyingWish,
    morphProgress,
    treeState,
    startRide,
    exitRide,
    theme,
  } = useStore((state) => state);

  const [wishText, setWishText] = useState("");
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [isWishBarVisible, setIsWishBarVisible] = useState(false);
  const wishFocusedRef = useRef(false);
  const wishHideTimerRef = useRef<number | null>(null);
  const themeConfig = THEMES[theme];
  const accent = themeConfig.uiAccent;

  const copy = {
    title: "圣诞快乐",
    subtitleLine1: "愿这个冬天的星光与温暖，",
    subtitleLine2: "都如期而至",
    startJourney: "启程",
    exitRide: "退出旅程",
    wishPlaceholder: "许个愿望...",
    send: "发送",
    musicToggleAria: isMusicPlaying ? "静音或暂停背景音乐" : "播放背景音乐",
  };

  useEffect(() => {
    const audio = document.getElementById("bgm") as HTMLAudioElement | null;
    if (!audio) return;

    const syncMusicState = () => {
      setIsMusicPlaying(!audio.paused && !audio.muted);
    };

    syncMusicState();
    audio.addEventListener("play", syncMusicState);
    audio.addEventListener("pause", syncMusicState);
    audio.addEventListener("volumechange", syncMusicState);

    return () => {
      audio.removeEventListener("play", syncMusicState);
      audio.removeEventListener("pause", syncMusicState);
      audio.removeEventListener("volumechange", syncMusicState);
    };
  }, []);

  const handleToggleMusic = () => {
    const audio = document.getElementById("bgm") as HTMLAudioElement | null;
    if (!audio) return;

    audio.dataset.userControlled = "true";

    if (!audio.paused && !audio.muted) {
      audio.pause();
      setIsMusicPlaying(false);
    } else {
      audio.muted = false;
      if (audio.volume === 0) audio.volume = 0.5;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          setIsMusicPlaying(false);
        });
      }
      setIsMusicPlaying(true);
    }
  };

  const handleSendWish = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedWish = wishText.trim();
    if (!trimmedWish || isFlyingWish) return;

    triggerWish();
    setWishText("");
    void saveWish(trimmedWish);
  };

  const isIntroMode =
    treeState === TreeMorphState.INTRO_MORPH ||
    treeState === TreeMorphState.INTRO_RIBBON;

  const isRideMode =
    treeState === TreeMorphState.RIDE ||
    treeState === TreeMorphState.RIDE_PREPARE ||
    treeState === TreeMorphState.RIDE_RIBBON ||
    treeState === TreeMorphState.RIDE_FIREWORK;

  const isTreeReady = morphProgress > 0.8 && !isIntroMode;
  const isWishReady = isTreeReady && !isRideMode;
  const isWishReadyRef = useRef(isWishReady);
  isWishReadyRef.current = isWishReady;
  const showWishBar = isWishReady && isWishBarVisible;

  const clearWishHideTimer = () => {
    if (wishHideTimerRef.current !== null) {
      window.clearTimeout(wishHideTimerRef.current);
      wishHideTimerRef.current = null;
    }
  };

  const scheduleWishHide = () => {
    clearWishHideTimer();
    wishHideTimerRef.current = window.setTimeout(() => {
      wishHideTimerRef.current = null;
      if (!wishFocusedRef.current) {
        setIsWishBarVisible(false);
      }
    }, WISH_BAR_IDLE_MS);
  };

  const wakeWishBar = () => {
    if (!isWishReadyRef.current) return;
    setIsWishBarVisible(true);
    scheduleWishHide();
  };

  // Static view starts with the wish bar hidden. On desktop, mouse/pen motion
  // wakes it; on touch devices, a tap (pointerdown) wakes it. Keyboard input
  // also counts as activity. After a few idle seconds it fades back out.
  useEffect(() => {
    if (!isWishReady) {
      clearWishHideTimer();
      wishFocusedRef.current = false;
      setIsWishBarVisible(false);
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === "mouse" || event.pointerType === "pen") {
        wakeWishBar();
      }
    };
    const handlePointerDown = () => wakeWishBar();
    const handleKeyDown = () => wakeWishBar();

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      clearWishHideTimer();
    };
  }, [isWishReady]);

  const handleWishFormFocus = () => {
    wishFocusedRef.current = true;
    clearWishHideTimer();
    setIsWishBarVisible(true);
  };

  const handleWishFormBlur = (event: React.FocusEvent<HTMLFormElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    wishFocusedRef.current = false;
    if (isWishReadyRef.current) scheduleWishHide();
  };

  return (
    <div className="absolute inset-0 pointer-events-none p-5 sm:p-7 md:p-10 z-10 flex flex-col justify-between">
      {/* TOP SECTION: Header (Left) + Controls (Right) */}
      <div className="flex justify-between items-start w-full gap-3">
        {/* Header (Top Left) */}
        <div
          className={`flex flex-col items-start gap-1.5 sm:gap-2 min-w-0 transition-opacity duration-1000 ${
            isRideMode ? "opacity-0" : "opacity-100"
          }`}
        >
          <h1
            className="text-xl sm:text-3xl md:text-4xl font-bold tracking-[0.15em] whitespace-nowrap"
            style={{
              fontFamily: "serif",
              background: `linear-gradient(90deg, ${themeConfig.titleGradient[0]} 0%, ${themeConfig.titleGradient[1]} 50%, ${themeConfig.titleGradient[2]} 100%)`,
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter: `drop-shadow(0 0 15px ${accent}4d)`,
            }}
          >
            {copy.title}
          </h1>
          <p className="text-white/80 text-[10px] sm:text-xs font-light tracking-[0.14em] sm:tracking-[0.2em] leading-relaxed">
            {copy.subtitleLine1}
            <br className="sm:hidden" />
            {copy.subtitleLine2}
          </p>
        </div>

        {/* Top Right Controls (Start/Exit Ride + Music Icon) */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-black/30 p-1 shadow-[0_6px_24px_rgba(0,0,0,0.28)] backdrop-blur-md sm:gap-1.5 sm:p-1.5">
          {isTreeReady && !isRideMode && (
            <div className="relative shrink-0">
              <button
                onClick={startRide}
                className="group flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border bg-white/[0.04] px-3 transition-all duration-300 hover:bg-white/10 active:scale-95 sm:h-9 sm:gap-2 sm:px-4 shrink-0"
                style={{ borderColor: `${accent}66`, boxShadow: `0 0 14px ${accent}1f` }}
              >
                <span
                  className="text-[10px] tracking-[0.14em] sm:tracking-[0.2em] font-bold"
                  style={{ color: accent }}
                >
                  {copy.startJourney}
                </span>
                <div
                  className="w-1.5 h-1.5 rounded-full shrink-0 group-hover:scale-125 transition-transform duration-300"
                  style={{
                    backgroundColor: accent,
                    boxShadow: `0 0 6px ${accent}`,
                  }}
                />
              </button>
              <span
                aria-hidden="true"
                className="start-finger pointer-events-none select-none absolute left-1/2 top-full mt-2 leading-none"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  fill="none"
                  stroke={accent}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M22 14a8 8 0 0 1-8 8" />
                  <path d="M18 11v-1a2 2 0 0 0-4 0" />
                  <path d="M14 10V9a2 2 0 0 0-4 0v1" />
                  <path d="M10 9.5V4a2 2 0 0 0-4 0v10" />
                  <path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
                </svg>
              </span>
            </div>
          )}

          {isRideMode && (
            <button
              onClick={exitRide}
              className="group flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/20 bg-white/[0.03] px-3 transition-all duration-300 hover:bg-white/10 active:scale-95 sm:h-9 sm:gap-2 sm:px-4 shrink-0"
            >
              <span className="text-white/80 text-[10px] tracking-[0.14em] sm:tracking-[0.2em] font-bold group-hover:text-white">
                {copy.exitRide}
              </span>
              <div className="w-1.5 h-1.5 rounded-full shrink-0 bg-white/50 group-hover:bg-white transition-colors duration-300" />
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleMusic}
            aria-label={copy.musicToggleAria}
            className="group flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-white/[0.03] transition-all duration-300 hover:bg-white/10 active:scale-95 sm:h-9 sm:w-9"
            style={{
              borderColor: isMusicPlaying ? `${accent}80` : "rgba(255,255,255,0.22)",
              boxShadow: isMusicPlaying ? `0 0 12px ${accent}33` : "none",
            }}
          >
            {isMusicPlaying ? (
              <svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke={accent}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-white/65 group-hover:text-white transition-colors"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* BOTTOM UI: Wish Input (Centered) */}
      <div className="wish-dock relative w-full flex items-end justify-center">
        <div
          aria-hidden={!showWishBar}
          className={`transition-all duration-1000 transform ${
            showWishBar
              ? "opacity-100 translate-y-0 pointer-events-auto"
              : "opacity-0 translate-y-10 pointer-events-none"
          }`}
        >
          <form
            onSubmit={handleSendWish}
            onFocus={handleWishFormFocus}
            onBlur={handleWishFormBlur}
            className="flex items-center rounded-full px-5 sm:px-6 py-2.5 sm:py-3 border backdrop-blur-md group animate-breathe-glow"
          >
            <div
              className="absolute inset-0 rounded-full opacity-20 pointer-events-none"
              style={{
                background: `linear-gradient(90deg, ${accent}22, rgba(255,255,255,0.2), ${accent}22)`,
              }}
            />

            <input
              type="text"
              value={wishText}
              onChange={(e) => setWishText(e.target.value)}
              placeholder={copy.wishPlaceholder}
              maxLength={200}
              tabIndex={showWishBar ? 0 : -1}
              style={{ fontFamily: "'Space Mono', monospace" }}
              className="relative z-10 w-44 sm:w-56 bg-transparent border-none outline-none text-white text-xs placeholder:text-white/40 tracking-wider"
            />

            <button
              type="submit"
              disabled={!wishText.trim() || isFlyingWish}
              tabIndex={showWishBar ? 0 : -1}
              style={{
                fontFamily: "'Space Mono', monospace",
                color: !wishText.trim() || isFlyingWish ? undefined : accent,
              }}
              className={`relative z-10 ml-3 sm:ml-4 text-[10px] font-bold tracking-widest uppercase transition-all duration-300 whitespace-nowrap ${
                !wishText.trim() || isFlyingWish
                  ? "text-white/20 cursor-not-allowed"
                  : "hover:scale-110 cursor-pointer"
              }`}
            >
              {isFlyingWish ? "..." : copy.send}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default UI;
