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
