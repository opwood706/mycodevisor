"use client";

import { useEffect, useState } from "react";
import { fetchAddressBook, type AddressBookMember } from "@/lib/address-book";

type ListState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; members: AddressBookMember[] };

// 주소록 페이지의 회원 목록: 백엔드 /address-book이 돌려준 등록 회원 이메일을 그대로 보여 준다.
export function AddressBookList() {
  const [state, setState] = useState<ListState>({ kind: "loading" });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    fetchAddressBook(controller.signal)
      .then(({ members }) => {
        if (active) setState({ kind: "loaded", members });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: "error", message: error instanceof Error ? error.message : "주소록을 불러오지 못했습니다." });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  return (
    <section className="mt-6 max-w-2xl rounded-xl border p-5">
      <h2 className="font-bold">
        회원 목록
        {state.kind === "loaded" && <span className="ml-2 text-sm font-normal text-muted-foreground">{state.members.length}명</span>}
      </h2>
      {state.kind === "loading" && (
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          불러오는 중...
        </p>
      )}
      {state.kind === "error" && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {state.message}
        </p>
      )}
      {state.kind === "loaded" &&
        (state.members.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">등록된 회원이 없습니다.</p>
        ) : (
          <ul className="mt-3 divide-y text-sm">
            {state.members.map((member) => (
              <li key={member.email} className="py-2">
                {member.email}
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
