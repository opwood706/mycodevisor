"use client";

import { useState } from "react"
import type { FormEvent } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { API_BASE_URL } from "@/lib/api"
import { officePath, useAppStore } from "@/lib/app-store"
import { startGoogleLogin } from "@/lib/google-login"

type LoginErrorResponse = { detail?: string }
type LoginSuccessResponse = { authenticated?: boolean; is_admin?: boolean }

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const router = useRouter()
  const login = useAppStore((state) => state.login)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading) return
    setError(null)
    setLoading(true)

    try {
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      })

      const payload: LoginSuccessResponse & LoginErrorResponse = await response
        .json()
        .catch(() => ({}))

      if (!response.ok || payload.authenticated !== true) {
        setError(payload.detail || "로그인에 실패했습니다.")
        return
      }

      const isAdmin = payload.is_admin === true
      login(isAdmin)
      router.push(officePath(isAdmin))
    } catch {
      setError("백엔드 로그인 서버에 연결할 수 없습니다.")
    } finally {
      setLoading(false)
    }
  }

  async function handleGoogleLogin() {
    if (loading) return
    setError(null)
    setLoading(true)

    const startError = await startGoogleLogin()
    if (startError) {
      setError(startError)
      setLoading(false)
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card className="overflow-hidden rounded-3xl p-0 shadow-xl shadow-brand-indigo/15">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form onSubmit={handleSubmit} className="p-6 md:p-8">
            <FieldGroup>
              <div className="flex flex-col items-center gap-2 text-center">
                <Image src="/mascot/dowadream-fox-face-v2-0.png" alt="" width={1440} height={1440} sizes="80px" className="size-20 md:hidden rounded-full bg-brand-sky" />
                <h1 className="text-2xl font-bold">다시 만나서 반가워요</h1>
                <p className="text-balance text-muted-foreground">
                  Najomdowa 계정으로 로그인해 주세요.
                </p>
              </div>
              <Field>
                <FieldLabel htmlFor="email">이메일</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="h-11"
                  disabled={loading}
                  required
                />
              </Field>
              <Field>
                <div className="flex items-center">
                  <FieldLabel htmlFor="password">비밀번호</FieldLabel>
                  <Link
                    href="/signup"
                    className="ml-auto text-sm underline-offset-2 hover:underline"
                  >
                    비밀번호를 잊으셨나요?
                  </Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="h-11"
                  disabled={loading}
                  required
                />
              </Field>
              {error && (
                <p
                  role="alert"
                  className="text-sm font-medium text-destructive"
                >
                  {error}
                </p>
              )}
              <Field>
                <Button type="submit" className="h-11 bg-brand-blue font-bold text-white hover:bg-blue-700" disabled={loading}>
                  {loading ? "로그인 확인 중..." : "로그인"}
                </Button>
              </Field>
              <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
                또는
              </FieldSeparator>
              <Field>
                <Button variant="outline" type="button" onClick={handleGoogleLogin} disabled={loading} className="h-11 font-medium">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                    <path
                      d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
                      fill="currentColor"
                    />
                  </svg>
                  Google로 로그인
                </Button>
              </Field>
              <FieldDescription className="text-center">
                계정이 없으신가요? <Link href="/signup">회원가입하기</Link>
              </FieldDescription>
            </FieldGroup>
          </form>
          <div className="relative hidden overflow-hidden bg-brand-navy text-white md:block">
            {/* 배경과 여우를 한 상자에 담아 여우가 바위 위에 서 있게 한다. */}
            <div className="absolute inset-x-0 -bottom-36 aspect-[941/1672]">
              <Image src="/home-hero-mobile.png" alt="" fill sizes="448px" className="dark:brightness-75" />
              <Image src="/mascot/dowadream-fox-greeting-v2-0.png" alt="손을 흔들며 인사하는 도와드림 여우" width={1440} height={1440} sizes="288px" className="absolute bottom-[30%] left-[57%] w-[64%] max-w-none -translate-x-1/2" />
            </div>
            <p className="relative px-8 pt-8 text-center text-xl leading-snug font-bold break-keep">
              일상부터 학습, 개발까지
              <br />
              당신의 AI 파트너 <span className="text-brand-sky">Dowadream</span>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
