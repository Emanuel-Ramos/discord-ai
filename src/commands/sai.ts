import { ChatInputCommandInteraction } from "discord.js";
import { leaveChannel } from "../handlers/voice";

export async function handleSai(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const guildId = interaction.guildId;
  if (!guildId) {
    await interaction.reply({ content: "só funciona em servidor", ephemeral: true });
    return;
  }

  const left = leaveChannel(guildId);
  await interaction.reply(left ? "flw rapaziada" : "nem to em canal nenhum mano");
}
