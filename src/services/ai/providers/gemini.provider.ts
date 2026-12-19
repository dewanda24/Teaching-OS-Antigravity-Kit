import {
  AIServiceError,
  type AIProvider,
  type AITokenUsage,
  type StructuredRequest,
  type StructuredResult,
  type TextRequest,
  type TextResult,
} from "../types/provider";

interface GeminiProviderConfig {
  apiKey: string;
  model: string;
  timeoutMs: number;
  baseUrl?: string;
}

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
  error?: {
    message?: string;
    code?: number;
  };
}

function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1]!.trim() : trimmed;
}

/**
 * Implementasi AIProvider untuk Google Gemini (REST API v1beta).
 * API key dikirim lewat header `x-goog-api-key` agar tidak pernah muncul di URL/log.
 */
export class GeminiAIProvider implements AIProvider {
  readonly name = "gemini";
  readonly model: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly baseUrl: string;

  constructor(config: GeminiProviderConfig) {
    this.apiKey = config.apiKey;
    this.model = config.model;
    this.timeoutMs = config.timeoutMs;
    this.baseUrl =
      config.baseUrl ?? "https://generativelanguage.googleapis.com/v1beta";
  }

  private async callGemini(
    req: TextRequest,
    jsonMode: boolean
  ): Promise<{ text: string; tokenUsage?: AITokenUsage }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const endpoint = `${this.baseUrl}/models/${encodeURIComponent(this.model)}:generateContent`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: req.systemPrompt }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: req.userPrompt }],
            },
          ],
          generationConfig: {
            temperature: req.temperature ?? 0.3,
            maxOutputTokens: req.maxTokens ?? 4096,
            ...(jsonMode ? { responseMimeType: "application/json" } : {}),
          },
        }),
      });

      if (!response.ok) {
        if (response.status === 429) {
          throw new AIServiceError(
            "RATE_LIMITED",
            "Kuota sementara layanan AI sedang penuh. Tunggu beberapa saat lalu coba kembali."
          );
        }
        throw new AIServiceError(
          "AI_UNAVAILABLE",
          "Layanan AI sedang tidak tersedia atau menolak permintaan. Periksa konfigurasi AI_API_KEY / AI_MODEL lalu coba lagi."
        );
      }

      const payload = (await response.json()) as GeminiResponsePayload;
      const text =
        payload.candidates?.[0]?.content?.parts
          ?.map((part) => part.text ?? "")
          .join("")
          .trim() ?? "";

      if (!text) {
        throw new AIServiceError(
          "AI_INVALID_OUTPUT",
          "Layanan AI mengembalikan respons kosong."
        );
      }

      const usage = payload.usageMetadata;
      const tokenUsage: AITokenUsage | undefined = usage
        ? {
            prompt_tokens: usage.promptTokenCount ?? 0,
            completion_tokens: usage.candidatesTokenCount ?? 0,
            total_tokens: usage.totalTokenCount ?? 0,
          }
        : undefined;

      return { text, tokenUsage };
    } catch (error) {
      if (error instanceof AIServiceError) {
        throw error;
      }
      if (error instanceof Error && error.name === "AbortError") {
        throw new AIServiceError(
          "AI_UNAVAILABLE",
          "Permintaan ke layanan AI melewati batas waktu (timeout). Silakan coba kembali."
        );
      }
      throw new AIServiceError(
        "AI_UNAVAILABLE",
        "Gagal menghubungi layanan AI. Periksa koneksi server dan coba lagi."
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async generateText(req: TextRequest): Promise<TextResult> {
    const result = await this.callGemini(req, false);
    return {
      text: result.text,
      model: this.model,
      provider: this.name,
      tokenUsage: result.tokenUsage,
    };
  }

  async generateStructured<T>(
    req: StructuredRequest<T>
  ): Promise<StructuredResult<T>> {
    const result = await this.callGemini(req, true);
    const cleaned = stripJsonCodeFence(result.text);

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(cleaned);
    } catch {
      throw new AIServiceError(
        "AI_INVALID_OUTPUT",
        "Output AI bukan JSON yang valid."
      );
    }

    const validated = req.schema.safeParse(parsedJson);
    if (!validated.success) {
      throw new AIServiceError(
        "AI_INVALID_OUTPUT",
        "Output AI tidak sesuai schema terstruktur yang diharapkan.",
        validated.error.issues
      );
    }

    return {
      data: validated.data,
      rawText: result.text,
      model: this.model,
      provider: this.name,
      tokenUsage: result.tokenUsage,
    };
  }

  async checkAvailability(): Promise<boolean> {
    return Boolean(this.apiKey && this.model);
  }
}
