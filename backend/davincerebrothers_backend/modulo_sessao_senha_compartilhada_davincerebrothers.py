from __future__ import annotations

import hashlib
import hmac
import os
import time

NOME_COOKIE_SESSAO_DAVINCEREBROTHERS = "davincerebrothers_sessao"
NOME_ENV_SENHA_ACESSO_DAVINCEREBROTHERS = "DAVINCEREBROTHERS_SENHA_ACESSO"
NOME_ENV_COOKIE_SECURE_DAVINCEREBROTHERS = "DAVINCEREBROTHERS_COOKIE_SECURE"
VALIDADE_SESSAO_SEGUNDOS_DAVINCEREBROTHERS = 7 * 24 * 60 * 60


def obter_senha_acesso_configurada_davincerebrothers() -> str:
    return (os.environ.get(NOME_ENV_SENHA_ACESSO_DAVINCEREBROTHERS) or "").strip()


def senha_acesso_esta_exigida_davincerebrothers() -> bool:
    return bool(obter_senha_acesso_configurada_davincerebrothers())


def cookie_sessao_deve_ser_secure_davincerebrothers() -> bool:
    return (os.environ.get(NOME_ENV_COOKIE_SECURE_DAVINCEREBROTHERS) or "").strip() == "1"


def senha_bate_com_configurada_davincerebrothers(senha: str) -> bool:
    configurada = obter_senha_acesso_configurada_davincerebrothers()
    if not configurada:
        return False
    return hmac.compare_digest(configurada.encode("utf-8"), (senha or "").encode("utf-8"))


def _chave_hmac_sessao_davincerebrothers() -> bytes:
    return hashlib.sha256(obter_senha_acesso_configurada_davincerebrothers().encode("utf-8")).digest()


def emitir_valor_cookie_sessao_davincerebrothers(*, agora: float | None = None) -> str:
    expira = int((agora if agora is not None else time.time()) + VALIDADE_SESSAO_SEGUNDOS_DAVINCEREBROTHERS)
    mensagem = str(expira).encode("ascii")
    assinatura = hmac.new(_chave_hmac_sessao_davincerebrothers(), mensagem, hashlib.sha256).hexdigest()
    return f"{expira}.{assinatura}"


def valor_cookie_sessao_e_valido_davincerebrothers(valor: str | None, *, agora: float | None = None) -> bool:
    if not valor or "." not in valor or not senha_acesso_esta_exigida_davincerebrothers():
        return False
    expira_texto, assinatura = valor.split(".", 1)
    try:
        expira = int(expira_texto)
    except ValueError:
        return False
    momento = agora if agora is not None else time.time()
    if expira < momento:
        return False
    esperado = hmac.new(
        _chave_hmac_sessao_davincerebrothers(),
        expira_texto.encode("ascii"),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(esperado, assinatura)


def caminho_esta_liberado_sem_sessao_davincerebrothers(metodo: str, caminho: str) -> bool:
    if caminho == "/api/saude":
        return True
    if caminho == "/api/sessao" and metodo in {"POST", "DELETE"}:
        return True
    if caminho == "/entrar":
        return True
    if caminho.startswith("/assets/"):
        return True
    if caminho in {"/favicon.ico", "/vite.svg"}:
        return True
    return False
