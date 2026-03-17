import { PassThrough } from "node:stream";
import { ChatInputCommandInteraction } from "discord.js";
import { createAudioResource, StreamType } from "@discordjs/voice";
import { getManualPlayer } from "../handlers/voice";
import { synthesize } from "../services/tts";
import { pcm16kMonoTo48kStereo } from "../services/audio-pipeline";

export async function handleFalaComigo(
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const guildId = interaction.guildId;
  if (!guildId) {
    await interaction.reply({ content: "só funciona em servidor", ephemeral: true });
    return;
  }

  const player = getManualPlayer(guildId);
  if (!player) {
    await interaction.reply({
      content: "não tô em nenhuma call manual, usa /entra-comigo primeiro",
      ephemeral: true,
    });
    return;
  }

  const texto = interaction.options.getString("texto", true);

  await interaction.deferReply({ ephemeral: true });

  try {
    const pcm16k = await synthesize(texto);
    const pcm48k = pcm16kMonoTo48kStereo(pcm16k);

    const stream = new PassThrough();
    const resource = createAudioResource(stream, {
      inputType: StreamType.Raw,
      inlineVolume: false,
    });

    stream.end(pcm48k);
    player.play(resource);

    await interaction.editReply(`🔊 ${texto}`);
  } catch (error) {
    console.error("Erro no /fala-comigo:", error);
    await interaction.editReply("deu ruim na hora de falar mano");
  }
}
