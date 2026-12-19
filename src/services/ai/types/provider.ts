import type { z } from "zod";
import type { ApiErrorCode } from "@/lib/api-response";

export interface AITokenUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface TextRequest {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}

export interface TextResult {
  text: string;
  model: string;
  provider: string;
  tokenUsage?: AITokenUsage;
}

export interface StructuredRequest<T> extends TextRequest {
  schema: z.ZodType<T>;
}

export interface StructuredResult<T> {
  data: T;
  rawText: string;
  model: string;
  provider: string;
  tokenUsage?: AITokenUsage;
}

/**
 * Kontrak AIProvider (ARCHITECTURE.md §5.2 & AI-GUIDELINES.md §2).
 * Seluruh kode bisnis hanya bergantung pada interface ini, bukan provider spesifik.
 */
export interface AIProvider {
  readonly name: string;
  readonly model: string;
  generateText(req: TextRequest): Promise<TextResult>;
  generateStructured<T>(
    req: StructuredRequest<T>
  ): Promise<StructuredResult<T>>;
  checkAvailability(): Promise<boolean>;
}

export class AIServiceError extends Error {
  readonly code: ApiErrorCode;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "AIServiceError";
    this.code = code;
    this.details = details;
  }
}

/**
 * Konteks pembelajaran yang dikirim ke prompt — HANYA data pedagogis proyek.
 * DILARANG memuat email, NIP, nama sekolah, atau data pribadi profil (AI-GUIDELINES §6).
 */
export interface AIProjectContext {
  project: {
    education_level: string;
    phase: string;
    grade: string;
    subject: string;
    topic: string;
    allocation_minutes: number;
    learning_model: string | null;
    learner_characteristics: string | null;
    facilities: string | null;
  };
  outcomes: Array<{
    phase: string;
    element: string | null;
    description: string;
    source_reference: string | null;
  }>;
  objectives: Array<{
    id: string;
    code: string;
    description: string;
    approval_status: string;
  }>;
  curriculum_references: Array<{
    id: string;
    title: string;
    source_name: string;
    source_url: string | null;
    page_or_section: string | null;
  }>;
  existing_sections_summary: Array<{
    section_type: string;
    title: string;
    excerpt: string;
  }>;
  user_instruction?: string;
}
