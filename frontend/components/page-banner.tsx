import Image from "next/image";

// art는 여우까지 그려진 화면 전용 배너 그림이다. 없으면 공통 배경 위에 fox 포즈를 올린다.
type PageBannerProps = { title: string; description: string; badge?: string } & (
  | { fox: "guide" | "thinking" | "working"; art?: undefined }
  | { art: string; fox?: undefined }
);

// 서비스 화면 맨 위의 배너. 홈과 같은 배경을 쓰고, 여우가 배경의 바위 위에 서 있도록 둘을 한 상자에 담는다.
export function PageBanner({ title, description, fox, art, badge }: PageBannerProps) {
  return (
    <header className="relative h-60 overflow-hidden bg-brand-navy text-white min-[1440px]:h-[16.7vw]">
      {art ? (
        <Image
          src={art}
          alt=""
          fill
          loading="eager"
          sizes="(min-width: 1440px) 104vw, 1488px"
          className="object-cover object-[69%_50%] md:object-[83%_50%] min-[880px]:object-right dark:brightness-75"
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
      <div className="relative mx-auto flex h-full max-w-5xl flex-col items-start justify-center gap-2 px-6">
        {badge && <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium">{badge}</span>}
        <h1 className="max-w-36 text-2xl font-bold break-keep md:max-w-none md:text-4xl">{title}</h1>
        <p className="max-w-36 text-sm break-keep text-brand-ice md:max-w-md md:text-base">{description}</p>
      </div>
    </header>
  );
}
