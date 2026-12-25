import { FileUpload } from "@/components/file-upload";
import { PageBanner } from "@/components/page-banner";

export default function FeatureWorkPage() {
  return (
    <div className="min-h-svh bg-background pt-19 pb-14">
      <PageBanner title="피처작업" description="피처를 작업할 데이터 파일을 올려 주세요." fox="working" />
      <div className="mx-auto max-w-5xl px-6 pt-8">
        <FileUpload />
      </div>
    </div>
  );
}
