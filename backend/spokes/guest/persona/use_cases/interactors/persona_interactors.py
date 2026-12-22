from backend.spokes.guest.persona.adapter.inbound.api.v1.schema.persona_schema import PersonaSchema


class PersonaInteractors:
    def get_persona(self) -> PersonaSchema:
        # TODO: 데이터 조회와 가공 로직 구현
        return PersonaSchema(message="Persona")
