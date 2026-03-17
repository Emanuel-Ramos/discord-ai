import { ChatInputCommandInteraction } from "discord.js";
import { joinChannel } from "../handlers/voice";

export async function handleEntra(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const guild = interaction.guild;
  if (!guild) {
    await interaction.reply({ content: "só funciona em servidor", ephemeral: true });
    return;
  }

  await interaction.deferReply();

  const member = await guild.members.fetch(interaction.user.id);

  if (!member.voice.channel) {
    await interaction.editReply("ce precisa ta num canal de voz mano");
    return;
  }

  try {
    await joinChannel(member.voice.channel);
    await interaction.editReply("cheguei rapaziada");
  } catch (error) {
    console.error("Erro no /entra:", error);
    await interaction.editReply("nao consegui entrar no canal mano");
  }
}
