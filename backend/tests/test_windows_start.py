import pytest

SHIM = (
    '@ECHO off\r\nGOTO start\r\n:find_dp0\r\nSET dp0=%~dp0\r\nEXIT /b\r\n:start\r\nSETLOCAL\r\nCALL :find_dp0\r\n\r\n'
    'IF EXIST "%dp0%\\node.exe" (\r\n  SET "_prog=%dp0%\\node.exe"\r\n) ELSE (\r\n  SET "_prog=node"\r\n  SET PATHEXT=%PATHEXT:;.JS;=;%\r\n)\r\n\r\n'
    'endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\@scope\\tool\\cli.js" %*\r\n'
)


@pytest.fixture()
def npm_folder(tmp_path):
    folder = tmp_path / "npm"
    (folder / "node_modules" / "@scope" / "tool").mkdir(parents=True)
    (folder / "node_modules" / "@scope" / "tool" / "cli.js").write_text("")
    (folder / "tool.cmd").write_text(SHIM)
    return folder


def test_an_npm_shim_is_started_through_node_without_the_command_interpreter(npm_folder):
    from app import windows_start

    (npm_folder / "node.exe").write_text("")
    words = windows_start.start_words([str(npm_folder / "tool.cmd"), "--", "a prompt with 50% & \"quotes\"\nand a second line"], platform="win32")
    assert words == [str(npm_folder / "node.exe"), str(npm_folder / "node_modules" / "@scope" / "tool" / "cli.js"), "--", "a prompt with 50% & \"quotes\"\nand a second line"]


def test_a_shim_without_node_beside_it_uses_node_from_the_path(npm_folder, tmp_path):
    from app import windows_start

    elsewhere = tmp_path / "node-home"
    elsewhere.mkdir()
    words = windows_start.start_words([str(npm_folder / "tool.cmd"), "--version"], platform="win32", node=lambda: str(elsewhere / "node.exe"))
    assert words[0] == str(elsewhere / "node.exe") and words[2:] == ["--version"]


def test_a_shim_naming_a_script_outside_its_folder_is_not_followed(npm_folder):
    from app import windows_start

    (npm_folder / "tool.cmd").write_text(SHIM.replace("node_modules\\@scope\\tool\\cli.js", "..\\other\\cli.js"))
    assert windows_start.shim_target(npm_folder / "tool.cmd", lambda: "node.exe") is None


@pytest.mark.parametrize("word", ["line\nbreak", "tab\there", "bell\x07", "del\x7f", "50%", "%PATH%", "a&b", "a|b", "a>b", "a<b", "a^b", "(a)", "a!b", 'say "hi & bye'])
def test_words_the_command_interpreter_would_read_are_refused(tmp_path, word):
    from app import windows_start
    from app.engine import EngineError

    batch = tmp_path / "tool.cmd"
    batch.write_text("@echo off\r\n")
    with pytest.raises(EngineError):
        windows_start.start_words([str(batch), word], platform="win32")


@pytest.mark.parametrize("word", ["plain", "--version", "with a space & an ampersand (quoted)", 'mcp_servers.formweb_tab.url="http://127.0.0.1:8240/mcp"'])
def test_safe_or_quoted_words_go_through_the_command_interpreter(tmp_path, word):
    from app import windows_start

    batch = tmp_path / "tool.cmd"
    batch.write_text("@echo off\r\n")
    words = windows_start.start_words([str(batch), word], platform="win32")
    assert words[-2:] == [str(batch), word] and words[1] == "/c"


def test_a_program_path_the_command_interpreter_would_split_is_refused(tmp_path):
    from app import windows_start
    from app.engine import EngineError

    folder = tmp_path / "R&D"
    folder.mkdir()
    (folder / "tool.cmd").write_text("@echo off\r\n")
    with pytest.raises(EngineError):
        windows_start.start_words([str(folder / "tool.cmd"), "--version"], platform="win32")
    assert windows_start.startable(str(folder / "tool.cmd"), platform="win32") is False
    assert windows_start.startable(str(folder / "tool.cmd"), platform="darwin") is True


def test_other_systems_and_programs_start_as_before(tmp_path):
    from app import agent_lookup, windows_start

    words = ["/opt/tool", "--", "50% & more\nlines"]
    assert windows_start.start_words(words, platform="darwin") == agent_lookup.start_argv(words, platform="darwin")
    assert windows_start.start_words(["C:\\tools\\tool.exe", "50% & more"], platform="win32") == ["C:\\tools\\tool.exe", "50% & more"]
