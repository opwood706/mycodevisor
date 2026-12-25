"use client";

import { useEffect, useState } from "react";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { API_BASE_URL } from "@/lib/api";

// 백엔드 TitanicScores와 필드명이 같아야 한다.
type TitanicScores = {
  scores: { rank: number; name: string; accuracy: number }[];
};

export function TitanicScoreTable() {
  const [data, setData] = useState<TitanicScores | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API_BASE_URL}/titanic/scores`)
      .then((response) => {
        if (!response.ok) throw new Error("요청 실패");
        return response.json() as Promise<TitanicScores>;
      })
      .then(setData)
      .catch(() => setError("백엔드에서 데이터를 불러올 수 없습니다."));
  }, []);

  if (error) return <p role="alert" className="mt-4 text-xs text-red-500">{error}</p>;
  if (!data) return <p className="mt-4 text-xs text-neutral-500">모델을 평가하는 중...</p>;

  return (
    <Table className="mt-3 text-sm">
      <TableHeader>
        <TableRow>
          <TableHead className="w-12 text-xs">순위</TableHead>
          <TableHead className="text-xs">모델</TableHead>
          <TableHead className="w-16 text-right text-xs">정확도</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.scores.map(({ rank, name, accuracy }) => (
          <TableRow key={name} className={rank === 1 ? "font-bold" : undefined}>
            <TableCell>{rank}</TableCell>
            <TableCell>
              {name}
              <Progress
                value={accuracy * 100}
                aria-label={`${name} 정확도`}
                className="mt-1.5 h-2 bg-brand-ice *:data-[slot=progress-indicator]:bg-brand-blue dark:bg-brand-navy"
              />
            </TableCell>
            <TableCell className="text-right">{accuracy.toFixed(4)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
