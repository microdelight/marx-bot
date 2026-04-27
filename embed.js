import fs from "fs";
import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

const data = JSON.parse(fs.readFileSync("marx.json", "utf-8"));

async function run() {
  for (let i = 0; i < data.length; i++) {
    const chunk = data[i];

    try {
      const res = await openai.embeddings.create({
        model: "text-embedding-3-small",
        input: chunk.text
      });

      chunk.embedding = res.data[0].embedding;

      console.log(`Embedded ${i + 1}/${data.length}: ${chunk.source}`);
    } catch (err) {
      console.error("Error embedding chunk:", err);
    }
  }

  fs.writeFileSync("marx_embedded.json", JSON.stringify(data));
  console.log("✅ Embeddings saved to marx_embedded.json");
}

run();
