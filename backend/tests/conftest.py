import pytest


@pytest.fixture
def data_dir_tmp(tmp_path, monkeypatch):
    monkeypatch.setenv("DAVINCEREBROTHERS_DATA_DIR", str(tmp_path))
    return tmp_path
