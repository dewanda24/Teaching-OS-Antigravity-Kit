import { describe, expect, it } from "vitest";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/schemas/auth";
import { resolveRouteRedirect } from "@/services/supabase/route-guard";

describe("Route Guard & Session Redirect (P2-T4 / P2-T10)", () => {
  it("mengalihkan pengguna belum login dari route dashboard ke /login dengan redirectTo", () => {
    expect(
      resolveRouteRedirect({ pathname: "/dashboard", isAuthenticated: false })
    ).toBe("/login?redirectTo=%2Fdashboard");

    expect(
      resolveRouteRedirect({
        pathname: "/projects/new",
        isAuthenticated: false,
      })
    ).toBe("/login?redirectTo=%2Fprojects%2Fnew");

    expect(
      resolveRouteRedirect({ pathname: "/settings", isAuthenticated: false })
    ).toBe("/login?redirectTo=%2Fsettings");
  });

  it("mengizinkan pengguna belum login mengakses halaman publik & halaman auth", () => {
    expect(
      resolveRouteRedirect({ pathname: "/", isAuthenticated: false })
    ).toBeNull();
    expect(
      resolveRouteRedirect({ pathname: "/login", isAuthenticated: false })
    ).toBeNull();
    expect(
      resolveRouteRedirect({ pathname: "/register", isAuthenticated: false })
    ).toBeNull();
  });

  it("mengalihkan pengguna yang sudah login dari halaman auth ke /dashboard", () => {
    expect(
      resolveRouteRedirect({ pathname: "/login", isAuthenticated: true })
    ).toBe("/dashboard");
    expect(
      resolveRouteRedirect({ pathname: "/register", isAuthenticated: true })
    ).toBe("/dashboard");
    expect(
      resolveRouteRedirect({
        pathname: "/forgot-password",
        isAuthenticated: true,
      })
    ).toBe("/dashboard");
  });

  it("mengizinkan pengguna terautentikasi mengakses route dashboard dan proyek", () => {
    expect(
      resolveRouteRedirect({ pathname: "/dashboard", isAuthenticated: true })
    ).toBeNull();
    expect(
      resolveRouteRedirect({ pathname: "/projects", isAuthenticated: true })
    ).toBeNull();
  });
});

describe("Auth Zod Schemas (P2-T3 / P2-T10)", () => {
  it("menerima kredensial login valid dan menolak password terlalu pendek", () => {
    expect(
      loginSchema.safeParse({
        email: "guru@sekolah.sch.id",
        password: "password123",
      }).success
    ).toBe(true);

    expect(
      loginSchema.safeParse({
        email: "bukan-email",
        password: "123",
      }).success
    ).toBe(false);
  });

  it("menolak registrasi jika konfirmasi password tidak cocok", () => {
    const result = registerSchema.safeParse({
      full_name: "Budi Santoso",
      email: "budi@sekolah.sch.id",
      password: "password123",
      confirm_password: "berbeda123",
    });

    expect(result.success).toBe(false);
  });

  it("memvalidasi forgot-password dan reset-password schema", () => {
    expect(
      forgotPasswordSchema.safeParse({ email: "guru@sekolah.sch.id" }).success
    ).toBe(true);

    expect(
      resetPasswordSchema.safeParse({
        password: "newpassword123",
        confirm_password: "newpassword123",
      }).success
    ).toBe(true);

    expect(
      resetPasswordSchema.safeParse({
        password: "newpassword123",
        confirm_password: "mismatch",
      }).success
    ).toBe(false);
  });
});
