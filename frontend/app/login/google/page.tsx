import { GoogleLoginCallback } from "@/components/google-login-callback";

export default function GoogleLoginPage() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-brand-ice dark:bg-background px-6 py-6">
      <GoogleLoginCallback />
    </div>
  );
}
