import pytest


@pytest.mark.parametrize("client_id", ["claude-code", "codex", "cursor", "antigravity"])
def test_the_installed_app_writes_no_client_file_that_starts_a_launcher_it_does_not_ship(client, monkeypatch, tmp_path, client_id):
    from app import clients

    monkeypatch.setattr(clients, "FROZEN", True)
    monkeypatch.setattr(clients, "ROOT", tmp_path)
    answer = client.post(f"/api/agents/clients/{client_id}", json={})
    assert answer.status_code == 409 and "installed app" in answer.json()["detail"]
    assert list(tmp_path.iterdir()) == [] and not clients.antigravity_file().exists()


def test_the_codex_file_on_windows_starts_the_windows_launcher_without_a_unix_shell(monkeypatch, tmp_path):
    import tomllib

    from app import clients

    monkeypatch.setattr(clients, "ROOT", tmp_path / "Form Web")
    entry = tomllib.loads(clients.content("codex", "nt"))["mcp_servers"]["formweb"]
    assert entry["command"] == str(tmp_path / "Form Web" / "formweb.bat") and entry["args"] == ["mcp"]
    assert clients.content("codex", "posix") == clients.CLIENTS["codex"]["content"]


def test_the_installed_app_accepts_only_its_own_window_origin_by_default():
    from app import config

    assert config.default_origins(True, 8241) == ("http://localhost:8241", "http://127.0.0.1:8241")
    assert "http://localhost:5240" in config.default_origins(False, 8240) and "http://127.0.0.1:8240" in config.default_origins(False, 8240)


def test_the_codex_file_on_windows_keeps_any_folder_name_readable(monkeypatch, tmp_path):
    import tomllib

    from app import clients

    folder = tmp_path / "Sites \U0001f3a8 \"draft\" \\ café"
    monkeypatch.setattr(clients, "ROOT", folder)
    assert tomllib.loads(clients.content("codex", "nt"))["mcp_servers"]["formweb"]["command"] == str(folder / "formweb.bat")
