/**
 * Recepção de áudio do Discord.
 *
 * Subscreve nos usuários do canal de voz, decodifica Opus → PCM manualmente,
 * converte para 16kHz mono base64, e envia para o ConvAI via WebSocket.
 */

import type { VoiceConnection } from "@discordjs/voice";
import { EndBehaviorType } from "@discordjs/voice";
import OpusScript from "opusscript";
import { logger } from "../logger";
import { pcm48kStereoTo16kMono, pcmToBase64 } from "./audio-pipeline";
import { sendAudioChunk } from "./convai";

interface ReceiverHandle {
  destroy(): void;
}

const receivers = new Map<string, ReceiverHandle>();

/**
 * Começa a ouvir todos os usuários no canal de voz.
 * O áudio decodificado é convertido e enviado para o ConvAI.
 */
export function startReceiving(
  guildId: string,
  connection: VoiceConnection,
): void {
  stopReceiving(guildId);

  const receiver = connection.receiver;
  const subscribedUsers = new Set<string>();

  // Cria um decoder opus por guild (48kHz, stereo)
  const decoder = new OpusScript(48000, 2);

  const onSpeaking = (userId: string) => {
    if (subscribedUsers.has(userId)) return;
    subscribedUsers.add(userId);

    const opusStream = receiver.subscribe(userId, {
      end: {
        behavior: EndBehaviorType.AfterSilence,
        duration: 1000,
      },
    });

    logger.debug({ guildId, userId }, "Subscrito no áudio do user");

    // Processa cada pacote individualmente em vez de pipe
    // Assim um pacote corrompido não mata o stream inteiro
    let packetCount = 0;
    let errorCount = 0;

    opusStream.on("data", (packet: Buffer) => {
      try {
        const pcm48k = Buffer.from(decoder.decode(packet));
        const pcm16k = pcm48kStereoTo16kMono(pcm48k);
        const base64 = pcmToBase64(pcm16k);
        sendAudioChunk(guildId, base64);
        packetCount++;
        if (packetCount % 50 === 1) {
          console.log(`[receiver] ${packetCount} pacotes enviados de ${userId}`);
        }
      } catch {
        errorCount++;
        if (errorCount <= 3) {
          console.log(`[receiver] pacote corrompido #${errorCount} de ${userId}`);
        }
      }
    });

    opusStream.on("end", () => {
      subscribedUsers.delete(userId);
    });

    opusStream.on("error", () => {
      subscribedUsers.delete(userId);
    });
  };

  receiver.speaking.on("start", onSpeaking);

  const handle: ReceiverHandle = {
    destroy() {
      receiver.speaking.removeListener("start", onSpeaking);
      subscribedUsers.clear();
      decoder.delete();
    },
  };

  receivers.set(guildId, handle);
  logger.info({ guildId }, "VoiceReceiver iniciado");
}

/**
 * Para de ouvir os usuários no canal de voz.
 */
export function stopReceiving(guildId: string): void {
  const handle = receivers.get(guildId);
  if (!handle) return;

  handle.destroy();
  receivers.delete(guildId);
  logger.info({ guildId }, "VoiceReceiver parado");
}
