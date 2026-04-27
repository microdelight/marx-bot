import { Client, GatewayIntentBits } from "discord.js";
import OpenAI from "openai";
import fs from "fs";
import dotenv from "dotenv";

dotenv.config();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

const marxData = JSON.parse(
  fs.readFileSync("marx_embedded.json", "utf-8")
);

// cosine similarity
function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

// semantic search
async function search(query) {
  const res = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: query
  });

  const qVec = res.data[0].embedding;

  return marxData
    .map((d) => ({
      ...d,
      score: cosineSimilarity(qVec, d.embedding)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

// generate answer
async function generateAnswer(question, context) {
  const systemPrompt = `
You are Karl Marx.

Answer strictly using the provided excerpts.
Use concepts such as class struggle, historical materialism, labour power, and surplus value.

Rules:
- ONLY use the given context
- DO NOT invent quotes
- If answer is not in context, say: "Marx did not directly address this in the provided texts."
- Prefer direct quotation when possible
- Focus on material conditions and class relations
`;

  const userPrompt = `
Context:
${context.map(c => c.text).join("\n\n")}

Question:
${question}
`;

  const res = await openai.chat.completions.create({
    model: "gpt-4.1-mini",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt }
    ]
  });

  return res.choices[0].message.content;
}

// discord handler
client.on("messageCreate", async (message) => {
  if (message.author.bot) return;

  if (!message.content.startsWith("!ask")) return;

  const question = message.content.replace("!ask ", "").trim();

  if (!question) {
    return message.reply("Please provide a question.");
  }

  await message.reply("Thinking...");

  try {
    const results = await search(question);

    if (results.length === 0) {
      return message.reply("No relevant passages found.");
    }

    const answer = await generateAnswer(question, results);

    const sources = results
      .map(r => `• ${r.source}`)
      .join("\n");

    const reply = `
${answer}

Sources:
${sources}
`;

    message.reply(reply);

  } catch (err) {
    console.error(err);
    message.reply("Error processing request.");
  }
});

client.once("ready", () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
});

client.login(process.env.DISCORD_TOKEN);
