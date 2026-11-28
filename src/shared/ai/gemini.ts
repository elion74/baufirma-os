import { GoogleGenAI } from "@google/genai";
import { getServerEnv } from "@/shared/config/env";

let client: GoogleGenAI | undefined;

export class MissingGeminiKeyError extends Error {
  constructor() {
    super("GEMINI_API_KEY ist nicht konfiguriert.");
    this.name = "MissingGeminiKeyError";
  }
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = getServerEnv().GEMINI_API_KEY;
  if (!apiKey) {
    throw new MissingGeminiKeyError();
  }

  client ??= new GoogleGenAI({ apiKey });
  return client;
}

export async function generateStructuredJson(options: {
  prompt: string;
  schema: Record<string, unknown>;
}): Promise<unknown> {
  const env = getServerEnv();
  const response = await getGeminiClient().models.generateContent({
    model: env.GEMINI_MODEL,
    contents: options.prompt,
    config: {
      temperature: 0.1,
      responseMimeType: "application/json",
      responseJsonSchema: options.schema,
    },
  });

  if (!response.text) {
    throw new Error("Gemini hat keine Textantwort geliefert.");
  }

  return JSON.parse(response.text) as unknown;
}
