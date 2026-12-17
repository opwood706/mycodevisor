import { GoogleLoginCallback } from "@/components/google-login-callback";

export default function GoogleLoginPage() {
  return (
    <div className="bg-muted flex min-h-svh flex-col items-center justify-center px-6 py-6">
      <GoogleLoginCallback />
    </div>
  );
}
