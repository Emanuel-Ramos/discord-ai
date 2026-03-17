import { SlashCommandBuilder } from "discord.js";

export const commands = [
  new SlashCommandBuilder()
    .setName("entra")
    .setDescription("Bot entra no seu canal de voz"),

  new SlashCommandBuilder()
    .setName("sai")
    .setDescription("Bot sai do canal de voz"),

  new SlashCommandBuilder()
    .setName("entra-comigo")
    .setDescription("Bot entra no canal de voz sem agente (modo manual)"),

  new SlashCommandBuilder()
    .setName("fala-comigo")
    .setDescription("Bot fala um texto no canal de voz")
    .addStringOption((opt) =>
      opt
        .setName("texto")
        .setDescription("Texto para o bot falar")
        .setRequired(true),
    ),
].map((cmd) => cmd.toJSON());
