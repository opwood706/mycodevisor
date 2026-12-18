"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clapperboard,
  Eye,
  EyeOff,
  Image as ImageIcon,
  LayoutGrid,
  MessageCircle,
  MessagesSquare,
  Play,
  UserRound,
  Users,
} from "lucide-react";

// 멀티 에이전트 사무실의 캐릭터(에이전트). 이미지는 나중에 넣고 지금은 카드만 둔다.
// href가 있는 캐릭터는 누르면 그 업무 페이지로 이동한다.
type Agent = { id: string; role: string; desk: string; greeting: string; href?: string };
type AgentGroup = { title: string; agents: Agent[] };

const AGENT_GROUPS: AgentGroup[] = [
  {
    title: "운영",
    agents: [
      { id: "manager", role: "총괄 매니저", desk: "관리자모드", greeting: "안녕하세요. 오늘 사무실 업무를 정리해 드릴게요." },
      { id: "mail", role: "잡화상인", desk: "메일관리자", greeting: "새로 들어온 문의 메일을 관리하고 있어요.", href: "/admin/mail" },
    ],
  },
  {
    title: "서울 CCTV",
    agents: [
      { id: "collector", role: "데이터 수집가", desk: "데이터 수집", greeting: "범죄·CCTV·인구 데이터를 모으고 있어요." },
      { id: "analyst", role: "데이터 분석가", desk: "범죄 상관관계", greeting: "구별 범죄와 CCTV의 관계를 살펴보는 중이에요." },
      { id: "planner", role: "배분 설계자", desk: "배분 전략", greeting: "신규 CCTV를 어디에 둘지 계산하고 있어요." },
      { id: "cartographer", role: "지도 제작자", desk: "Folium 지도", greeting: "배분 결과를 지도에 그리고 있어요." },
    ],
  },
  {
    title: "머신러닝",
    agents: [
      { id: "modeler", role: "모델러", desk: "타이타닉", greeting: "승객 데이터로 생존 예측 모델을 다듬고 있어요." },
      { id: "engineer", role: "피처 엔지니어", desk: "피처작업", greeting: "올려 주신 데이터에서 쓸 만한 피처를 찾고 있어요." },
    ],
  },
  {
    title: "콘텐츠",
    agents: [
      { id: "fortune", role: "사주 풀이사", desk: "사주풀이", greeting: "생년월일을 알려 주시면 사주를 풀어 드릴게요." },
      { id: "persona", role: "페르소나 디자이너", desk: "페르소나", greeting: "새 캐릭터의 성격을 설계하고 있어요." },
    ],
  },
];

const AGENTS = AGENT_GROUPS.flatMap((group) => group.agents);

const VIDEOS = [
  { title: "Najomdowa 소개 영상" },
  { title: "서울 CCTV 배분 시뮬레이션 사용법" },
  { title: "멀티 에이전트 사무실 둘러보기" },
] as const;

const YOUTUBE_CHANNEL = "https://www.youtube.com/channel/UCCNiLhEU9knClOQhV4C1gSQ";

const FILTERS = [
  { id: "all", label: "All", Icon: LayoutGrid },
  { id: "youtube", label: "유튜브", Icon: Clapperboard },
  { id: "characters", label: "캐릭터", Icon: UserRound },
  { id: "visitors", label: "방문자", Icon: Users },
  { id: "board", label: "게시판", Icon: MessagesSquare },
  { id: "gallery", label: "갤러리", Icon: ImageIcon },
] as const;

type FilterId = (typeof FILTERS)[number]["id"];

const PANEL_CLASS = "rounded-2xl border border-amber-200/15 bg-neutral-900/80 p-5";
const SECTION_TITLE_CLASS = "text-sm font-bold text-amber-300";

function AgentSilhouette({ className }: { className: string }) {
  return (
    <div className={`flex items-center justify-center bg-gradient-to-b from-neutral-800 to-neutral-950 ${className}`}>
      <UserRound className="size-1/2 text-amber-200/25" strokeWidth={1} aria-hidden="true" />
    </div>
  );
}

