import Link from "next/link";
import { GraduationCap } from "lucide-react";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <div className="mb-8 flex flex-col items-center gap-2 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-lg font-semibold text-foreground"
        >
          <span className="flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-xs">
            <GraduationCap className="size-5" aria-hidden="true" />
          </span>
          <span>Teaching OS</span>
        </Link>
        <p className="text-sm text-muted-foreground">
          The Operating System for Informatics Teachers
        </p>
      </div>
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
