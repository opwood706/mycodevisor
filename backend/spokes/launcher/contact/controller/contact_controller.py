from fastapi import APIRouter, HTTPException

from backend.spokes.launcher.contact.model.contact_model import ContactModel, ContactResult
from backend.spokes.launcher.contact.service.contact_service import ContactError, ContactService

router = APIRouter(prefix="/contact")


@router.post("", response_model=ContactResult) # 메일 보내기 양식을 dowadream@najomdowa.com으로 보냄
def send_contact(contact: ContactModel):
    try:
        return ContactService().send(contact)
    except ContactError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail)
