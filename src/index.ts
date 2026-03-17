// Configura o path do ffmpeg antes de tudo
import ffmpegPath from "ffmpeg-static";
if (ffmpegPath) process.env.FFMPEG_PATH = ffmpegPath;

import { Client, GatewayIntentBits } from "discord.js";
import { getVoiceConnection } from "@discordjs/voice";
import { config } from "./config";
import { logger } from "./logger";
import { handleInteraction } from "./handlers/interaction";
import { closeAllSessions } from "./services/convai";
import { stopReceiving } from "./services/voice-receiver";
import { cleanupAllManualSessions } from "./handlers/voice";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

client.once("ready", (c) => {
  logger.info(`Bot logado como ${c.user.tag}`);
});

client.on("interactionCreate", (interaction) => {
  handleInteraction(interaction).catch((error) => {
    logger.error({ error }, "Erro não capturado em interactionCreate");
  });
});

function gracefulShutdown(signal: string) {
  logger.info(`Recebido ${signal}, desligando...`);

  closeAllSessions();
  cleanupAllManualSessions();

  client.guilds.cache.forEach((guild) => {
    stopReceiving(guild.id);
    const connection = getVoiceConnection(guild.id);
    if (connection) {
      connection.destroy();
      logger.info(`Desconectado do voice channel em ${guild.name}`);
    }
  });

  client.destroy();
  logger.info("Bot desligado");
  process.exit(0);
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

client.login(config.DISCORD_TOKEN).catch((error) => {
  logger.fatal({ error }, "Falha ao fazer login no Discord");
  process.exit(1);
});
