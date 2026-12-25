import Image from "next/image";
import { CodeXml, GraduationCap, NotebookPen, Sparkles } from "lucide-react";
import logo from "@/public/brand-logo.png";
import {
  AwsIcon,
  ClaudeIcon,
  CloudflareIcon,
  DockerIcon,
  EvernoteIcon,
  GeminiIcon,
  GithubIcon,
  GrokIcon,
  HuggingfaceIcon,
  InstagramIcon,
  KubernetesIcon,
  NeonIcon,
  OllamaIcon,
  OpenaiIcon,
  VercelIcon,
  VscodeIcon,
  XIcon,
  YoutubeIcon,
} from "@/components/brand-icons";
import { BrandName } from "@/components/brand-name";
import { FooterEmail } from "@/components/footer-email";

const SOCIAL_ICON_CLASS =
  "flex size-10 items-center justify-center rounded-xl text-brand-indigo transition-colors hover:bg-white hover:text-brand-navy dark:text-brand-sky dark:hover:bg-white/10 dark:hover:text-white";

const SOCIAL_LINKS = [
  {
    label: "유튜브",
    href: "https://www.youtube.com/channel/UCCNiLhEU9knClOQhV4C1gSQ",
    Icon: YoutubeIcon,
  },
  {
    label: "Instagram",
    href: "https://www.instagram.com/opwood98/",
    Icon: InstagramIcon,
  },
  {
    label: "X",
    href: "https://x.com/opwood98",
    Icon: XIcon,
  },
] as const;

function Class101Icon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <rect width="24" height="24" rx="3" fill="currentColor" />
      <text x="12" y="15.5" textAnchor="middle" fontSize="10" fontWeight="800" className="fill-card">
        101
      </text>
    </svg>
  );
}

const LEARNING_LINKS = [
  { label: "VS Code", href: "https://code.visualstudio.com/", Icon: VscodeIcon, color: "text-[#007ACC]" },
  { label: "Evernote", href: "https://evernote.com/", Icon: EvernoteIcon, color: "text-[#00A82D]" },
  { label: "Notion", href: "https://www.notion.com/", Icon: NotebookPen, color: "text-neutral-600" },
  { label: "CLASS101", href: "https://class101.net/", Icon: Class101Icon, color: "text-black dark:text-white" },
] as const;

const AI_TOOL_LINKS = [
  { label: "ChatGPT", href: "https://chatgpt.com/", Icon: OpenaiIcon, color: "text-black dark:text-white" },
  { label: "Claude", href: "https://claude.ai/", Icon: ClaudeIcon, color: "text-[#D97757]" },
  { label: "Gemini", href: "https://gemini.google.com/", Icon: GeminiIcon, color: "text-[#4285F4]" },
  { label: "Grok", href: "https://grok.com/", Icon: GrokIcon, color: "text-black dark:text-white" },
  { label: "Hugging Face", href: "https://huggingface.co/", Icon: HuggingfaceIcon, color: "text-[#FFB000]" },
  { label: "Higgsfield", href: "https://higgsfield.ai/", Icon: Sparkles, color: "text-lime-500" },
  { label: "Ollama", href: "https://ollama.com/", Icon: OllamaIcon, color: "text-black dark:text-white" },
] as const;

const DEV_TOOL_LINKS = [
  { label: "GitHub", href: "https://github.com/", Icon: GithubIcon, color: "text-black dark:text-white" },
  { label: "Cloudflare", href: "https://www.cloudflare.com/", Icon: CloudflareIcon, color: "text-[#F38020]" },
  { label: "Vercel", href: "https://vercel.com/", Icon: VercelIcon, color: "text-black dark:text-white" },
  { label: "Neon", href: "https://neon.com/", Icon: NeonIcon, color: "text-[#00E599]" },
  { label: "Docker", href: "https://www.docker.com/", Icon: DockerIcon, color: "text-[#2496ED]" },
  { label: "Kubernetes", href: "https://kubernetes.io/", Icon: KubernetesIcon, color: "text-[#326CE5]" },
  { label: "AWS", href: "https://aws.amazon.com/", Icon: AwsIcon, color: "text-black dark:text-white" },
] as const;

const FOOTER_SECTIONS = [
  { title: "학습", TitleIcon: GraduationCap, links: LEARNING_LINKS },
  { title: "개발 도구", TitleIcon: CodeXml, links: DEV_TOOL_LINKS },
  { title: "AI 도구", TitleIcon: Sparkles, links: AI_TOOL_LINKS },
] as const;

// 위쪽은 본문과 이어지는 물결, 아래쪽은 브랜드 색 물결. 장식이라 글자 뒤에 깔린다.
function FooterWaves() {
  return (
    <>
      <svg viewBox="0 0 1440 48" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 top-0 h-6 w-full fill-background">
        <path d="M0 0H1440V20C1200 56 960 40 720 20S240-8 0 28Z" />
      </svg>
      <svg viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 bottom-0 h-20 w-full">
        <path d="M0 40C240 0 420 90 720 80S1200 10 1440 50V120H0Z" className="fill-brand-sky/50" />
        <path d="M0 80C260 40 480 116 760 104S1220 50 1440 84V120H0Z" className="fill-brand-blue/70" />
      </svg>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-brand-ice px-6 pt-16 pb-24 text-brand-navy dark:bg-brand-navy dark:text-brand-ice">
      <FooterWaves />
      <div className="relative mx-auto grid w-full max-w-6xl grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="col-span-2 md:col-span-1">
          <div className="flex items-center gap-3">
            <Image src={logo} alt="" width={40} height={40} className="rounded-xl" />
            <span className="text-xl font-bold"><BrandName /></span>
          </div>
          <p className="mt-5 text-sm font-semibold">Your AI Assistant</p>
          <p className="mt-1 text-sm text-brand-indigo dark:text-brand-sky">나의 AI 비서</p>
          <nav aria-label="소셜 링크" className="mt-4 -ml-2 flex gap-1">
            {SOCIAL_LINKS.map(({ label, href, Icon }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                title={label}
                className={SOCIAL_ICON_CLASS}
              >
                <Icon className="size-5" aria-hidden="true" />
              </a>
            ))}
            <FooterEmail className={SOCIAL_ICON_CLASS} />
          </nav>
          <p className="mt-6 text-xs text-brand-indigo dark:text-brand-sky">© Najomdowa</p>
        </div>

        {FOOTER_SECTIONS.map(({ title, TitleIcon, links }) => (
          <nav key={title} aria-label={title}>
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <TitleIcon className="size-5 text-brand-blue dark:text-brand-glow" aria-hidden="true" />
              {title}
            </h2>
            <ul className="mt-4 flex flex-col gap-4">
              {links.map(({ label, href, Icon, color }) => (
                <li key={href}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-fit items-center gap-2 text-sm text-brand-indigo transition-colors hover:text-brand-navy hover:underline dark:text-brand-sky dark:hover:text-white"
                  >
                    <Icon className={`size-5 shrink-0 ${color}`} aria-hidden="true" />
                    <span>{label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}
