/**
 * ElevenLabs Text-to-Speech — REST API client.
 *
 * Chama a API TTS para sintetizar texto em áudio PCM 16kHz mono,
 * compatível com o pipeline de áudio existente.
 */

import { config } from "../config";
import { logger } from "../logger";

/**
 * Sintetiza texto em áudio PCM 16kHz mono via ElevenLabs TTS API.
 */
export async function synthesize(text: string): Promise<Buffer> {
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${config.ELEVENLABS_VOICE_ID}?output_format=pcm_16000`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "xi-api-key": config.ELEVENLABS_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text,
      model_id: config.ELEVENLABS_MODEL_ID,
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    logger.error(
      { status: response.status, body },
      "ElevenLabs TTS API erro",
    );
    throw new Error(`ElevenLabs TTS falhou: ${response.status}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