export function AdminOffice() {
  const [filter, setFilter] = useState<FilterId>("all");
  const [selectedId, setSelectedId] = useState(AGENTS[0].id);
  const [hostVisible, setHostVisible] = useState(true);

  const host = AGENTS.find((agent) => agent.id === selectedId) ?? AGENTS[0];
  const showYoutube = filter === "all" || filter === "youtube";
  const showCharacters = filter === "all" || filter === "characters";
  const pending = FILTERS.find((item) => item.id === filter && !["all", "youtube", "characters"].includes(item.id));

  return (
    <div className="min-h-svh bg-neutral-950 bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.08),transparent_60%)] px-6 pt-24 pb-12 text-neutral-100">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">관리자모드</h1>
            <p className="text-xs text-neutral-400">멀티 에이전트 사무실 · 캐릭터를 누르면 왼쪽 안내 데스크에 나옵니다.</p>
          </div>
          <button
            type="button"
            onClick={() => setHostVisible(!hostVisible)}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-200/25 px-3 py-1.5 text-xs text-neutral-200 hover:bg-white/5"
          >
            {hostVisible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
            {hostVisible ? "캐릭터 숨기기" : "캐릭터 보이기"}
          </button>
        </div>

        <div className={`mt-6 grid gap-5 ${hostVisible ? "lg:grid-cols-[17rem_5.5rem_1fr]" : "lg:grid-cols-[5.5rem_1fr]"}`}>
          {hostVisible && (
            <aside aria-label="안내 데스크" className="lg:sticky lg:top-24 lg:self-start">
              <div className="overflow-hidden rounded-2xl border border-amber-200/25 bg-neutral-900">
                <div className="relative">
                  <AgentSilhouette className="aspect-[3/4] w-full" />
                  <MessageCircle className="absolute top-3 right-3 size-7 rounded-full border border-amber-200/40 p-1.5 text-amber-200" aria-hidden="true" />
                  <span className="absolute inset-x-0 bottom-3 text-center text-[11px] text-amber-200/50">캐릭터 이미지 준비 중</span>
                </div>
                <div className="border-t border-amber-200/15 px-4 py-3">
                  <p className="text-[11px] font-bold tracking-widest text-amber-400">{host.desk.toUpperCase()}</p>
                  <p className="text-sm font-bold">{host.role}</p>
                </div>
              </div>
              <p className="mt-4 rounded-xl border border-amber-200/25 bg-neutral-900/80 px-4 py-2.5 text-xs" aria-live="polite">
                “{host.greeting}”
              </p>
            </aside>
          )}

          <nav aria-label="사무실 메뉴" className="flex gap-2 overflow-x-auto lg:flex-col">
            {FILTERS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
                className="flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-200/20 bg-neutral-900/80 px-3 py-2 text-xs text-neutral-200 hover:bg-white/5 aria-pressed:border-amber-300 aria-pressed:text-amber-300"
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </nav>

          <div className="grid content-start gap-5">
            {showYoutube && (
              <section aria-labelledby="office-youtube" className={PANEL_CLASS}>
                <h2 id="office-youtube" className={SECTION_TITLE_CLASS}>유튜브</h2>
                <ul className="mt-4 grid gap-4 md:grid-cols-3">
                  {VIDEOS.map((video, index) => (
                    <li key={video.title} className="overflow-hidden rounded-xl border border-white/10 bg-black/40">
                      <div className="flex aspect-video items-center justify-center bg-gradient-to-br from-neutral-800 to-neutral-950">
                        <span className="flex size-12 items-center justify-center rounded-xl bg-red-600">
                          <Play className="size-6 fill-white text-white" aria-hidden="true" />
                        </span>
                      </div>
                      <p className="px-3 pt-2.5 text-xs font-medium">{video.title}</p>
                      <p className="px-3 pb-3 text-[11px] text-neutral-500">영상 준비 중</p>
                      {index === VIDEOS.length - 1 && (
                        <a
                          href={YOUTUBE_CHANNEL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mx-3 mb-3 flex items-center justify-center gap-1.5 rounded-lg border border-white/15 py-1.5 text-xs hover:bg-white/5"
                        >
                          채널 바로가기
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {showCharacters && (
              <section aria-labelledby="office-characters" className={PANEL_CLASS}>
                <h2 id="office-characters" className={SECTION_TITLE_CLASS}>캐릭터</h2>
                <div className="mt-4 grid gap-5">
                  {AGENT_GROUPS.map((group) => (
                    <div key={group.title}>
                      <h3 className="text-xs text-neutral-400">{group.title}</h3>
                      <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-6">
                        {group.agents.map((agent) => (
                          <li key={agent.id}>
                            {agent.href ? (
                              <Link
                                href={agent.href}
                                aria-label={`${agent.role} · ${agent.desk} 페이지로 이동`}
                                className="block w-full overflow-hidden rounded-xl border border-white/10 bg-neutral-900 transition hover:border-amber-200/50"
                              >
                                <AgentSilhouette className="aspect-[4/5] w-full" />
                                <span className="block border-t border-white/10 px-3 py-2">
                                  <span className="block text-xs font-bold text-amber-300">{agent.role}</span>
                                  <span className="flex items-center gap-1 text-[11px] text-neutral-400">
                                    {agent.desk}
                                    <ArrowRight className="size-3" aria-hidden="true" />
                                  </span>
                                </span>
                              </Link>
                            ) : (
                            <button
                              type="button"
                              aria-pressed={agent.id === host.id}
                              onClick={() => {
                                setSelectedId(agent.id);
                                setHostVisible(true);
                              }}
                              className="block w-full cursor-pointer overflow-hidden rounded-xl border border-white/10 bg-neutral-900 text-left transition hover:border-amber-200/50 aria-pressed:border-amber-300 aria-pressed:ring-1 aria-pressed:ring-amber-300"
                            >
                              <AgentSilhouette className="aspect-[4/5] w-full" />
                              <span className="block border-t border-white/10 px-3 py-2">
                                <span className="block text-xs font-bold text-amber-300">{agent.role}</span>
                                <span className="block text-[11px] text-neutral-400">{agent.desk}</span>
                              </span>
                            </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {pending && (
              <section aria-labelledby="office-pending" className={PANEL_CLASS}>
                <h2 id="office-pending" className={SECTION_TITLE_CLASS}>{pending.label}</h2>
                <div className="mt-4 flex h-48 items-center justify-center rounded-xl border border-dashed border-white/15 text-sm text-neutral-500">
                  준비 중입니다.
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
