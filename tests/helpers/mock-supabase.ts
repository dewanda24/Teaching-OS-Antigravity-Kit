import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * In-memory mock Supabase client (contoh/test — BUKAN database produksi).
 * Meniru operasi select/insert/update + filter eq/is/lt/order/limit untuk pengujian service & API.
 */

type Row = Record<string, unknown>;

export interface MockDbTables {
  projects: Row[];
  modules?: Row[];
  learning_objectives?: Row[];
}

export function createMockSupabaseClient(initial: MockDbTables): {
  supabase: SupabaseClient;
  tables: MockDbTables;
} {
  const tables: MockDbTables = {
    projects: [...initial.projects],
    modules: initial.modules ? [...initial.modules] : undefined,
    learning_objectives: initial.learning_objectives
      ? [...initial.learning_objectives]
      : undefined,
  };

  function createBuilder(tableName: keyof MockDbTables) {
    const filters: Array<(row: Row) => boolean> = [];
    let orderCol: string | null = null;
    let orderAsc = true;
    let limitCount: number | null = null;
    let mode: "select" | "insert" | "update" = "select";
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
        const now = new Date().toISOString();
        const newRow: Row = {
          id: crypto.randomUUID(),
          deleted_at: null,
          created_at: now,
          updated_at: now,
          ...payload,
        };
        table.push(newRow);
        return { data: [{ ...newRow }], count: 1, error: null };
      }

      const matched = table.filter((row) => filters.every((fn) => fn(row)));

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
          const av = String(a[col] ?? "");
          const bv = String(b[col] ?? "");
          return orderAsc ? av.localeCompare(bv) : bv.localeCompare(av);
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
      eq(col: string, val: unknown) {
        filters.push((row) => row[col] === val);
        return builder;
      },
      is(col: string, val: null | boolean) {
        filters.push((row) => (val === null ? row[col] == null : row[col] === val));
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
  } as unknown as SupabaseClient;

  return { supabase, tables };
}
