import { API_BASE_URL } from "@/lib/api";

// 백엔드 /address-book의 AddressBookMember, AddressBookSchema(admin/mail)와 필드명이 같아야 한다.
export type AddressBookMember = { email: string };
export type AddressBookResponse = { members: AddressBookMember[] };

type ErrorResponse = { detail?: string };

// GET /address-book (관리자 전용): 실패하면 백엔드가 준 문구로 예외를 던진다.
export async function fetchAddressBook(signal: AbortSignal): Promise<AddressBookResponse> {
  const response = await fetch(`${API_BASE_URL}/address-book`, { signal, cache: "no-store", credentials: "include" });
  if (!response.ok) {
    const payload: ErrorResponse = await response.json().catch(() => ({}));
    throw new Error(payload.detail || "주소록을 불러오지 못했습니다.");
  }
  return (await response.json()) as AddressBookResponse;
}
