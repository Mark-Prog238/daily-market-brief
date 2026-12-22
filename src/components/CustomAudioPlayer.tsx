"use client";

import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2 } from "lucide-react";

function fmtTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

export function CustomAudioPlayer({ src }: { src: string }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [cur, setCur] = useState(0);
  const [dur, setDur] = useState(0);
  const [rate, setRate] = useState(1);

  useEffect(() => {
    setPlaying(false);
    setCur(0);
    setDur(0);
  }, [src]);

  function togglePlay() {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      el.play().catch(() => {});
      setPlaying(true);
    }
  }

  function cycleRate() {
    const next = rate === 1 ? 1.25 : rate === 1.25 ? 1.5 : 1;
    setRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  }

  function handleSeek(e: React.ChangeEvent<HTMLInputElement>) {
    const val = Number(e.target.value);
    if (audioRef.current) audioRef.current.currentTime = val;
    setCur(val);
  }

  return (
    <div className="flex items-center gap-2.5 h-8 px-2.5 rounded-md border border-border bg-card">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onTimeUpdate={(e) => setCur(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDur(e.currentTarget.duration)}
        onEnded={() => setPlaying(false)}
      />
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? "Pause briefing" : "Play audio briefing"}
        className="h-5 w-5 rounded-sm bg-foreground text-background flex items-center justify-center hover:opacity-90 transition-opacity shrink-0"
      >
        {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 ml-0.5" />}
      </button>
      <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground shrink-0">
        <Volume2 className="h-3 w-3" />
        <span>BRIEF</span>
      </div>
      <input
        type="range"
        min={0}
        max={dur || 100}
        step={0.5}
        value={cur}
        onChange={handleSeek}
        aria-label="Audio progress"
        className="w-20 sm:w-28 h-1 accent-foreground bg-secondary rounded-full cursor-pointer"
      />
      <span className="text-[10px] font-mono tabular-nums text-muted-foreground shrink-0">
        {fmtTime(cur)} / {fmtTime(dur)}
      </span>
      <button
        type="button"
        onClick={cycleRate}
        className="text-[10px] font-mono tabular-nums px-1 py-0.5 rounded bg-secondary text-foreground hover:bg-accent transition-colors shrink-0"
        title="Playback speed"
      >
        {rate}x
      </button>
    </div>
  );
}
