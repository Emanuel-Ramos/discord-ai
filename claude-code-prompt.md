# Prompt para Claude Code (Plan Mode)

Cole esse prompt no Claude Code com `--plan` para gerar o plano de implementação e depois execute.

---

## Prompt

```
Preciso que você desenvolva um bot de Discord em TypeScript que simula a personalidade de uma pessoa real (um amigo) tanto em texto quanto em voz, usando IA para gerar respostas e voice cloning para falar em canais de voz.

## Contexto do Projeto

- Nome do projeto: `discord-persona-bot`
- Runtime: Node.js com TypeScript (tsx para dev, tsup para build)
- O bot deve rodar 24/7 em uma VM GCP com PM2

## Stack Obrigatória

- `discord.js` v14+ (com @discordjs/voice, @discordjs/opus, sodium-native)
- `@anthropic-ai/sdk` para gerar respostas com Claude Sonnet
- API da ElevenLabs (fetch direto, sem SDK) para Text-to-Speech com voz clonada
- `dotenv` para variáveis de ambiente
- `pino` para logging estruturado
- `ffmpeg` como dependência de sistema para áudio

## Estrutura de Pastas

```
discord-persona-bot/
├── src/
│   ├── index.ts                 # Entry point, client setup, event routing
│   ├── config.ts                # Env vars tipadas + validação com zod
│   ├── handlers/
│   │   ├── message.ts           # Handler de messageCreate (texto)
│   │   ├── interaction.ts       # Handler de slash commands
│   │   └── voice.ts             # Lógica de voice channel (join, play, leave)
│   ├── services/
│   │   ├── claude.ts            # Wrapper Anthropic SDK (system prompt + histórico)
│   │   ├── elevenlabs.ts        # Wrapper ElevenLabs API (TTS com voz clonada)
│   │   └── memory.ts            # Gerenciamento de histórico por canal (Map em memória)
│   ├── persona/
│   │   ├── system-prompt.ts     # System prompt com personalidade (exporta string)
│   │   └── examples.ts          # Exemplos reais de mensagens (array de strings)
│   ├── commands/
│   │   ├── register.ts          # Script standalone para registrar slash commands
│   │   ├── fala.ts              # /fala <msg> — responde em texto
│   │   ├── voz.ts               # /voz <msg> — responde em áudio no voice channel
│   │   ├── entra.ts             # /entra — bot entra no voice channel do user
│   │   ├── sai.ts               # /sai — bot sai do voice channel
│   │   └── reseta.ts            # /reseta — limpa histórico do canal
│   └── utils/
│       ├── split-message.ts     # Divide respostas > 2000 chars em chunks
│       ├── rate-limiter.ts      # Cooldown por user (5s entre requests)
│       └── audio.ts             # Helpers: buffer → AudioResource, temp files
├── scripts/
│   └── register-commands.ts     # Entry para `tsx scripts/register-commands.ts`
├── .env.example                 # Template com todas as vars necessárias
├── tsconfig.json
├── package.json
└── README.md                    # Instruções de setup, deploy e personalização
```

## Requisitos Funcionais

### Texto (messageCreate)
1. O bot responde quando é @mencionado OU quando a mensagem é enviada em um canal específico (BOT_CHANNEL_ID)
2. Remove a menção do texto antes de enviar pro Claude
3. Usa `channel.sendTyping()` enquanto espera a resposta
4. Mantém histórico das últimas 20 mensagens por canal (role user/assistant)
5. O histórico inclui o displayName do autor: `"João: opa blz?"` para que o Claude saiba quem está falando
6. Respostas > 2000 chars são divididas em múltiplas mensagens
7. Rate limit: ignora mensagens do mesmo user se a última foi há menos de 5 segundos

### Voz (slash command /voz)
1. Verifica se o user está em um voice channel
2. Gera resposta com Claude (mesmo pipeline do texto)
3. Envia o texto da resposta pra ElevenLabs API (model: eleven_multilingual_v2, ou v3 se disponível)
4. Converte o buffer de áudio retornado em AudioResource
5. Conecta no voice channel, toca o áudio, e desconecta quando termina
6. Também envia a resposta em texto como reply do slash command
7. Usar `interaction.deferReply()` porque o pipeline completo pode levar alguns segundos

### Slash Commands
- `/fala msg:string` — Responde em texto no canal (mesmo que @mencionar)
- `/voz msg:string` — Responde em áudio no voice channel + texto como reply  
- `/entra` — Bot entra no voice channel do user (fica idle, pronto pra /voz)
- `/sai` — Bot sai do voice channel
- `/reseta` — Limpa o histórico de conversa do canal atual

### System Prompt (persona)
O system prompt deve ser um template editável em `src/persona/system-prompt.ts` com placeholders claros e comentários explicando o que personalizar. Incluir:
- Nome da pessoa
- Como ela digita (caixa, pontuação, abreviações)
- Gírias e expressões frequentes
- Tamanho típico das respostas (curtas, 1-2 frases)
- Opiniões e preferências
- O que ela NUNCA faria (ser formal, escrever muito, etc.)
- Seção para colar exemplos reais de mensagens

Usar max_tokens baixo (200-300) para forçar respostas curtas e naturais.

### Serviço ElevenLabs
- Endpoint: `POST https://api.elevenlabs.io/v1/text-to-speech/{voice_id}`
- Headers: `xi-api-key`, `Content-Type: application/json`
- Body: `{ text, model_id: "eleven_multilingual_v2", voice_settings: { stability: 0.4, similarity_boost: 0.75, style: 0.3 } }`
- Response: audio buffer (mp3)
- Implementar retry com backoff exponencial (max 3 tentativas)
- Se falhar, logar o erro e responder só em texto como fallback

