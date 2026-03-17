import "dotenv/config";
import { REST, Routes } from "discord.js";
import { commands } from "../src/commands/register";

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID;
const guildId = process.env.GUILD_ID;

if (!token || !clientId || !guildId) {
  console.error("Faltando DISCORD_TOKEN, CLIENT_ID ou GUILD_ID no .env");
  process.exit(1);
}

const rest = new REST({ version: "10" }).setToken(token);

async function main() {
  console.log(`Registrando ${commands.length} comandos...`);

  await rest.put(Routes.applicationGuildCommands(clientId, guildId), {
    body: commands,
  });

  console.log("Comandos registrados com sucesso!");
}

main().catch((error) => {
  console.error("Erro ao registrar comandos:", error);
  process.exit(1);
});
