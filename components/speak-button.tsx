"use client";

import { useState } from "react";
import { Button } from "@/components/ui/primitives";

export interface SpeakButtonProps {
  text: string;
  mode?: "alert" | "briefing";
  label?: string;
  className?: string;
}

export function SpeakButton({ text, mode = "briefing", label = "🔊 Brief me", className }: SpeakButtonProps) {
  const [state, setState] = useState<"idle" | "loading" | "playing" | "error">("idle");

  async function speak() {
    if (!text?.trim()) return;
    setState("loading");
    try {
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, mode }),
      });
      if (res.status === 204) {
        setState("idle");
        alert("TTS disabled — set ELEVENLABS_API_KEY in .env.local to enable voice.");
        return;
      }
      if (!res.ok || !res.body) {
        setState("error");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => { setState("idle"); URL.revokeObjectURL(url); };
      audio.onerror = () => { setState("error"); URL.revokeObjectURL(url); };
      setState("playing");
      await audio.play();
    } catch {
      setState("error");
    }
  }

  const display = state === "loading" ? "Loading…" : state === "playing" ? "Playing…" : state === "error" ? "Retry" : label;

  return (
    <Button onClick={speak} className={className} variant="default" disabled={state === "loading" || state === "playing"}>
      {display}
    </Button>
  );
}
