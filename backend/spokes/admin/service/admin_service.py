from admin.model.admin_model import AdminResponse


class AdminService:
    def get_admin(self) -> AdminResponse:
        # TODO: 데이터 조회와 가공 로직 구현
        return AdminResponse(message="Admin")
