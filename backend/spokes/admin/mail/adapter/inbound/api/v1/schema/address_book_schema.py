from pydantic import BaseModel


# 주소록 회원 한 명 (프론트 AddressBookMember 타입과 같아야 함)
class AddressBookMember(BaseModel):
    email: str


# GET /address-book 응답 (프론트 AddressBookResponse 타입과 같아야 함)
class AddressBookSchema(BaseModel):
    members: list[AddressBookMember]
