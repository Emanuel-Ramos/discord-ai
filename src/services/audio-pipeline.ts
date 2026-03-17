/**
 * Conversão de áudio entre formatos Discord e ElevenLabs.
 *
 * Discord → ElevenLabs: PCM Int16 48kHz stereo → PCM Int16 16kHz mono → base64
 * ElevenLabs → Discord: base64 → PCM buffer → AudioResource via FFmpeg
 */

/**
 * Converte PCM Int16 48kHz stereo para PCM Int16 16kHz mono.
 * Faz downmix stereo→mono e downsample 48→16kHz (fator 3).
 */
export function pcm48kStereoTo16kMono(input: Buffer): Buffer {
  const samples = new Int16Array(
    input.buffer,
    input.byteOffset,
    input.byteLength / 2,
  );

  // Stereo → mono: average pairs. Then downsample 48→16kHz: take every 3rd sample.
  const monoLength = Math.floor(samples.length / 2);
  const outputLength = Math.floor(monoLength / 3);
  const output = Buffer.alloc(outputLength * 2);

  for (let i = 0; i < outputLength; i++) {
    const monoIdx = i * 3;
    const stereoIdx = monoIdx * 2;
    const left = samples[stereoIdx];
    const right = samples[stereoIdx + 1];
    const mono = Math.round((left + right) / 2);
    output.writeInt16LE(Math.max(-32768, Math.min(32767, mono)), i * 2);
  }

  return output;
}

/**
 * Converte PCM Int16 16kHz mono para base64 (formato esperado pelo ElevenLabs).
 */
export function pcmToBase64(pcm: Buffer): string {
  return pcm.toString("base64");
}

/**
 * Decodifica áudio base64 recebido do ElevenLabs para Buffer.
 */
export function base64ToPcm(base64: string): Buffer {
  return Buffer.from(base64, "base64");
}

/**
 * Converte PCM Int16 16kHz mono → PCM Int16 48kHz stereo (formato Discord).
 * Upsample 3x (16k*3=48k) com interpolação linear + duplica pra stereo.
 */
export function pcm16kMonoTo48kStereo(input: Buffer): Buffer {
  const samples = new Int16Array(
    input.buffer,
    input.byteOffset,
    input.byteLength / 2,
  );

  const outSamples = samples.length * 3;
  // 4 bytes por frame stereo (2 bytes left + 2 bytes right)
  const output = Buffer.alloc(outSamples * 4);

  for (let i = 0; i < samples.length; i++) {
    const curr = samples[i];
    const next = i + 1 < samples.length ? samples[i + 1] : curr;

    // Interpolação linear entre curr e next em 3 pontos
    for (let j = 0; j < 3; j++) {
      const t = j / 3;
      const val = Math.round(curr + (next - curr) * t);
      const clamped = Math.max(-32768, Math.min(32767, val));
      const outIdx = (i * 3 + j) * 4;
      output.writeInt16LE(clamped, outIdx);     // left
      output.writeInt16LE(clamped, outIdx + 2); // right
    }
  }

  return output;
}
