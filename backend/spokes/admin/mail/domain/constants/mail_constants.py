# 문의 메일을 받는 주소
RECIPIENT = "dowadream@najomdowa.com"
# 이미지 또는 PDF/TXT/DOC/HWP만 받는다. 확장자: MIME 형식
ALLOWED_TYPES = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
    ".txt": "text/plain",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".hwp": "application/x-hwp",
    ".hwpx": "application/haansofthwpx",
}
# Vercel 함수의 요청 본문 한도(4.5MB)를 넘지 않도록 base64로 늘어나기 전 기준 3MB로 제한한다.
MAX_TOTAL_BYTES = 3 * 1024 * 1024
# 주소에 줄바꿈 등이 들어가 메일 헤더를 바꾸지 못하도록 단순한 형식만 허용한다.
EMAIL_PATTERN = r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$"


class MailConstants:
    def __init__(self):
        pass
