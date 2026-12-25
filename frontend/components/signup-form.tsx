"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { requestSignupCode, saveSignupPassword, verifySignupCode, type SignupOutcome } from "@/lib/signup";

type Step = "email" | "code" | "password" | "done";

const STEP_TEXT: Record<Step, { title: string; description: string; button: string }> = {
  email: { title: "번호 받기", description: "메일로 번호를 받아 비밀번호를 정해요.", button: "번호 받기" },
  code: { title: "번호 입력", description: "메일로 받은 번호를 10분 안에 입력해 주세요.", button: "확인" },
  password: { title: "비밀번호 설정", description: "로그인할 때 쓸 비밀번호를 정해 주세요.", button: "비밀번호 저장" },
  done: { title: "설정 완료", description: "이제 이메일과 비밀번호로 로그인할 수 있어요.", button: "로그인하기" },
};

export function SignupForm() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [passwordCheck, setPasswordCheck] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const text = STEP_TEXT[step];

  // 백엔드가 성공으로 답했을 때만 다음 단계로 넘어간다.
  async function submitStep(request: Promise<SignupOutcome>, nextStep: Step) {
    setError(null);
    setLoading(true);
    const outcome = await request;
    setLoading(false);
    if (!outcome.ok) {
      setError(outcome.message);
      return;
    }
    setNotice(outcome.message);
    setStep(nextStep);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    if (step === "email") {
      await submitStep(requestSignupCode({ email }), "code");
    } else if (step === "code") {
      await submitStep(verifySignupCode({ email, code }), "password");
    } else if (step === "password") {
      if (password !== passwordCheck) {
        setError("비밀번호가 서로 다릅니다.");
        return;
      }
      await submitStep(saveSignupPassword({ password }), "done");
    }
  }

  // 번호가 만료되었거나 메일이 오지 않았을 때 이메일 단계로 돌아간다.
  function restart() {
    setStep("email");
    setCode("");
    setPassword("");
    setPasswordCheck("");
    setNotice(null);
    setError(null);
  }

  return (
    <Card className="w-full max-w-sm rounded-3xl p-0 shadow-xl shadow-brand-indigo/15">
      <CardContent className="p-8">
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            <div className="flex flex-col items-center gap-2 text-center">
              {step === "done" ? (
                <Image src="/mascot/dowadream-fox-success-v2-0.png" alt="" width={1440} height={1440} sizes="160px" className="size-40" />
              ) : (
                <Image src="/mascot/dowadream-fox-face-v2-0.png" alt="" width={1440} height={1440} sizes="80px" className="size-20 rounded-full bg-brand-sky" />
              )}
              <h1 className="text-2xl font-bold">{text.title}</h1>
              <p className="text-sm text-muted-foreground">{text.description}</p>
            </div>
            {notice && (
              <p role="status" className="text-center text-sm font-medium break-keep">
                {notice}
              </p>
            )}
            {step === "email" && (
              <Field>
                <FieldLabel htmlFor="signup-email" className="font-bold">
                  이메일
                </FieldLabel>
                <Input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="h-11"
                  disabled={loading}
                  required
                />
              </Field>
            )}
            {step === "code" && (
              <Field>
                <FieldLabel htmlFor="signup-code" className="font-bold">
                  인증번호
                </FieldLabel>
                <Input
                  id="signup-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  className="h-11"
                  disabled={loading}
                  autoFocus
                  required
                />
              </Field>
            )}
            {step === "password" && (
              <>
                <Field>
                  <FieldLabel htmlFor="signup-password" className="font-bold">
                    비밀번호 (8자 이상)
                  </FieldLabel>
                  <Input
                    id="signup-password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="h-11"
                    disabled={loading}
                    autoFocus
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="signup-password-check" className="font-bold">
                    비밀번호 확인
                  </FieldLabel>
                  <Input
                    id="signup-password-check"
                    type="password"
                    autoComplete="new-password"
                    value={passwordCheck}
                    onChange={(event) => setPasswordCheck(event.target.value)}
                    className="h-11"
                    disabled={loading}
                    required
                  />
                </Field>
              </>
            )}
            {error && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}
            {step === "done" ? (
              <Button asChild className="h-11 w-full bg-brand-blue font-bold text-white hover:bg-blue-700">
                <Link href="/login">{text.button}</Link>
              </Button>
            ) : (
              <>
                <Button type="submit" className="h-11 w-full bg-brand-blue font-bold text-white hover:bg-blue-700" disabled={loading}>
                  {loading ? "처리 중..." : text.button}
                </Button>
                {step !== "email" && (
                  <Button type="button" variant="ghost" onClick={restart} disabled={loading}>
                    번호 다시 받기
                  </Button>
                )}
                <Link href="/login" className="self-center text-sm font-medium underline underline-offset-4 hover:opacity-70">
                  로그인으로 돌아가기
                </Link>
              </>
            )}
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
