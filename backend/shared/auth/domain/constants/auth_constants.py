SESSION_COOKIE = "access_token"
# HttpOnly라서 화면 코드는 토큰을 읽을 수 없다. 설정과 삭제에 같은 속성을 써야 한다.
SESSION_COOKIE_OPTIONS = {"httponly": True, "secure": True, "samesite": "lax", "path": "/"}

# Supabase 이메일 로그인 오류 코드 → 화면에 보여 줄 문구
LOGIN_ERROR_MESSAGES = {
    "invalid_credentials": "이메일 또는 비밀번호가 올바르지 않습니다.",
    "email_not_confirmed": "이메일 인증이 완료되지 않은 계정입니다.",
    "over_request_rate_limit": "로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.",
}

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
FRONTEND_CALLBACK_PATH = "/login/google"  # 로그인 결과를 처리하는 프론트 페이지
# 관리자(내 계정) 이메일 목록을 담은 환경 변수(쉼표로 구분). 비어 있으면 아무도 관리자가 아니다.
ADMIN_EMAILS_ENV = "ADMIN_EMAILS"
ADMIN_ONLY_MESSAGE = "관리자만 사용할 수 있습니다."
GOOGLE_ACCOUNT_NOT_ALLOWED_MESSAGE = "등록된 계정만 구글로 로그인할 수 있습니다."


class AuthConstants:
    def __init__(self):
        pass
