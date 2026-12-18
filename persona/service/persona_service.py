from model.persona_model import PersonaResponse


class PersonaService:
    def get_persona(self) -> PersonaResponse:
        # TODO: 데이터 조회와 가공 로직 구현
        return PersonaResponse(message="Persona")
