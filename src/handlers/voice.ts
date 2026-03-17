import {
  joinVoiceChannel,
  getVoiceConnection,
  VoiceConnectionStatus,
  entersState,
  createAudioPlayer,
  type AudioPlayer,
} from "@discordjs/voice";
import type { VoiceBasedChannel } from "discord.js";
import { startSession, closeSession } from "../services/convai";
import { startReceiving, stopReceiving } from "../services/voice-receiver";
import { logger } from "../logger";

// Sessões manuais (sem ConvAI) — mapa guildId → AudioPlayer
const manualSessions = new Map<string, AudioPlayer>();

export async function joinChannel(channel: VoiceBasedChannel) {
  const connection = joinVoiceChannel({
    channelId: channel.id,
    guildId: channel.guild.id,
    adapterCreator: channel.guild.voiceAdapterCreator,
    selfDeaf: false,
  });

  // Reconexão automática quando desconectar
  connection.on("stateChange", async (oldState, newState) => {
    logger.debug(`Voice: ${oldState.status} → ${newState.status}`);

    if (newState.status === VoiceConnectionStatus.Disconnected) {
      try {
        // Tenta reconectar
        await entersState(connection, VoiceConnectionStatus.Connecting, 5_000);
      } catch {
        // Se não conseguir reconectar, destrói
        stopReceiving(channel.guild.id);
        closeSession(channel.guild.id);
        connection.destroy();
      }
    }
  });

  try {
    await entersState(connection, VoiceConnectionStatus.Ready, 30_000);
  } catch {
    connection.destroy();
    throw new Error("Não foi possível conectar ao canal de voz");
  }

  // Inicia sessão ConvAI e receptor de áudio
  startSession(channel.guild.id, connection);
  startReceiving(channel.guild.id, connection);

  return connection;
}

export function leaveChannel(guildId: string): boolean {
  const connection = getVoiceConnection(guildId);
  if (connection) {
    stopReceiving(guildId);
    closeSession(guildId);
    leaveManualChannel(guildId);
    connection.destroy();
    return true;
  }
  return false;
}

/**
 * Entra no canal de voz sem iniciar sessão ConvAI nem receptor de áudio.
 * Cria apenas um AudioPlayer para reprodução manual via TTS.
 */
export async function joinChannelManual(channel: VoiceBasedChannel) {
  const connection = joinVoiceChannel({
    channelId: channel.id,
    guildId: channel.guild.id,
    adapterCreator: channel.guild.voiceAdapterCreator,
    selfDeaf: false,
  });

  connection.on("stateChange", async (oldState, newState) => {
    logger.debug(`Voice manual: ${oldState.status} → ${newState.status}`);

    if (newState.status === VoiceConnectionStatus.Disconnected) {
      try {
        await entersState(connection, VoiceConnectionStatus.Connecting, 5_000);
      } catch {
        leaveManualChannel(channel.guild.id);
        connection.destroy();
      }
    }
  });

  try {
    await entersState(connection, VoiceConnectionStatus.Ready, 30_000);
  } catch {
    connection.destroy();
    throw new Error("Não foi possível conectar ao canal de voz");
  }

  const player = createAudioPlayer();
  connection.subscribe(player);
  manualSessions.set(channel.guild.id, player);

  return connection;
}

/**
 * Retorna o AudioPlayer da sessão manual de um guild.
 */
export function getManualPlayer(guildId: string): AudioPlayer | undefined {
  return manualSessions.get(guildId);
}

/**
 * Remove a sessão manual de um guild.
 */
export function leaveManualChannel(guildId: string): void {
  const player = manualSessions.get(guildId);
  if (player) {
    player.stop();
    manualSessions.delete(guildId);
  }
}

/**
 * Limpa todas as sessões manuais (para graceful shutdown).
 */
export function cleanupAllManualSessions(): void {
  for (const [guildId, player] of manualSessions) {
    player.stop();
    manualSessions.delete(guildId);
  }
}

