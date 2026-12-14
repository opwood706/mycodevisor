"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AppLauncher } from "@/components/app-launcher";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/app-store";

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const loggedIn = useAppStore((state) => state.loggedIn);
  const logout = useAppStore((state) => state.logout);

  if (pathname === "/login") return null;

  function handleLogout() {
    logout();
    router.push("/");
  }

  return (
    <header className="fixed inset-x-0 top-0 z-40 flex items-center justify-end gap-3 bg-background py-5 px-6">
      {pathname !== "/" && (
        <Button asChild variant="outline" className="h-9 rounded-md px-4 text-sm font-medium">
          <Link href="/">Home</Link>
        </Button>
      )}
      {loggedIn ? (
        <Button
          type="button"
          variant="outline"
          className="h-9 rounded-md px-4 text-sm font-medium"
          onClick={handleLogout}
        >
          log-out
        </Button>
      ) : (
        <Button
          asChild
          className="h-9 rounded-md bg-blue-600 px-5 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Link href="/login">log-in</Link>
        </Button>
      )}
      <AppLauncher />
      <div
        aria-label="사용자 프로필"
        className="flex size-9 items-center justify-center rounded-full bg-emerald-700 text-sm font-semibold text-white select-none"
      >
        N
      </div>
    </header>
  );
}
