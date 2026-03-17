import { ChatInputCommandInteraction } from "discord.js";
import { joinChannelManual } from "../handlers/voice";

export async function handleEntraComigo(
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
    await joinChannelManual(member.voice.channel);
    await interaction.editReply("cheguei, manda o texto que eu falo");
  } catch (error) {
    console.error("Erro no /entra-comigo:", error);
    await interaction.editReply("nao consegui entrar no canal mano");
  }
}
