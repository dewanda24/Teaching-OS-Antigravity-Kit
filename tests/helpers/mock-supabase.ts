import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * In-memory mock Supabase client (contoh/test — BUKAN database produksi).
 * Meniru operasi select/insert/update/delete + filter eq/is/lt/order/limit untuk pengujian service & API.
 */

type Row = Record<string, unknown>;

export interface MockDbTables {
  profiles?: Row[];
  projects: Row[];
  modules?: Row[];
  module_sections?: Row[];
  module_versions?: Row[];
  curriculum_versions?: Row[];
  learning_outcomes?: Row[];
  curriculum_references?: Row[];
  learning_objectives?: Row[];
  learning_pathways?: Row[];
  learning_pathway_items?: Row[];
  activities?: Row[];
  activity_objectives?: Row[];
  assessments?: Row[];
  assessment_items?: Row[];
  assessment_objectives?: Row[];
  rubrics?: Row[];
  audits?: Row[];
  document_exports?: Row[];
  ai_generations?: Row[];
  ai_usage_daily?: Row[];
}

export function createMockSupabaseClient(
  initial: MockDbTables,
  options?: { currentUserId?: string }
): {
  supabase: SupabaseClient;
  tables: MockDbTables;
} {
  const tables: MockDbTables = {
    profiles: initial.profiles ? [...initial.profiles] : undefined,
    projects: [...initial.projects],
    modules: initial.modules ? [...initial.modules] : undefined,
    module_sections: initial.module_sections
      ? [...initial.module_sections]
      : undefined,
    module_versions: initial.module_versions
      ? [...initial.module_versions]
      : undefined,
    curriculum_versions: initial.curriculum_versions
      ? [...initial.curriculum_versions]
      : undefined,
    learning_outcomes: initial.learning_outcomes
      ? [...initial.learning_outcomes]
      : undefined,
    curriculum_references: initial.curriculum_references
      ? [...initial.curriculum_references]
      : undefined,
    learning_objectives: initial.learning_objectives
      ? [...initial.learning_objectives]
      : undefined,
    learning_pathways: initial.learning_pathways
      ? [...initial.learning_pathways]
      : undefined,
    learning_pathway_items: initial.learning_pathway_items
      ? [...initial.learning_pathway_items]
      : undefined,
    activities: initial.activities ? [...initial.activities] : undefined,
    activity_objectives: initial.activity_objectives
      ? [...initial.activity_objectives]
      : undefined,
    assessments: initial.assessments ? [...initial.assessments] : undefined,
    assessment_items: initial.assessment_items
      ? [...initial.assessment_items]
      : undefined,
    assessment_objectives: initial.assessment_objectives
      ? [...initial.assessment_objectives]
      : undefined,
    rubrics: initial.rubrics ? [...initial.rubrics] : undefined,
    audits: initial.audits ? [...initial.audits] : undefined,
    document_exports: initial.document_exports
      ? [...initial.document_exports]
      : undefined,
    ai_generations: initial.ai_generations
      ? [...initial.ai_generations]
      : undefined,
    ai_usage_daily: initial.ai_usage_daily
      ? [...initial.ai_usage_daily]
      : undefined,
  };

  function createBuilder(tableName: keyof MockDbTables) {
    const filters: Array<(row: Row) => boolean> = [];
    let orderCol: string | null = null;
    let orderAsc = true;
    let limitCount: number | null = null;
    let mode: "select" | "insert" | "update" | "delete" = "select";
    let payload: Row | null = null;
    let headCountOnly = false;

    function execute(): {
      data: Row[] | null;
      count: number | null;
      error: { code: string; message: string } | null;
    } {
      const table = tables[tableName];
      if (!table) {
        return {
          data: null,
          count: null,
          error: {
            code: "42P01",
            message: `relation "public.${tableName}" does not exist`,
          },
        };
      }

      if (mode === "insert" && payload) {
        // Simulasikan unique (project_id, code) pada learning_objectives
        if (tableName === "learning_objectives") {
          const duplicate = table.some(
            (r) =>
              r.project_id === payload?.project_id && r.code === payload?.code
          );
          if (duplicate) {
            return {
              data: null,
              count: null,
              error: { code: "23505", message: "duplicate key value" },
            };
          }
        }
        // Simulasikan unique (module_id, section_type) pada module_sections
        if (tableName === "module_sections") {
          const duplicate = table.some(
            (r) =>
              r.module_id === payload?.module_id &&
              r.section_type === payload?.section_type
          );
          if (duplicate) {
            return {
              data: null,
              count: null,
              error: { code: "23505", message: "duplicate key value" },
            };
          }
        }
        // Simulasikan unique (activity_id, learning_objective_id) pada activity_objectives
        if (tableName === "activity_objectives") {
          const duplicate = table.some(
            (r) =>
              r.activity_id === payload?.activity_id &&
              r.learning_objective_id === payload?.learning_objective_id
          );
          if (duplicate) {
            return {
              data: null,
              count: null,
              error: { code: "23505", message: "duplicate key value" },
            };
          }
        }
        // Simulasikan unique (assessment_item_id, learning_objective_id) pada assessment_objectives
        if (tableName === "assessment_objectives") {
          const duplicate = table.some(
            (r) =>
              r.assessment_item_id === payload?.assessment_item_id &&
              r.learning_objective_id === payload?.learning_objective_id
          );
          if (duplicate) {
            return {
              data: null,
              count: null,
              error: { code: "23505", message: "duplicate key value" },
            };
          }
        }
        // Simulasikan unique (assessment_id) pada rubrics
        if (tableName === "rubrics") {
          const duplicate = table.some(
            (r) => r.assessment_id === payload?.assessment_id
          );
          if (duplicate) {
            return {
              data: null,
              count: null,
              error: { code: "23505", message: "duplicate key value" },
            };
          }
        }

        const now = new Date().toISOString();
        const newRow: Row = {
          id: crypto.randomUUID(),
          ...(tableName === "projects" || tableName === "modules"
            ? { deleted_at: null }
            : {}),
          created_at: now,
          updated_at: now,
          ...payload,
        };
        table.push(newRow);
        return { data: [{ ...newRow }], count: 1, error: null };
      }

      const matched = table.filter((row) => filters.every((fn) => fn(row)));

      if (mode === "delete") {
        const remaining = table.filter(
          (row) => !filters.every((fn) => fn(row))
        );
        tables[tableName] = remaining;
        return { data: matched, count: matched.length, error: null };
      }

      if (mode === "update" && payload) {
        const now = new Date().toISOString();
        const updatedRows = matched.map((row) => {
          Object.assign(row, payload, { updated_at: now });
          return { ...row };
        });
        return {
          data: updatedRows,
          count: updatedRows.length,
          error: null,
        };
      }

      let result = matched.map((row) => ({ ...row }));
      if (orderCol) {
        const col = orderCol;
        result.sort((a, b) => {
          const av = a[col];
          const bv = b[col];
          if (typeof av === "number" && typeof bv === "number") {
            return orderAsc ? av - bv : bv - av;
          }
          const as = String(av ?? "");
          const bs = String(bv ?? "");
          return orderAsc ? as.localeCompare(bs) : bs.localeCompare(as);
        });
      }
      if (limitCount !== null) {
        result = result.slice(0, limitCount);
      }

      if (headCountOnly) {
        return { data: null, count: result.length, error: null };
      }

      return { data: result, count: result.length, error: null };
    }

    const builder = {
      select(_columns?: string, options?: { count?: string; head?: boolean }) {
        if (options?.head) {
          headCountOnly = true;
        }
        return builder;
      },
      insert(row: Row) {
        mode = "insert";
        payload = row;
        return builder;
      },
      update(patch: Row) {
        mode = "update";
        payload = patch;
        return builder;
      },
      delete() {
        mode = "delete";
        return builder;
      },
      eq(col: string, val: unknown) {
        filters.push((row) => row[col] === val);
        return builder;
      },
      is(col: string, val: null | boolean) {
        filters.push((row) =>
          val === null ? row[col] == null : row[col] === val
        );
        return builder;
      },
      lt(col: string, val: string) {
        filters.push((row) => String(row[col] ?? "") < val);
        return builder;
      },
      order(col: string, opts?: { ascending?: boolean }) {
        orderCol = col;
        orderAsc = opts?.ascending ?? true;
        return builder;
      },
      limit(n: number) {
        limitCount = n;
        return builder;
      },
      async single() {
        const res = execute();
        if (res.error) return { data: null, error: res.error };
        const first = res.data?.[0] ?? null;
        if (!first) {
          return {
            data: null,
            error: { code: "PGRST116", message: "No rows found" },
          };
        }
        return { data: first, error: null };
      },
      async maybeSingle() {
        const res = execute();
        if (res.error) return { data: null, error: res.error };
        return { data: res.data?.[0] ?? null, error: null };
      },
      then<TResult1 = unknown, TResult2 = never>(
        onfulfilled?: (
          value: ReturnType<typeof execute>
        ) => TResult1 | PromiseLike<TResult1>,
        onrejected?: (reason: unknown) => TResult2 | PromiseLike<TResult2>
      ) {
        return Promise.resolve(execute()).then(onfulfilled, onrejected);
      },
    };

    return builder;
  }

  const supabase = {
    from(tableName: keyof MockDbTables) {
      return createBuilder(tableName);
    },
    async rpc(fnName: string, args?: Record<string, unknown>) {
      if (fnName === "increment_ai_usage_if_allowed") {
        const limit = Number(args?.p_limit ?? 0);
        const userId = options?.currentUserId ?? "mock-user";
        const usageTable = (tables.ai_usage_daily ??= []);
        const today = new Date().toISOString().slice(0, 10);
        let row = usageTable.find(
          (r) => r.user_id === userId && r.usage_date === today
        );
        if (!row) {
          row = {
            user_id: userId,
            usage_date: today,
            request_count: 0,
            token_count: 0,
          };
          usageTable.push(row);
        }
        const current = Number(row.request_count ?? 0);
        if (limit <= 0 || current >= limit) {
          return {
            data: [{ allowed: false, current_count: current, daily_limit: limit }],
            error: null,
          };
        }
        row.request_count = current + 1;
        return {
          data: [
            {
              allowed: true,
              current_count: current + 1,
              daily_limit: limit,
            },
          ],
          error: null,
        };
      }

      if (fnName === "add_ai_token_usage") {
        const tokens = Number(args?.p_tokens ?? 0);
        const userId = options?.currentUserId ?? "mock-user";
        const usageTable = (tables.ai_usage_daily ??= []);
        const today = new Date().toISOString().slice(0, 10);
        const row = usageTable.find(
          (r) => r.user_id === userId && r.usage_date === today
        );
        if (row && tokens > 0) {
          row.token_count = Number(row.token_count ?? 0) + tokens;
        }
        return { data: null, error: null };
      }

      return { data: null, error: { code: "42883", message: `Unknown rpc ${fnName}` } };
    },
  } as unknown as SupabaseClient;

  return { supabase, tables };
}
