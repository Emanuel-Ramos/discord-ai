# Discord Persona Bot

Bot de Discord que simula a personalidade de uma pessoa real usando IA (Claude) para gerar respostas e ElevenLabs para voice cloning.

## Pre-requisitos

- Node.js 18+
- FFmpeg instalado no sistema
- Conta no Discord Developer Portal com bot criado
- API key da Anthropic (Claude)
- API key da ElevenLabs com voz clonada

## Setup local

```bash
# 1. Instalar dependencias
npm install

# 2. Copiar .env.example e preencher as variaveis
cp .env.example .env

# 3. Registrar slash commands no Discord
npm run register

# 4. Rodar o bot
npm run dev
```

## Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `DISCORD_TOKEN` | Token do bot no Discord |
| `CLIENT_ID` | Application ID do bot |
| `GUILD_ID` | ID do servidor Discord |
| `BOT_CHANNEL_ID` | ID do canal onde o bot responde automaticamente |
| `ANTHROPIC_API_KEY` | API key da Anthropic |
| `ELEVENLABS_API_KEY` | API key da ElevenLabs |
| `ELEVENLABS_VOICE_ID` | ID da voz clonada na ElevenLabs |
| `ELEVENLABS_MODEL_ID` | Modelo TTS (default: `eleven_multilingual_v2`) |
| `ELEVENLABS_TIMEOUT_MS` | Timeout para API da ElevenLabs em ms (default: `30000`) |
| `MAX_HISTORY_PER_CHANNEL` | Máximo de mensagens no histórico por canal (default: `20`) |
| `RATE_LIMIT_SECONDS` | Cooldown entre mensagens por user (default: `5`) |
| `CLAUDE_MAX_TOKENS` | Max tokens na resposta do Claude (default: `300`) |
| `LOG_LEVEL` | Nível de log: fatal, error, warn, info, debug, trace (default: `info`) |

## Personalizando a persona

Edite os arquivos em `src/persona/`:

- **`system-prompt.ts`** — Altere as constantes no topo do arquivo:
  - `NOME` — nome da pessoa
  - `ESTILO_ESCRITA` — como ela digita
  - `GIRIAS` — expressões frequentes
  - `PERSONALIDADE` — gostos e opiniões
  - `NUNCA_FARIA` — coisas que a pessoa nunca faz

- **`examples.ts`** — Cole exemplos reais de mensagens da pessoa (quanto mais, melhor)

## Comandos

| Comando | Descrição |
|---|---|
| `/fala msg` | Bot responde em texto |
| `/voz msg` | Bot responde em áudio no canal de voz + texto |
| `/entra` | Bot entra no canal de voz do user |
| `/sai` | Bot sai do canal de voz |
| `/reseta` | Limpa histórico de conversa do canal |

O bot também responde quando é **@mencionado** ou quando a mensagem é enviada no canal configurado em `BOT_CHANNEL_ID`.

## Deploy com PM2

```bash
# Build
npm run build

# Iniciar com PM2
pm2 start dist/index.js --name persona-bot

# Salvar para restart automático
pm2 save
pm2 startup
```

## Estrutura do projeto

```
src/
├── index.ts              # Entry point, client setup
├── config.ts             # Env vars com validação zod
├── logger.ts             # Logger pino
├── handlers/
│   ├── message.ts        # Handler de mensagens de texto
│   ├── interaction.ts    # Router de slash commands
│   └── voice.ts          # Lógica de canal de voz
├── services/
│   ├── claude.ts         # Wrapper Anthropic SDK
│   ├── elevenlabs.ts     # Wrapper ElevenLabs TTS
│   └── memory.ts         # Histórico por canal
├── persona/
│   ├── system-prompt.ts  # System prompt com personalidade
│   └── examples.ts       # Exemplos de mensagens
├── commands/
│   ├── register.ts       # Definição dos slash commands
│   ├── fala.ts           # /fala
│   ├── voz.ts            # /voz
│   ├── entra.ts          # /entra
│   ├── sai.ts            # /sai
│   └── reseta.ts         # /reseta
└── utils/
    ├── split-message.ts  # Divide mensagens > 2000 chars
    ├── rate-limiter.ts   # Cooldown por user
    └── audio.ts          # Buffer → AudioResource
```
