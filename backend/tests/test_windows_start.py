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


RESERVED_WORDS = [
    "line\nbreak", "tab\there", "bell\x07", "nul\x00", "esc\x1b", "del\x7f", "50%", "%PATH%", "a&b", "a|b", "a>b", "a<b", "a^b", "(a)", "a!b",
    'say "hi', 'say "hi & bye"', "with a space & an ampersand (quoted)", '"quoted & spaced"', "no-spaces&here", 'key="value"',
]


@pytest.mark.parametrize("word", RESERVED_WORDS)
def test_reserved_characters_are_refused_through_the_command_interpreter_quoted_or_not(tmp_path, word):
    from app import windows_start
    from app.engine import EngineError

    batch = tmp_path / "tool.cmd"
    batch.write_text("@echo off\r\n")
    with pytest.raises(EngineError) as raised:
        windows_start.start_words([str(batch), word], platform="win32")
    assert "standard input or a file" in str(raised.value)
    assert windows_start.cmd_safe([str(batch), word]) is False


@pytest.mark.parametrize("word", ["plain", "--version", "a prompt with spaces", "", "key=value", "C:\\work\\site", "user@example.org"])
def test_plain_words_go_through_the_command_interpreter(tmp_path, word):
    from app import windows_start

    batch = tmp_path / "tool.cmd"
    batch.write_text("@echo off\r\n")
    words = windows_start.start_words([str(batch), word], platform="win32")
    assert words[-2:] == [str(batch), word] and words[1] == "/c"


def test_the_command_interpreter_comes_from_comspec_in_a_fake_environment():
    from app import agent_lookup, windows_start

    env = {"COMSPEC": "C:\\Windows\\System32\\cmd.exe"}
    assert windows_start.cmd_safe(["C:\\tools\\tool.bat", "--version"]) is True
    assert agent_lookup.start_argv(["C:\\tools\\tool.bat", "--version"], env=env, platform="win32") == ["C:\\Windows\\System32\\cmd.exe", "/c", "C:\\tools\\tool.bat", "--version"]


def test_a_quoted_program_path_may_not_be_followed_by_a_quoted_word():
    from app import windows_start

    program = "C:\\Program Files\\tool\\tool.cmd"
    assert windows_start.cmd_safe([program, "--version"]) is True
    assert windows_start.cmd_safe([program, "two words"]) is False
    assert windows_start.cmd_safe([program, ""]) is False
    assert windows_start.cmd_safe(["C:\\tools\\tool.cmd", "two words", ""]) is True


@pytest.mark.parametrize("program", ["C:\\Program Files (x86)\\tool\\tool.cmd", "C:\\Program Files\\@scope\\tool.cmd", "C:\\tools\\50%\\tool.cmd", "C:\\tools\\a!b\\tool.cmd"])
def test_program_paths_the_command_interpreter_would_change_are_refused(program):
    from app import windows_start
    from app.engine import EngineError

    assert windows_start.startable(program, platform="win32") is False
    with pytest.raises(EngineError):
        windows_start.start_words([program, "--version"], platform="win32")


def test_an_npm_shim_skips_the_word_checks_because_no_interpreter_reads_the_line(npm_folder):
    from app import windows_start

    (npm_folder / "node.exe").write_text("")
    for word in RESERVED_WORDS:
        words = windows_start.start_words([str(npm_folder / "tool.cmd"), word], platform="win32")
        assert words[0] == str(npm_folder / "node.exe") and words[-1] == word and "/c" not in words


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


def test_a_shim_whose_node_is_itself_a_batch_file_goes_through_the_checks(npm_folder):
    from app import windows_start
    from app.engine import EngineError

    shim = str(npm_folder / "tool.cmd")
    assert windows_start.shim_target(shim, lambda: str(npm_folder / "nodist" / "node.cmd")) is None
    with pytest.raises(EngineError):
        windows_start.start_words([shim, "a&b"], platform="win32", node=lambda: str(npm_folder / "nodist" / "node.cmd"))


def test_a_shim_for_a_native_program_starts_that_program(tmp_path):
    from app import windows_start

    folder = tmp_path / "npm"
    (folder / "node_modules" / "tool" / "bin").mkdir(parents=True)
    (folder / "node_modules" / "tool" / "bin" / "tool.exe").write_text("")
    (folder / "tool.cmd").write_text('@ECHO off\r\n"%dp0%\\node_modules\\tool\\bin\\tool.exe"   %*\r\n')
    words = windows_start.start_words([str(folder / "tool.cmd"), "50% & more"], platform="win32")
    assert words == [str(folder / "node_modules" / "tool" / "bin" / "tool.exe"), "50% & more"]


def test_a_shim_that_runs_its_script_with_another_program_is_not_followed(npm_folder):
    from app import windows_start

    (npm_folder / "tool.cmd").write_text(SHIM.replace("node.exe", "sh.exe").replace('"_prog=node"', '"_prog=sh"'))
    assert windows_start.shim_target(npm_folder / "tool.cmd", lambda: "node.exe") is None


@pytest.mark.parametrize("name", ["tool.cmd.", "tool.CMD  ", "tool.bat::$DATA", "TOOL.BAT"])
def test_batch_files_are_known_by_the_name_windows_would_run(tmp_path, name):
    from app import windows_start
    from app.engine import EngineError

    with pytest.raises(EngineError):
        windows_start.start_words([str(tmp_path / name), "a&b"], platform="win32")
    assert windows_start.startable(str(tmp_path / "R&D" / name), platform="win32") is False
