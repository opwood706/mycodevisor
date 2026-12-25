"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { API_BASE_URL } from "@/lib/api";

// 백엔드 TitanicPassenger와 필드명이 같아야 한다.
type TitanicPassenger = {
  passenger_id: number;
  survived: number;
  pclass: number;
  name: string;
  gender: string;
  age: number | null;
  sib_sp: number;
  parch: number;
  ticket: string;
  fare: number | null;
  cabin: string | null;
  embarked: string | null;
};

type TitanicPassengerPage = {
  total_count: number;
  page: number;
  page_count: number;
  passengers: TitanicPassenger[];
};

const COLUMNS: { key: keyof TitanicPassenger; label: string }[] = [
  { key: "passenger_id", label: "승객 번호(PassengerId)" },
  { key: "survived", label: "생존 여부(Survived)" },
  { key: "pclass", label: "객실 등급(Pclass)" },
  { key: "name", label: "이름(Name)" },
  { key: "gender", label: "성별(Sex)" },
  { key: "age", label: "나이(Age)" },
  { key: "sib_sp", label: "형제자매·배우자 수(SibSp)" },
  { key: "parch", label: "부모·자녀 수(Parch)" },
  { key: "ticket", label: "티켓 번호(Ticket)" },
  { key: "fare", label: "요금(Fare)" },
  { key: "cabin", label: "객실 번호(Cabin)" },
  { key: "embarked", label: "탑승 항구(Embarked)" },
];

const SEARCH_DELAY_MS = 300;

export function TitanicPassengerTable() {
  const [filter, setFilter] = useState({ page: 1, column: "all", search: "", missing_only: false });
  const [data, setData] = useState<TitanicPassengerPage | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      page: String(filter.page),
      column: filter.column,
      search: filter.search,
      missing_only: String(filter.missing_only),
    });
    // 글자를 입력할 때마다 요청하지 않도록 잠시 기다린다.
    const timer = setTimeout(() => {
      fetch(`${API_BASE_URL}/titanic/train/passengers?${params}`, { signal: controller.signal })
        .then((response) => {
          if (!response.ok) throw new Error("요청 실패");
          return response.json() as Promise<TitanicPassengerPage>;
        })
        .then((page) => {
          setData(page);
          setError(null);
        })
        .catch(() => {
          if (!controller.signal.aborted) setError("백엔드에서 데이터를 불러올 수 없습니다.");
        });
    }, filter.search ? SEARCH_DELAY_MS : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filter]);

  // 조건이 바뀌면 첫 페이지부터 다시 본다.
  const changeFilter = (changes: Partial<typeof filter>) =>
    setFilter((prev) => ({ ...prev, page: 1, ...changes }));

  return (
    <div className="mt-2 rounded-3xl border bg-card p-5 shadow-lg shadow-brand-indigo/10 md:p-8">
      <h3 className="text-lg font-bold">train.csv 원본</h3>

      <div className="mt-3 flex gap-2">
        <NativeSelect
          aria-label="검색할 열"
          value={filter.column}
          onChange={(event) => changeFilter({ column: event.target.value })}
          className="w-32 shrink-0 *:data-[slot=native-select]:text-xs"
        >
          <NativeSelectOption value="all">전체 열</NativeSelectOption>
          {COLUMNS.map(({ key, label }) => (
            <NativeSelectOption key={key} value={key}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Input
          type="search"
          aria-label="검색어"
          placeholder="검색어 입력"
          maxLength={100}
          value={filter.search}
          onChange={(event) => changeFilter({ search: event.target.value })}
          className="text-xs"
        />
        <Button
          type="button"
          variant={filter.missing_only ? "default" : "outline"}
          aria-pressed={filter.missing_only}
          onClick={() => changeFilter({ missing_only: !filter.missing_only })}
          className="text-xs"
        >
          결측만
        </Button>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-xs text-red-500">
          {error}
        </p>
      )}
      {!error && !data && <p className="mt-3 text-xs text-neutral-500">불러오는 중...</p>}
      {!error && data && (
        <>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs">
            <p>
              {data.total_count}명 · {data.page} / {data.page_count} 페이지
            </p>
            <p className="hidden text-[11px] text-neutral-500 sm:block">↔ 좌우로 스크롤해 모든 열을 확인하세요.</p>
            <div className="flex gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={data.page <= 1}
                onClick={() => changeFilter({ page: data.page - 1 })}
              >
                이전
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={data.page >= data.page_count}
                onClick={() => changeFilter({ page: data.page + 1 })}
              >
                다음
              </Button>
            </div>
          </div>

          <div className="mt-2 overflow-hidden rounded-xl border border-neutral-200">
            <Table className="text-xs">
              <TableHeader className="bg-brand-ice dark:bg-brand-indigo">
                <TableRow>
                  {COLUMNS.map(({ key, label }) => (
                    <TableHead key={key} className="text-xs font-bold">
                      {label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.passengers.map((passenger) => (
                  <TableRow key={passenger.passenger_id}>
                    {COLUMNS.map(({ key }) => (
                      <TableCell key={key} className={key === "name" ? "min-w-40 whitespace-normal" : undefined}>
                        {passenger[key] ?? <span className="text-neutral-400">결측</span>}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
                {data.passengers.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={COLUMNS.length} className="py-6 text-neutral-500">
                      조건에 맞는 승객이 없습니다.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}
