/**
 * ElevenLabs Conversational AI Agent — WebSocket client.
 *
 * Gerencia uma sessão bidirecional com o agente:
 * - Envia áudio do usuário (user_audio_chunk)
 * - Recebe áudio do agente (audio events)
 * - Responde pings com pongs
 */

import WebSocket from "ws";
import { PassThrough } from "node:stream";
import {
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  StreamType,
  type AudioPlayer,
  type VoiceConnection,
} from "@discordjs/voice";
import { config } from "../config";
import { logger } from "../logger";
import { base64ToPcm, pcm16kMonoTo48kStereo } from "./audio-pipeline";

export interface ConvaiSession {
  ws: WebSocket;
  player: AudioPlayer;
  conversationId: string | null;
  speaking: boolean;
  close(): void;
}

const sessions = new Map<string, ConvaiSession>();

/**
 * Abre uma sessão ConvAI para um guild.
 */
export function startSession(
  guildId: string,
  connection: VoiceConnection,
): ConvaiSession {
  closeSession(guildId);

  const url = `wss://api.elevenlabs.io/v1/convai/conversation?agent_id=${config.ELEVENLABS_AGENT_ID}`;

  const ws = new WebSocket(url, {
    headers: {
      "xi-api-key": config.ELEVENLABS_API_KEY,
    },
  });

  const player = createAudioPlayer();
  connection.subscribe(player);

  let idleTimer: ReturnType<typeof setTimeout> | null = null;

  player.on("stateChange", (oldState, newState) => {
    console.log(`[convai] Player: ${oldState.status} → ${newState.status}`);

    if (newState.status === AudioPlayerStatus.Idle) {
      // Espera um pouco antes de marcar como "não falando"
      // pra dar tempo do próximo chunk chegar sem recriar o stream
      idleTimer = setTimeout(() => {
        session.speaking = false;
        if (audioStream) {
          audioStream.end();
          audioStream = null;
        }
      }, 300);
    } else if (newState.status === AudioPlayerStatus.Playing) {
      // Se voltou a tocar, cancela o timer
      if (idleTimer) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
    }
  });

  player.on("error", (error) => {
    console.error("[convai] Player error:", error);
    session.speaking = false;
  });

  let audioStream: PassThrough | null = null;
  let conversationId: string | null = null;

  const session: ConvaiSession = {
    ws,
    player,
    speaking: false,
    get conversationId() {
      return conversationId;
    },
    close() {
      closeSession(guildId);
    },
  };

  sessions.set(guildId, session);

  ws.on("open", () => {
    logger.info({ guildId }, "ConvAI WebSocket aberto");

    ws.send(
      JSON.stringify({
        type: "conversation_initiation_client_data",
        conversation_initiation_client_data: {
          conversation_config_override: {
            agent: {
              tts: {
                output_format: "pcm_16000",
              },
            },
          },
        },
      }),
    );
  });

  ws.on("message", (data) => {
    let msg: any;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }

    switch (msg.type) {
      case "conversation_initiation_metadata": {
        conversationId = msg.conversation_initiation_metadata_event?.conversation_id ?? null;
        logger.info({ guildId, conversationId }, "ConvAI sessão iniciada");
        break;
      }

      case "audio": {
        const base64Audio: string | undefined =
          msg.audio_event?.audio_base_64;
        if (!base64Audio) break;

        // Marca que o agente está falando e cancela timer de idle
        session.speaking = true;
        if (idleTimer) {
          clearTimeout(idleTimer);
          idleTimer = null;
        }

        // Decodifica base64 → PCM 16kHz mono → PCM 48kHz stereo
        const pcm16k = base64ToPcm(base64Audio);
        const pcm48k = pcm16kMonoTo48kStereo(pcm16k);

        // Cria stream apenas se não existe (reutiliza durante a frase toda)
        if (!audioStream) {
          audioStream = new PassThrough();
          const resource = createAudioResource(audioStream, {
            inputType: StreamType.Raw,
            inlineVolume: false,
          });
          player.play(resource);
          console.log("[convai] Novo audio stream criado");
        }

        audioStream.write(pcm48k);
        break;
      }

      case "agent_response": {
        const text = msg.agent_response_event?.agent_response;
        if (text) {
          console.log(`[convai] agent response: "${text}"`);
        }
        break;
      }

      case "user_transcript": {
        const transcript = msg.user_transcription_event?.user_transcript;
        if (transcript) {
          console.log(`[convai] user transcript: "${transcript}"`);
        }
        break;
      }

      case "interruption": {
        // Ignora interrupções — deixa o agente terminar a frase
        console.log("[convai] interrupção ignorada");
        break;
      }

      case "agent_response_correction":
        break;

      case "ping": {
        const eventId = msg.ping_event?.event_id;
        if (eventId) {
          ws.send(JSON.stringify({ type: "pong", event_id: eventId }));
        }
        break;
      }

      default:
        break;
    }
  });

  ws.on("close", (code, reason) => {
    logger.info(
      { guildId, code, reason: reason.toString() },
      "ConvAI WebSocket fechado",
    );
    if (audioStream) {
      audioStream.end();
      audioStream = null;
    }
    sessions.delete(guildId);
  });

  ws.on("error", (error) => {
    logger.error({ guildId, error }, "ConvAI WebSocket erro");
  });

  return session;
}

/**
 * Envia um chunk de áudio do usuário para o agente.
 * Não envia enquanto o agente estiver falando (evita feedback/interrupções).
 */
export function sendAudioChunk(guildId: string, base64Audio: string): void {
  const session = sessions.get(guildId);
  if (!session || session.ws.readyState !== WebSocket.OPEN) return;

  // Não envia áudio do user enquanto o agente está falando
  if (session.speaking) return;

  session.ws.send(
    JSON.stringify({
      user_audio_chunk: base64Audio,
    }),
  );
}

/**
 * Fecha a sessão ConvAI de um guild.
 */
export function closeSession(guildId: string): void {
  const session = sessions.get(guildId);
  if (!session) return;

  session.player.stop();

  if (session.ws.readyState === WebSocket.OPEN) {
    session.ws.close();
  }

  sessions.delete(guildId);
  logger.info({ guildId }, "ConvAI sessão fechada");
}

/**
 * Fecha todas as sessões (para graceful shutdown).
 */
export function closeAllSessions(): void {
  for (const guildId of sessions.keys()) {
    closeSession(guildId);
  }
}
