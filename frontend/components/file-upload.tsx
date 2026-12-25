"use client";

import { useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import { cn } from "cn";
import { FileText, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { API_BASE_URL } from "@/lib/api";

// 백엔드 FeatureFile 모델과 같아야 한다.
type FeatureFile = { file_name: string; size_bytes: number };

// 백엔드 FeatureFilePreview 모델과 같아야 한다.
type FeatureFilePreview = {
  file_name: string;
  row_count: number;
  column_count: number;
  columns: string[];
  rows: string[][];
};

type UploadItem = {
  file: File;
  status: "reading" | "ready" | "uploading" | "saved" | "failed";
  message: string;
  preview: FeatureFilePreview | null;
};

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

// 파일 하나를 백엔드로 보낸다. 실패하면 화면에 보여줄 문구를 error로 돌려준다.
async function postFile<T>(
  path: string,
  contentType: string,
  file: File
): Promise<{ data: T; error: null } | { data: null; error: string }> {
  try {
    const response = await fetch(`${API_BASE_URL}${path}?file_name=${encodeURIComponent(file.name)}`, {
      method: "POST",
      headers: { "Content-Type": contentType },
      credentials: "include", // 미리보기와 저장은 로그인이 필요하므로 세션 쿠키를 보낸다.
      body: file,
    });
    if (!response.ok) {
      const { detail }: { detail?: unknown } = await response.json().catch(() => ({}));
      return { data: null, error: typeof detail === "string" ? detail : "요청을 처리하지 못했습니다." };
    }
    return { data: (await response.json()) as T, error: null };
  } catch {
    return { data: null, error: "백엔드에 연결할 수 없습니다." };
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

  // 미리보기를 읽은 파일만 올린다. 저장에 실패한 파일은 버튼을 다시 눌러 재시도할 수 있다.
  const uploadable = items.filter(({ preview, status }) => preview && (status === "ready" || status === "failed"));
  const uploading = items.some(({ status }) => status === "uploading");

  function updateItem(file: File, changes: Partial<UploadItem>) {
    setItems((prev) => prev.map((item) => (item.file === file ? { ...item, ...changes } : item)));
  }

  async function previewFile(file: File) {
    const { data, error } = await postFile<FeatureFilePreview>(
      "/features/files/preview",
      "application/octet-stream",
      file
    );
    updateItem(
      file,
      data
        ? { status: "ready", message: "업로드 대기", preview: data }
        : { status: "failed", message: error }
    );
  }

  async function uploadFile(file: File) {
    const target = findTarget(file.name);
    if (!target) return;
    updateItem(file, { status: "uploading", message: "업로드 중..." });
    const { data, error } = await postFile<FeatureFile>(target.path, target.contentType, file);
    updateItem(file, data ? { status: "saved", message: "저장 완료" } : { status: "failed", message: error });
  }

  function addFiles(selected: File[]) {
    if (uploading) return;
    const dataFiles = selected.filter(({ name }) => findTarget(name));
    setError(dataFiles.length < selected.length ? "CSV, XLS, XLSX 파일만 올릴 수 있습니다." : null);
    // 같은 이름의 파일을 다시 넣으면 새 파일로 바꾼다.
    setItems((prev) => [
      ...prev.filter(({ file }) => !dataFiles.some(({ name }) => name === file.name)),
      ...dataFiles.map((file) => ({ file, status: "reading" as const, message: "읽는 중...", preview: null })),
    ]);
    dataFiles.forEach((file) => void previewFile(file));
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
    <section aria-label="파일 업로드">
      <label
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "flex cursor-pointer flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-brand-sky bg-brand-ice/50 px-4 py-14 text-center break-keep transition-colors hover:border-brand-blue has-focus-visible:border-brand-blue dark:border-brand-indigo dark:bg-brand-navy has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
          dragging && "border-brand-blue bg-brand-ice dark:border-brand-glow dark:bg-brand-indigo"
        )}
      >
        <span className="flex size-16 items-center justify-center rounded-full bg-brand-blue text-white">
          <Upload className="size-7" aria-hidden="true" />
        </span>
        <span className="text-base font-bold">파일을 끌어다 놓거나 클릭해서 선택하세요</span>
        <span className="text-sm text-muted-foreground">파일 · 10MB 이하 · 여러 개 선택 가능 · 업로드 버튼을 누르면 저장됩니다</span>
        <input type="file" accept=".csv,.xls,.xlsx" multiple disabled={uploading} onChange={handleChange} className="sr-only" />
      </label>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-500">
          {error}
        </p>
      )}

      <div className="mt-4 flex justify-end">
        <Button
          type="button"
          disabled={uploading || uploadable.length === 0}
          onClick={() => uploadable.forEach(({ file }) => void uploadFile(file))}
          className="h-11 rounded-xl bg-brand-blue px-6 font-bold text-white hover:bg-blue-700"
        >
          {uploading ? "업로드 중..." : "업로드"}
        </Button>
      </div>

      {items.length > 0 && (
        <section aria-label="업로드 결과" className="mt-6 rounded-3xl border bg-card p-5 shadow-lg shadow-brand-indigo/10 md:p-8">
          <h2 className="text-lg font-bold">업로드 결과</h2>
          <ul className="mt-3 flex flex-col gap-6">
            {items.map(({ file, status, message, preview }) => (
              <li key={file.name}>
                <div className="flex items-center gap-2 text-sm">
                  <FileText className="size-4 shrink-0 text-brand-blue dark:text-brand-glow" aria-hidden="true" />
                  <span className="min-w-0 truncate font-semibold">{file.name}</span>
                  <span className="shrink-0 text-neutral-500">
                    {preview && `· ${preview.row_count}행 · ${preview.column_count}열 `}· {formatSize(file.size)}
                  </span>
                  <span
                    role="status"
                    className={cn(
                      "ml-auto shrink-0 font-medium text-neutral-500",
                      status === "saved" && "text-emerald-600 dark:text-emerald-400",
                      status === "failed" && "text-red-500"
                    )}
                  >
                    {message}
                  </span>
                </div>
                {preview && (
                  // 표 머리글을 고정하려면 스크롤을 이 상자 하나에서만 해야 한다.
                  <div
                    tabIndex={0}
                    role="region"
                    aria-label={`${file.name} 미리보기`}
                    className="mt-2 max-h-96 overflow-auto rounded-xl border border-neutral-200 *:data-[slot=table-container]:overflow-x-visible"
                  >
                    <Table className="text-xs">
                      <TableHeader className="sticky top-0 bg-brand-ice dark:bg-brand-indigo">
                        <TableRow>
                          {preview.columns.map((column, index) => (
                            <TableHead key={index} className="text-xs font-semibold">
                              {column}
                            </TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {preview.rows.map((row, rowIndex) => (
                          <TableRow key={rowIndex}>
                            {row.map((value, index) => (
                              <TableCell key={index}>{value}</TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-neutral-500">앞 20행만 보여줍니다. 엑셀은 첫 번째 시트를 읽습니다.</p>
        </section>
      )}
    </section>
  );
}
