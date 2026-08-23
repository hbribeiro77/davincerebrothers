from fastapi.testclient import TestClient

from davincerebrothers_backend.main import app


def test_api_saude_retorna_ok() -> None:
    cliente = TestClient(app)
    r = cliente.get("/api/saude")
    assert r.status_code == 200
    corpo = r.json()
    assert corpo["ok"] is True
    assert "ffmpeg" in corpo
    assert corpo["senha_exigida"] is False
