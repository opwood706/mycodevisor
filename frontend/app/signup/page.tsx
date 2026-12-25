import { SignupForm } from "@/components/signup-form";

// 회원가입 첫 화면: 이메일로 번호를 받는다. 로그인 화면의 [회원가입하기]로 들어온다.
export default function SignupPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-brand-ice dark:bg-background px-6 py-24">
      <SignupForm />
    </main>
  );
}
