import { FileUpload } from "@/components/file-upload";

export default function FeatureWorkPage() {
  return (
    <div className="min-h-svh bg-background px-6 pt-19 pb-5">
      <div className="mx-auto w-full max-w-[830px] border border-neutral-200 bg-white p-4 text-neutral-900">
        <h1 className="text-lg font-bold">피처작업</h1>
        <p className="mt-1 text-xs text-neutral-500">피처를 작업할 데이터 파일을 올려 주세요.</p>

        <FileUpload />
      </div>
    </div>
  );
}
