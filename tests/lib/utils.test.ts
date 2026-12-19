import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn utility (contoh test dasar P1-T4)", () => {
  it("menggabungkan daftar class string", () => {
    expect(cn("px-4", "py-2", "text-sm")).toBe("px-4 py-2 text-sm");
  });

  it("mengabaikan nilai falsy", () => {
    expect(cn("rounded-md", false && "hidden", undefined, null, "border")).toBe(
      "rounded-md border"
    );
  });

  it("menyelesaikan konflik class Tailwind dengan mempertahankan yang terakhir", () => {
    expect(cn("px-2 text-slate-500", "px-6 text-primary")).toBe(
      "px-6 text-primary"
    );
  });
});
