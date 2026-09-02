from fastapi.testclient import TestClient

from davincerebrothers_backend.main import app
from davincerebrothers_backend.modulo_configuracao_diretorio_dados_davincerebrothers import (
    obter_diretorio_frontend_dist_davincerebrothers,
)


def test_api_saude_declara_senha_nao_exigida_por_padrao(monkeypatch) -> None:
    monkeypatch.delenv("DAVINCEREBROTHERS_SENHA_ACESSO", raising=False)
    cliente = TestClient(app)
    r = cliente.get("/api/saude")
    assert r.status_code == 200
    assert r.json()["senha_exigida"] is False


def test_api_saude_declara_senha_exigida_quando_env_setada(monkeypatch) -> None:
    monkeypatch.setenv("DAVINCEREBROTHERS_SENHA_ACESSO", "segredo-vps")
    cliente = TestClient(app)
    r = cliente.get("/api/saude")
    assert r.status_code == 200
    assert r.json()["ok"] is True
    assert r.json()["senha_exigida"] is True


def test_listar_projetos_sem_senha_env_continua_aberto(
    data_dir_tmp, monkeypatch
) -> None:
    monkeypatch.delenv("DAVINCEREBROTHERS_SENHA_ACESSO", raising=False)
    cliente = TestClient(app)
    r = cliente.get("/api/projetos")
    assert r.status_code == 200
    assert r.json()["projetos"] == []


def test_listar_projetos_com_senha_sem_cookie_retorna_401(
    data_dir_tmp, monkeypatch
) -> None:
    monkeypatch.setenv("DAVINCEREBROTHERS_SENHA_ACESSO", "segredo-vps")
    cliente = TestClient(app)
    r = cliente.get("/api/projetos")
    assert r.status_code == 401
    assert r.json()["detail"] == "Não autenticado."


def test_post_sessao_senha_errada_retorna_401(monkeypatch) -> None:
    monkeypatch.setenv("DAVINCEREBROTHERS_SENHA_ACESSO", "segredo-vps")
    cliente = TestClient(app)
    r = cliente.post("/api/sessao", json={"senha": "errada"})
    assert r.status_code == 401
    assert r.json()["detail"] == "Senha inválida."


def test_post_sessao_senha_certa_libera_api_com_cookie(
    data_dir_tmp, monkeypatch
) -> None:
    monkeypatch.setenv("DAVINCEREBROTHERS_SENHA_ACESSO", "segredo-vps")
    cliente = TestClient(app)
    login = cliente.post("/api/sessao", json={"senha": "segredo-vps"})
    assert login.status_code == 204
    assert "davincerebrothers_sessao" in login.cookies
    r = cliente.get("/api/projetos")
    assert r.status_code == 200
    assert r.json()["projetos"] == []


def test_delete_sessao_revoga_acesso(data_dir_tmp, monkeypatch) -> None:
    monkeypatch.setenv("DAVINCEREBROTHERS_SENHA_ACESSO", "segredo-vps")
    cliente = TestClient(app)
    cliente.post("/api/sessao", json={"senha": "segredo-vps"})
    saida = cliente.delete("/api/sessao")
    assert saida.status_code == 204
    r = cliente.get("/api/projetos")
    assert r.status_code == 401


def test_pagina_raiz_sem_cookie_redireciona_para_entrar(monkeypatch) -> None:
    monkeypatch.setenv("DAVINCEREBROTHERS_SENHA_ACESSO", "segredo-vps")
    cliente = TestClient(app)
    r = cliente.get("/", follow_redirects=False)
    assert r.status_code == 302
    assert r.headers["location"].endswith("/entrar")


def test_spa_sem_dist_responde_503_quando_autenticado(
    tmp_path, monkeypatch
) -> None:
    monkeypatch.delenv("DAVINCEREBROTHERS_SENHA_ACESSO", raising=False)
    monkeypatch.setattr(
        "davincerebrothers_backend.main.obter_diretorio_frontend_dist_davincerebrothers",
        lambda: tmp_path / "dist-inexistente",
    )
    cliente = TestClient(app)
    r = cliente.get("/")
    assert r.status_code == 503
    assert "npm run build" in r.text


def test_spa_serve_index_html_do_dist(tmp_path, monkeypatch) -> None:
    dist = tmp_path / "dist"
    dist.mkdir()
    (dist / "index.html").write_text("<html>davincerebrothers</html>", encoding="utf-8")
    monkeypatch.delenv("DAVINCEREBROTHERS_SENHA_ACESSO", raising=False)
    monkeypatch.setattr(
        "davincerebrothers_backend.main.obter_diretorio_frontend_dist_davincerebrothers",
        lambda: dist,
    )
    cliente = TestClient(app)
    r = cliente.get("/projetos/qualquer")
    assert r.status_code == 200
    assert "davincerebrothers" in r.text
    assert r.headers.get("cache-control") == "no-store"


def test_spa_nao_devolve_html_quando_asset_js_falta(tmp_path, monkeypatch) -> None:
    dist = tmp_path / "dist"
    dist.mkdir()
    (dist / "index.html").write_text("<html>davincerebrothers</html>", encoding="utf-8")
    monkeypatch.delenv("DAVINCEREBROTHERS_SENHA_ACESSO", raising=False)
    monkeypatch.setattr(
        "davincerebrothers_backend.main.obter_diretorio_frontend_dist_davincerebrothers",
        lambda: dist,
    )
    cliente = TestClient(app)
    r = cliente.get("/assets/index-antigo.js")
    assert r.status_code == 404
    assert "<html>davincerebrothers</html>" not in r.text


def test_spa_serve_css_com_mime_certo(tmp_path, monkeypatch) -> None:
    dist = tmp_path / "dist" / "assets"
    dist.mkdir(parents=True)
    (dist.parent / "index.html").write_text("<html></html>", encoding="utf-8")
    (dist / "app.css").write_text("h1{color:red}", encoding="utf-8")
    monkeypatch.delenv("DAVINCEREBROTHERS_SENHA_ACESSO", raising=False)
    monkeypatch.setattr(
        "davincerebrothers_backend.main.obter_diretorio_frontend_dist_davincerebrothers",
        lambda: dist.parent,
    )
    cliente = TestClient(app)
    r = cliente.get("/assets/app.css")
    assert r.status_code == 200
    assert "text/css" in (r.headers.get("content-type") or "")
    assert "h1{color:red}" in r.text


def test_diretorio_dist_respeita_env(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("DAVINCEREBROTHERS_FRONTEND_DIST", str(tmp_path))
    assert obter_diretorio_frontend_dist_davincerebrothers() == tmp_path
