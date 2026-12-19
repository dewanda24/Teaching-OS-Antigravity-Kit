import { AIServiceError, type AIProvider } from "../types/provider";
import { GeminiAIProvider } from "./gemini.provider";

export function getDailyRequestLimit(): number {
  const raw = process.env.AI_DAILY_REQUEST_LIMIT;
  if (!raw) return 20;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 20;
}

export function getAIProviderFromEnv(): AIProvider {
  const providerName = (process.env.AI_PROVIDER ?? "gemini")
    .trim()
    .toLowerCase();
  const apiKey = process.env.AI_API_KEY?.trim() ?? "";
  const model = process.env.AI_MODEL?.trim() || "gemini-2.5-flash";
  const timeoutRaw = Number(process.env.AI_TIMEOUT_MS ?? 30000);
  const timeoutMs =
    Number.isFinite(timeoutRaw) && timeoutRaw >= 3000 ? timeoutRaw : 30000;

  if (!apiKey) {
    throw new AIServiceError(
      "AI_UNAVAILABLE",
      "Layanan AI belum dikonfigurasi. Pemilik proyek perlu mengisi AI_API_KEY di environment server."
    );
  }

  switch (providerName) {
    case "gemini":
      return new GeminiAIProvider({ apiKey, model, timeoutMs });
    default:
      throw new AIServiceError(
        "AI_UNAVAILABLE",
        `Provider AI "${providerName}" belum memiliki implementasi. Gunakan AI_PROVIDER=gemini atau tambahkan adapter di src/services/ai/providers/.`
      );
  }
}
