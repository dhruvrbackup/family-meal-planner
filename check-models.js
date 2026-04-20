const { GoogleGenerativeAI } = require("@google/generative-ai");
require('dotenv').config({ path: '.env.local' });

async function list() {
  const genAI = new GoogleGenerativeAI(process.env.GOOGLE_GENERATIVE_AI_API_KEY);
  const result = await genAI.getGenerativeModel({ model: "gemini-1.5-flash" }).listModels();
  console.log("--- AVAILABLE MODELS ---");
  result.models.forEach(m => console.log(m.name));
}
list();