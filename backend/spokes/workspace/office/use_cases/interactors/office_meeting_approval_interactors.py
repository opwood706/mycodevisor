from backend.spokes.workspace.office.domain.entities.office_staff_error import OfficeStaffError
from backend.spokes.workspace.office.use_cases.ports.output.office_repository_port import OfficeRepositoryPort


class OfficeMeetingApprovalInteractors:
    """Lets the admin choose which accounts may enter 제1회의실. Both methods return the full, updated list.

    An account appears here once it has chosen a staff member, and is identified by that staff member's agent_id,
    so user ids never leave the backend.
    """

    def __init__(self, repository: OfficeRepositoryPort):
        self.repository = repository

    def list_approvals(self) -> dict:
        approved_ids = self.repository.list_approved_ids()
        return {
            "members": [
                {"agent_id": row["agent_id"], "display_name": row["display_name"], "is_approved": row["user_id"] in approved_ids}
                for row in self.repository.list_members()
            ]
        }

    def set_approval(self, agent_id: str, is_approved: bool) -> dict:
        """Approve the account using this staff member, or take its approval back."""
        user_id = next((row["user_id"] for row in self.repository.list_members() if row["agent_id"] == agent_id), None)
        if user_id is None:
            raise OfficeStaffError(404, "이 직원을 사용하는 팀원이 없습니다. 목록을 다시 확인해 주세요.")
        if is_approved:
            self.repository.approve_member(user_id)
        else:
            self.repository.revoke_member(user_id)
        return self.list_approvals()
