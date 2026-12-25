import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoginForm } from "@/components/login-form";

export default function LoginPage() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-brand-ice dark:bg-background px-6 py-6 md:px-10 md:py-10">
      <div className="w-full max-w-sm md:max-w-4xl">
        <div className="mb-4">
          <Button asChild variant="ghost" size="sm">
            <Link href="/">
              <ArrowLeft />
              메인으로
            </Link>
          </Button>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
