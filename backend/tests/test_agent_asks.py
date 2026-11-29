import pytest

from test_f2_f3_mcp import agents_on, call, payload  # noqa: F401


@pytest.fixture()
def agents_asking(client):
    assert client.post("/api/agents", json={"enabled": True}).status_code == 200
    previous = client.post("/api/approvals/settings", json={}).json()["agentDestructive"]
    client.post("/api/approvals/settings", json={"agentDestructive": True})
    yield
    client.post("/api/approvals/settings", json={"agentDestructive": previous})
    client.post("/api/agents", json={"enabled": False})


@pytest.fixture()
def asked(monkeypatch):
    from app.engine import EngineError
    from app.service import studio

    seen = []

    async def refuse(kind, subject, *args, **kwargs):
        seen.append(subject["tool"])
        raise EngineError("Declined.", 403)

    monkeypatch.setattr(studio.approvals, "wait", refuse)
    return seen


def test_replacing_the_whole_site_through_apply_commands_asks_first_like_edit_site(client, agents_asking, asked):
    state = client.get("/api/state").json()
    before = state["site"]
    replacement = {**before, "name": "Replaced by a batch"}
    result = call(client, "apply_commands", {"commands": [{"command": "site.replace", "params": {"site": replacement}}]})
    assert result.get("isError") and asked == ["apply_commands"]
    assert client.get("/api/state").json()["site"]["name"] == before["name"]
    result = call(client, "edit_site", {"command": "site.replace", "params": {"site": replacement}})
    assert result.get("isError") and asked == ["apply_commands", "edit_site"]


def test_an_ordinary_batch_does_not_ask(client, agents_asking, asked):
    result = call(client, "apply_commands", {"commands": [{"command": "token.set", "params": {"name": "asks-none", "value": "#123456"}}]})
    assert not result.get("isError") and asked == []


def test_the_formpublisher_tool_delivers_without_the_window_key(client, agents_on, monkeypatch):
    from app import handoff

    sent = []

    def receive(url, data, headers):
        sent.append(headers["Content-Type"])
        return {"site": "site-1", "revision": "rev-1"}

    monkeypatch.setattr(handoff, "_post", receive)
    result = call(client, "send_to_formpublisher", {})
    assert not result.get("isError"), result
    assert payload(result)["delivered"] == "live" and payload(result)["site"] == "site-1"
    assert sent == ["application/zip"]
