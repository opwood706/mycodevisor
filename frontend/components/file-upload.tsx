"use client";

import { useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import { cn } from "cn";
import { FileText, Upload } from "lucide-react";
import { API_BASE_URL } from "@/lib/api";

// 백엔드 FeatureFile 모델과 같아야 한다.
type FeatureFile = { file_name: string; size_bytes: number };

type UploadItem = { name: string; size: number; status: "uploading" | "saved" | "failed"; message: string };

// 확장자마다 파일을 받는 백엔드 주소와 형식이 다르다.
const UPLOAD_TARGETS = [
  { extension: ".csv", path: "/features/files", contentType: "text/csv" },
  { extension: ".xls", path: "/features/files/xls", contentType: "application/vnd.ms-excel" },
  {
    extension: ".xlsx",
    path: "/features/files/xlsx",
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  },
] as const;

function findTarget(fileName: string) {
  return UPLOAD_TARGETS.find(({ extension }) => fileName.toLowerCase().endsWith(extension));
}

async function uploadFile(file: File): Promise<UploadItem> {
  const item = { name: file.name, size: file.size };
  const target = findTarget(file.name);
  if (!target) return { ...item, status: "failed", message: "지원하지 않는 파일입니다." };
  try {
    const response = await fetch(
      `${API_BASE_URL}${target.path}?file_name=${encodeURIComponent(file.name)}`,
      { method: "POST", headers: { "Content-Type": target.contentType }, body: file }
    );
    if (!response.ok) {
      const { detail }: { detail?: unknown } = await response.json().catch(() => ({}));
      return { ...item, status: "failed", message: typeof detail === "string" ? detail : "업로드 실패" };
    }
    const saved: FeatureFile = await response.json();
    return { name: saved.file_name, size: saved.size_bytes, status: "saved", message: "저장 완료" };
  } catch {
    return { ...item, status: "failed", message: "백엔드에 연결할 수 없습니다." };
  }
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function FileUpload() {
  const [items, setItems] = useState<UploadItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addFiles(selected: File[]) {
    const dataFiles = selected.filter(({ name }) => findTarget(name));
    setError(dataFiles.length < selected.length ? "CSV, XLS, XLSX 파일만 올릴 수 있습니다." : null);
    // 같은 이름의 파일을 다시 올리면 새 파일로 바꾼다.
    setItems((prev) => [
      ...prev.filter(({ name }) => !dataFiles.some((file) => file.name === name)),
      ...dataFiles.map(({ name, size }) => ({ name, size, status: "uploading" as const, message: "업로드 중..." })),
    ]);
    dataFiles.forEach((file) => {
      void uploadFile(file).then((result) =>
        setItems((prev) => prev.map((item) => (item.name === file.name ? result : item)))
      );
    });
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    addFiles(Array.from(event.target.files ?? []));
    event.target.value = ""; // 같은 파일도 다시 고를 수 있게 비운다.
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    addFiles(Array.from(event.dataTransfer.files));
  }

  return (
    <section aria-label="파일 업로드" className="mt-4">
      <label
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "flex cursor-pointer flex-col items-center gap-2 rounded-md border-2 border-dashed border-neutral-300 bg-neutral-50 px-4 py-12 text-center transition-colors hover:border-emerald-400 has-focus-visible:border-emerald-400 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
          dragging && "border-emerald-400 bg-emerald-50"
        )}
      >
        <Upload className="size-8 text-neutral-400" aria-hidden="true" />
        <span className="text-sm font-semibold">파일을 끌어다 놓거나 클릭해서 선택하세요</span>
        <span className="text-xs text-neutral-500">파일 · 10MB 이하 · 여러 개 선택 가능 · 놓으면 바로 저장됩니다</span>
        <input type="file" accept=".csv,.xls,.xlsx" multiple onChange={handleChange} className="sr-only" />
      </label>

      {error && (
        <p role="alert" className="mt-2 text-xs text-red-500">
          {error}
        </p>
      )}

      {items.length > 0 && (
        <ul aria-label="업로드한 파일" className="mt-4 flex flex-col gap-2">
          {items.map(({ name, size, status, message }) => (
            <li key={name} className="flex items-center gap-3 rounded-md border border-neutral-200 px-3 py-2">
              <FileText className="size-5 shrink-0 text-emerald-600" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
              <span className="text-xs text-neutral-500">{formatSize(size)}</span>
              <span
                className={cn(
                  "text-xs font-medium",
                  status === "uploading" && "text-neutral-500",
                  status === "saved" && "text-emerald-600",
                  status === "failed" && "text-red-500"
                )}
              >
                {message}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
