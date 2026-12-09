import { Bot, CodeXml, Globe, Sparkles } from "lucide-react";
import {
  AwsIcon,
  ClaudeIcon,
  CloudflareIcon,
  DockerIcon,
  GeminiIcon,
  GithubIcon,
  GrokIcon,
  HuggingfaceIcon,
  KubernetesIcon,
  NeonIcon,
  OllamaIcon,
  OpenaiIcon,
  VercelIcon,
  XIcon,
  YoutubeIcon,
} from "@/components/brand-icons";

const REMOTE_LINKS = [
  {
    label: "유튜브",
    href: "https://www.youtube.com/channel/UCCNiLhEU9knClOQhV4C1gSQ",
    Icon: YoutubeIcon,
  },
  {
    label: "나좀도와 사이트",
    href: "https://www.najomdowa.com/",
    Icon: Globe,
  },
  {
    label: "X",
    href: "https://x.com/opwood98",
    Icon: XIcon,
  },
] as const;

const AI_TOOL_LINKS = [
  { label: "ChatGPT", href: "https://chatgpt.com/", Icon: OpenaiIcon, color: "text-black" },
  { label: "Claude", href: "https://claude.ai/", Icon: ClaudeIcon, color: "text-[#D97757]" },
  { label: "Gemini", href: "https://gemini.google.com/", Icon: GeminiIcon, color: "text-[#4285F4]" },
  { label: "Grok", href: "https://grok.com/", Icon: GrokIcon, color: "text-black" },
  { label: "Hugging Face", href: "https://huggingface.co/", Icon: HuggingfaceIcon, color: "text-[#FFB000]" },
  { label: "Higgsfield", href: "https://higgsfield.ai/", Icon: Sparkles, color: "text-lime-500" },
  { label: "Ollama", href: "https://ollama.com/", Icon: OllamaIcon, color: "text-black" },
] as const;

const DEV_TOOL_LINKS = [
  { label: "GitHub", href: "https://github.com/", Icon: GithubIcon, color: "text-black" },
  { label: "Cloudflare", href: "https://www.cloudflare.com/", Icon: CloudflareIcon, color: "text-[#F38020]" },
  { label: "Vercel", href: "https://vercel.com/", Icon: VercelIcon, color: "text-black" },
  { label: "Neon", href: "https://neon.com/", Icon: NeonIcon, color: "text-[#00E599]" },
  { label: "Docker", href: "https://www.docker.com/", Icon: DockerIcon, color: "text-[#2496ED]" },
  { label: "Kubernetes", href: "https://kubernetes.io/", Icon: KubernetesIcon, color: "text-[#326CE5]" },
  { label: "AWS", href: "https://aws.amazon.com/", Icon: AwsIcon, color: "text-black" },
] as const;

const REMOTE_MENUS = [
  { label: "AI 도구", Icon: Bot, links: AI_TOOL_LINKS },
  { label: "개발 도구", Icon: CodeXml, links: DEV_TOOL_LINKS },
] as const;

export function RemoteNav() {
  return (
    <aside
      aria-label="리모컨"
      className="fixed inset-y-3 left-3 z-50 flex w-14 flex-col items-center rounded-[28px] border border-neutral-200 bg-white py-3 shadow-sm"
    >
      <nav aria-label="리모컨 링크" className="flex flex-col items-center gap-2">
        {REMOTE_LINKS.map(({ label, href, Icon }) => (
          <a
            key={href}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            title={label}
            className="flex size-10 items-center justify-center rounded-2xl text-slate-600 transition-colors hover:bg-neutral-100 hover:text-foreground"
          >
            <Icon className="size-5" aria-hidden="true" />
          </a>
        ))}

        {REMOTE_MENUS.map(({ label: menuLabel, Icon: MenuIcon, links }) => (
          <div key={menuLabel} className="group relative">
            <button
              type="button"
              aria-label={menuLabel}
              aria-haspopup="true"
              className="flex size-10 items-center justify-center rounded-2xl text-slate-600 transition-colors hover:bg-neutral-100 hover:text-foreground group-focus-within:bg-neutral-100 group-hover:bg-neutral-100"
            >
              <MenuIcon className="size-5" aria-hidden="true" />
            </button>

            <div className="invisible absolute top-0 left-full pl-3 opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
              <div className="w-52 rounded-2xl border border-neutral-200 bg-white p-2 shadow-lg">
                <p className="px-3 pt-1 pb-2 text-xs font-semibold text-muted-foreground">
                  {menuLabel}
                </p>
                <ul className="flex flex-col">
                  {links.map(({ label, href, Icon, color }) => (
                    <li key={href}>
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-foreground transition-colors hover:bg-neutral-100"
                      >
                        <Icon className={`size-5 shrink-0 ${color}`} aria-hidden="true" />
                        <span>{label}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
}