### Serviço Claude
- Model: `claude-sonnet-4-20250514`
- max_tokens: 300
- System prompt vem de `src/persona/system-prompt.ts`
- Histórico de mensagens vem de `src/services/memory.ts`
- Messages format: cada mensagem do user deve ser `"{displayName}: {conteúdo}"` para o Claude diferenciar quem está falando

## Requisitos Não-Funcionais

- Todo erro deve ser capturado e logado com pino (nunca crashar o bot)
- Graceful shutdown: ao receber SIGINT/SIGTERM, desconectar de voice channels e destruir o client
- Config validada com zod no boot — se faltar env var, falhar rápido com mensagem clara
- Todos os timeouts da ElevenLabs API configuráveis via env (default: 30s)
- README.md completo com: pré-requisitos, setup local, como personalizar a persona, como registrar commands, e como fazer deploy com PM2

## Variáveis de Ambiente (.env.example)

```env
# Discord
DISCORD_TOKEN=
CLIENT_ID=
GUILD_ID=
BOT_CHANNEL_ID=

# Anthropic
ANTHROPIC_API_KEY=

# ElevenLabs  
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=
ELEVENLABS_MODEL_ID=eleven_multilingual_v2
ELEVENLABS_TIMEOUT_MS=30000

# Bot Config
MAX_HISTORY_PER_CHANNEL=20
RATE_LIMIT_SECONDS=5
CLAUDE_MAX_TOKENS=300
LOG_LEVEL=info
```

## Importante

- NÃO usar bibliotecas desnecessárias — manter as dependências mínimas
- NÃO usar classes — preferir funções e módulos
- Código limpo, tipado, sem `any`
- Cada arquivo deve ter uma responsabilidade única
- Comentários apenas onde o "porquê" não é óbvio
- Tratar o áudio como buffer em memória (sem salvar arquivos temporários se possível)
- O registro de slash commands deve ser um script separado (`tsx scripts/register-commands.ts`), não rodar no boot do bot
```

---

## Como usar

```bash
# 1. Criar o projeto
mkdir discord-persona-bot && cd discord-persona-bot

# 2. Rodar o Claude Code em plan mode primeiro
claude --plan "$(cat claude-code-prompt.md)"

# 3. Revisar o plano e executar
claude "execute o plano acima"
```
