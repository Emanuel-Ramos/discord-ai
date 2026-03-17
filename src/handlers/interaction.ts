import { ChatInputCommandInteraction, Interaction } from "discord.js";
import { handleEntra } from "../commands/entra";
import { handleSai } from "../commands/sai";
import { handleEntraComigo } from "../commands/entra-comigo";
import { handleFalaComigo } from "../commands/fala-comigo";
import { logger } from "../logger";

type CommandHandler = (interaction: ChatInputCommandInteraction) => Promise<void>;

const commandHandlers: Record<string, CommandHandler> = {
  entra: handleEntra,
  sai: handleSai,
  "entra-comigo": handleEntraComigo,
  "fala-comigo": handleFalaComigo,
};

export async function handleInteraction(
  interaction: Interaction,
): Promise<void> {
  if (!interaction.isChatInputCommand()) return;

  const handler = commandHandlers[interaction.commandName];
  if (!handler) return;

  try {
    await handler(interaction);
  } catch (error) {
    logger.error(
      { err: error, command: interaction.commandName },
      "Erro ao executar comando",
    );

    const reply = interaction.deferred || interaction.replied
      ? interaction.editReply.bind(interaction)
      : interaction.reply.bind(interaction);

    await reply({ content: "deu ruim aqui mano, tenta dnv" }).catch(() => {});
  }
}
