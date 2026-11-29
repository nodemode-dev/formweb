import json
import tomllib

import pytest

APP_URL = "http://127.0.0.1:8240/mcp"
MCP_HEADERS = {"accept": "application/json, text/event-stream", "content-type": "application/json"}
FILES = {"claude-code": ".mcp.json", "codex": ".codex/config.toml", "cursor": ".cursor/mcp.json"}


def entry_in(path):
    text = path.read_text(encoding="utf-8")
    servers = tomllib.loads(text)["mcp_servers"] if path.suffix == ".toml" else json.loads(text)["mcpServers"]
    return text, servers["formweb"]


@pytest.fixture()
def installed(monkeypatch, tmp_path):
    from app import clients

    monkeypatch.setattr(clients, "FROZEN", True)
    monkeypatch.setattr(clients, "AUTH_TOKEN", "", raising=False)
    monkeypatch.setattr(clients, "ROOT", tmp_path / "FormWeb")
    monkeypatch.setenv("HOME", str(tmp_path / "home"))
    monkeypatch.setenv("USERPROFILE", str(tmp_path / "home"))
    return clients


@pytest.mark.parametrize("client_id", ["claude-code", "codex", "cursor"])
def test_the_installed_app_writes_a_project_file_that_reaches_the_running_app_over_http(client, installed, tmp_path, client_id):
    answer = client.post(f"/api/agents/clients/{client_id}", json={})
    assert answer.status_code == 200 and answer.json()["status"] == "ready"
    _, entry = entry_in(tmp_path / "FormWeb" / FILES[client_id])
    assert entry["url"] == APP_URL and "command" not in entry and "headers" not in entry and "bearer_token_env_var" not in entry
    assert entry.get("type", "http") == "http"


@pytest.mark.parametrize("client_id", ["claude-code", "codex", "cursor"])
def test_with_a_bearer_token_set_the_installed_app_file_names_the_variable_and_never_the_token(client, installed, monkeypatch, tmp_path, client_id):
    monkeypatch.setattr(installed, "AUTH_TOKEN", "kept-out-of-files-7Qx", raising=False)
    assert client.post(f"/api/agents/clients/{client_id}", json={}).status_code == 200
    text, entry = entry_in(tmp_path / "FormWeb" / FILES[client_id])
    assert "kept-out-of-files-7Qx" not in text and entry["url"] == APP_URL
    named = {"claude-code": "Bearer ${FORMWEB_AUTH_TOKEN}", "cursor": "Bearer ${env:FORMWEB_AUTH_TOKEN}"}
    if client_id == "codex":
        assert entry["bearer_token_env_var"] == "FORMWEB_AUTH_TOKEN"
    else:
        assert entry["headers"] == {"Authorization": named[client_id]}


def test_the_installed_app_claude_file_starts_an_mcp_session_with_the_running_app(client, installed, tmp_path):
    assert client.post("/api/agents/clients/claude-code", json={}).status_code == 200
    _, entry = entry_in(tmp_path / "FormWeb" / ".mcp.json")
    body = {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "outside", "version": "1"}}}
    assert client.post("/api/agents", json={"enabled": True}).status_code == 200
    try:
        assert entry["url"] == str(client.base_url).rstrip("/") + "/mcp"
        answer = client.post(entry["url"], json=body, headers=MCP_HEADERS)
    finally:
        client.post("/api/agents", json={"enabled": False})
    assert answer.status_code == 200, answer.text
    assert answer.json()["result"]["serverInfo"]["name"] == "FormWeb"


def test_the_installed_app_adds_an_http_entry_to_the_antigravity_file_and_keeps_the_others(client, installed):
    path = installed.antigravity_file()
    path.parent.mkdir(parents=True)
    path.write_text(json.dumps({"mcpServers": {"other": {"command": "x"}}, "theme": "dark"}), encoding="utf-8")
    answer = client.post("/api/agents/clients/antigravity", json={})
    assert answer.status_code == 200 and answer.json()["status"] == "ready"
    assert json.loads(path.read_text(encoding="utf-8")) == {"mcpServers": {"other": {"command": "x"}, "formweb": {"serverUrl": APP_URL}}, "theme": "dark"}


def test_the_installed_app_points_its_own_antigravity_entry_from_an_earlier_port_at_this_one(client, installed):
    path = installed.antigravity_file()
    path.parent.mkdir(parents=True)
    path.write_text(json.dumps({"mcpServers": {"formweb": {"serverUrl": "http://127.0.0.1:8241/mcp"}}}), encoding="utf-8")
    card = next(item for item in client.get("/api/agents/clients").json()["clients"] if item["id"] == "antigravity")
    assert card["status"] == "changed" and "another port" in card["note"]
    assert client.post("/api/agents/clients/antigravity", json={}).json()["status"] == "ready"
    assert json.loads(path.read_text(encoding="utf-8"))["mcpServers"]["formweb"] == {"serverUrl": APP_URL}


def test_the_installed_app_leaves_alone_an_antigravity_entry_a_person_wrote(client, installed):
    path = installed.antigravity_file()
    path.parent.mkdir(parents=True)
    mine = {"serverUrl": "http://127.0.0.1:8241/mcp", "headers": {"X-Mine": "1"}}
    path.write_text(json.dumps({"mcpServers": {"formweb": mine}}), encoding="utf-8")
    assert client.post("/api/agents/clients/antigravity", json={}).json()["status"] == "changed"
    assert json.loads(path.read_text(encoding="utf-8"))["mcpServers"]["formweb"] == mine


def test_with_a_bearer_token_set_the_installed_app_writes_no_antigravity_entry(client, installed, monkeypatch):
    monkeypatch.setattr(installed, "AUTH_TOKEN", "kept-out-of-files-7Qx", raising=False)
    answer = client.post("/api/agents/clients/antigravity", json={})
    assert answer.status_code == 409 and "FORMWEB_AUTH_TOKEN" in answer.json()["detail"]
    assert not installed.antigravity_file().exists()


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


@pytest.mark.parametrize("port", [8240, 8241])
def test_with_a_bearer_token_set_the_installed_app_never_calls_a_tokenless_antigravity_entry_ready(client, installed, monkeypatch, port):
    monkeypatch.setattr(installed, "AUTH_TOKEN", "kept-out-of-files-7Qx", raising=False)
    path = installed.antigravity_file()
    path.parent.mkdir(parents=True)
    path.write_text(json.dumps({"mcpServers": {"formweb": {"serverUrl": f"http://127.0.0.1:{port}/mcp"}}}), encoding="utf-8")
    card = next(item for item in client.get("/api/agents/clients").json()["clients"] if item["id"] == "antigravity")
    assert card["status"] == "changed"
    assert "carries no token" in card["note"] and "Write points it" not in card["note"]
