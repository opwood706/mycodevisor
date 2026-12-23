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
# 로그인할 수 있는 팀(public.users의 team 값). 관리자는 팀과 관계없이 로그인할 수 있다.
ALLOWED_TEAM = "3팀"
TEAM_ONLY_MESSAGE = "3팀으로 등록된 계정만 로그인할 수 있습니다."
GOOGLE_EMAIL_NOT_VERIFIED_MESSAGE = "구글 계정의 이메일을 확인할 수 없습니다."

# 이메일 인증번호 가입
SIGNUP_COOKIE = "signup_token"  # 번호 확인 뒤 비밀번호를 정할 때만 쓰는 토큰. 로그인 쿠키(SESSION_COOKIE)와 섞지 않는다.
SIGNUP_COOKIE_SECONDS = 600
# Supabase는 틀린 번호와 만료된 번호를 같은 오류(otp_expired)로 돌려준다. 이 쿠키가 남아 있으면 틀린 번호, 없으면 만료로 구분한다.
SIGNUP_CODE_SENT_COOKIE = "signup_code_sent"
SIGNUP_CODE_SECONDS = 600  # Supabase의 Email OTP expiration 설정(600초)과 같아야 한다.
SIGNUP_COOKIE_OPTIONS = {**SESSION_COOKIE_OPTIONS, "path": "/signup"}
SIGNUP_CODE_WAIT_SECONDS = 60  # Supabase가 같은 이메일에 다시 보내 주는 최소 간격
SIGNUP_EMAIL_PATTERN = r"[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}"
SIGNUP_CODE_PATTERN = r"[0-9]{6,10}"  # Supabase에서 정할 수 있는 인증번호 길이
PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_BYTES = 72  # Supabase의 비밀번호 최대 길이


class AuthConstants:
    def __init__(self):
        pass
