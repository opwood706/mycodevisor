import Image from "next/image";
import { NotebookPen, Sparkles } from "lucide-react";
import logo from "@/app/apple-icon.png";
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
import { FooterEmail } from "@/components/footer-email";

const SOCIAL_ICON_CLASS =
  "flex size-10 items-center justify-center rounded-xl text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-foreground";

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
  { title: "학습", links: LEARNING_LINKS },
  { title: "개발 도구", links: DEV_TOOL_LINKS },
  { title: "AI 도구", links: AI_TOOL_LINKS },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-neutral-200 bg-card px-6 py-12 text-neutral-900">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="col-span-2 md:col-span-1">
          <div className="flex items-center gap-3">
            <Image src={logo} alt="" width={40} height={40} />
            <span className="text-xl font-bold">Najomdowa</span>
          </div>
          <p className="mt-5 text-sm font-semibold">Your AI Assistant</p>
          <p className="mt-1 text-sm text-neutral-500">나의 AI 비서</p>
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
          <p className="mt-6 text-xs text-neutral-500">© Najomdowa</p>
        </div>

        {FOOTER_SECTIONS.map(({ title, links }) => (
          <nav key={title} aria-label={title}>
            <h2 className="text-sm font-bold">{title}</h2>
            <ul className="mt-4 flex flex-col gap-4">
              {links.map(({ label, href, Icon, color }) => (
                <li key={href}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-fit items-center gap-2 text-sm text-neutral-500 transition-colors hover:text-foreground"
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
