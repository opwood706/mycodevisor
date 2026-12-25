import Image from "next/image";

// 여우까지 그려진 화면 전용 배너 그림과, 좁은 화면에서 여우가 제목을 가리지 않게 맞춘 위치. shade는 제목 뒤를 어둡게 깐다.
const BANNER_ART = {
  titanic: { src: "/banners/titanic-captain-fox.webp", position: "object-[69%_50%] md:object-[83%_50%]", shade: false },
  seoul: { src: "/banners/seoul-cctv-police-fox.webp", position: "object-[78%_50%]", shade: true },
  persona: { src: "/banners/persona-fortune-fox.webp", position: "object-[79%_50%]", shade: true },
  saju: { src: "/banners/saju-fortune-fox.webp", position: "object-[85%_50%]", shade: true },
} as const;

// art가 없으면 공통 배경 위에 fox 포즈를 올린다.
type PageBannerProps = { title: string; description: string; badge?: string } & (
  | { fox: "guide" | "thinking" | "working"; art?: undefined }
  | { art: keyof typeof BANNER_ART; fox?: undefined }
);

// 서비스 화면 맨 위의 배너. 홈과 같은 배경을 쓰고, 여우가 배경의 바위 위에 서 있도록 둘을 한 상자에 담는다.
export function PageBanner({ title, description, fox, art, badge }: PageBannerProps) {
  return (
    <header className="relative h-60 overflow-hidden bg-brand-navy text-white min-[1440px]:h-[16.7vw]">
      {art ? (
        <Image
          src={BANNER_ART[art].src}
          alt=""
          fill
          loading="eager"
          sizes="(min-width: 1440px) 104vw, 1488px"
          className={`object-cover ${BANNER_ART[art].position} min-[880px]:object-right dark:brightness-75`}
        />
      ) : (
        <div className="absolute top-[-34%] -right-44 aspect-[3/1] h-[200%] md:-right-16 xl:right-0">
          <Image src="/home-hero-pc.png" alt="" fill loading="eager" sizes="(min-width: 1440px) 100vw, 1440px" className="dark:brightness-75" />
          <Image
            src={`/mascot/dowadream-fox-${fox}-v2-0.png`}
            alt=""
            width={1440}
            height={1440}
            loading="eager"
            sizes="(min-width: 1440px) 15vw, 210px"
            className="absolute bottom-[38%] left-[82.6%] w-[14.5%] max-w-none -translate-x-1/2"
          />
        </div>
      )}
      {art && BANNER_ART[art].shade && (
        <div className="absolute inset-y-0 left-0 w-3/5 bg-linear-to-r from-brand-navy/90 via-brand-navy/75 to-transparent" />
      )}
      <div className="relative mx-auto flex h-full max-w-5xl flex-col items-start justify-center gap-2 px-6">
        {badge && <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium">{badge}</span>}
        <h1 className="max-w-36 text-2xl font-bold break-keep md:max-w-none md:text-4xl">{title}</h1>
        <p className="max-w-36 text-sm break-keep text-brand-ice md:max-w-md md:text-base">{description}</p>
      </div>
    </header>
  );
}
