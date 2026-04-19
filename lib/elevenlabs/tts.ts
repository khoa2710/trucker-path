import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";

let client: ElevenLabsClient | null = null;

function getClient(): ElevenLabsClient | null {
  if (client) return client;
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key || key === "sk_replace_me") return null;
  client = new ElevenLabsClient({ apiKey: key });
  return client;
}

export const VOICES = {
  dispatch: process.env.ELEVENLABS_VOICE_ID_DISPATCH ?? "pNInz6obpgDQGcFmaJgB", // Adam
  fallback: process.env.ELEVENLABS_VOICE_ID_FALLBACK ?? "21m00Tcm4TlvDq8ikWAM", // Rachel
} as const;

export type VoiceMode = "alert" | "briefing";

export function modelFor(mode: VoiceMode): string {
  return mode === "alert" ? "eleven_flash_v2_5" : "eleven_multilingual_v2";
}

/** Returns a ReadableStream<Uint8Array> of MP3 audio, or null if the TTS key is not configured. */
export async function streamTts(text: string, mode: VoiceMode = "alert"): Promise<ReadableStream | null> {
  const c = getClient();
  if (!c) return null;
  const voiceId = VOICES.dispatch;
  const stream = await c.textToSpeech.stream(voiceId, {
    text,
    model_id: modelFor(mode),
    output_format: "mp3_44100_128",
    voice_settings: {
      stability: 0.5,
      similarity_boost: 0.75,
      style: 0,
      use_speaker_boost: true,
    },
  });
  return stream as unknown as ReadableStream;
}

export function isTtsConfigured(): boolean {
  return !!getClient();
}
