import pytest

from davincerebrothers_backend.modulo_validar_url_video_youtube_importar_fonte_davincerebrothers import (
    ErroUrlVideoYoutubeDavincerebrothers,
    validar_e_normalizar_url_video_youtube_davincerebrothers,
)


def test_normaliza_watch_v_para_url_canonica() -> None:
    assert (
        validar_e_normalizar_url_video_youtube_davincerebrothers(
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
        )
        == "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
    )


def test_aceita_youtu_be_e_shorts() -> None:
    assert (
        validar_e_normalizar_url_video_youtube_davincerebrothers("https://youtu.be/dQw4w9WgXcQ")
        == "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
    )
    assert (
        validar_e_normalizar_url_video_youtube_davincerebrothers(
            "https://www.youtube.com/shorts/dQw4w9WgXcQ"
        )
        == "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
    )


def test_rejeita_playlist_sem_id_de_video() -> None:
    with pytest.raises(ErroUrlVideoYoutubeDavincerebrothers, match="playlist"):
        validar_e_normalizar_url_video_youtube_davincerebrothers(
            "https://www.youtube.com/playlist?list=PLxxxxxxxxxxxxxxxxxxxxxx"
        )


def test_rejeita_link_que_nao_e_youtube() -> None:
    with pytest.raises(ErroUrlVideoYoutubeDavincerebrothers):
        validar_e_normalizar_url_video_youtube_davincerebrothers("https://vimeo.com/123456")
