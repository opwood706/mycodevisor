from cctv.model.cctv_model import CctvResponse


class CctvService:
    def get_cctv(self) -> CctvResponse:
        # TODO: 데이터 조회와 가공 로직 구현
        return CctvResponse(message="Cctv")
