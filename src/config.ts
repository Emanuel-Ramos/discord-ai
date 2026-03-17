import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  DISCORD_TOKEN: z.string().min(1, "DISCORD_TOKEN é obrigatório"),
  CLIENT_ID: z.string().min(1, "CLIENT_ID é obrigatório"),
  GUILD_ID: z.string().min(1, "GUILD_ID é obrigatório"),
  BOT_CHANNEL_ID: z.string().min(1, "BOT_CHANNEL_ID é obrigatório"),

  ELEVENLABS_API_KEY: z.string().min(1, "ELEVENLABS_API_KEY é obrigatório"),
  ELEVENLABS_AGENT_ID: z.string().min(1, "ELEVENLABS_AGENT_ID é obrigatório"),
  ELEVENLABS_VOICE_ID: z.string().min(1, "ELEVENLABS_VOICE_ID é obrigatório"),
  ELEVENLABS_MODEL_ID: z.string().default("eleven_multilingual_v2"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Variáveis de ambiente inválidas:");
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

export const config = parsed.data;
