# Troubleshooting

Real failure modes, taken from the CHANGELOG, `docs/MANUAL.md` (its Troubleshooting section), the HASHOUT logs and the release PRs, each with its fix. Start every investigation from a source checkout with `./formweb doctor` (`formweb.bat doctor` on Windows), which lists missing tools, dependencies, the core binary, the frontend build and occupied ports.

## The desktop app

| Symptom | Cause | Fix |
| --- | --- | --- |
| macOS says the app cannot be opened, or that Apple cannot check it | A build signed with a Developer ID but not notarized is stopped on its first open after a download | Right-click FormWeb in Applications and choose Open, then Open again; on recent macOS, System Settings > Privacy and Security > Open Anyway. Asked only once |
| "FormWeb could not start" instead of the window | The local service stopped or did not answer within 90 seconds | The message shows the last lines and names `logs/formweb-engine.log` in the data folder. "Another copy of its engine holds its data folder" means an engine from an earlier start still runs on the same data: end that process |
| The app is on a port other than 8240 | Another program, or another FormWeb version, holds 8240 | Expected: it takes the first free port from 8241 to 8279. Set `FORMWEB_PORT` (8240 to 8279) to choose. In Agent Connect press Write config again so agents find the new port |
| Linux AppImage crashed at start on Wayland (before v0.43.0) | The AppImage's own Wayland libraries | Fixed in v0.43.0: it uses the system's. `FORMWEB_BUNDLED_WAYLAND=1` keeps the bundled copies |
| Windows update stopped with a locked-file error (before v0.43.0) | `formweb-engine.exe` was still running | Fixed in v0.43.0: the installer ends it first |
| Intel Mac build of v0.42.0 failed to start its engine | The frozen engine loaded an older OpenSSL than `cryptography` needed | Fixed in v0.42.1: Intel Macs use cryptography 48.0.1, whose wheel carries its own OpenSSL |
| A second FormWeb window opens when you double-click a file on Linux | No D-Bus session bus | Run inside a desktop session; without the bus a second copy still starts |
| Export seems to do nothing | The desktop app saves without a prompt | Look in Downloads (or the folder in Preferences > General > Where exports are saved); the notice has Show in folder |

## Editing and sites

| Symptom | Cause | Fix |
| --- | --- | --- |
| A form on an exported site sends nothing | The form posts to this computer's FormWeb | Run the audit: `forms.local-address` names the form. Give it a scripted reply (Motion > Script, Submit trigger) or use Publish |
| Export static site is refused | A page has a password; a static site cannot protect it | Remove the password, or use File > Publish... |
| A page component shows only its still picture on the published site | The component failed, or the visitor asks for reduced motion | Open the browser console: a failed component logs its name and error, and its element carries `data-fw-component-error` |
| Every request fails after an engine error | The engine process failed | Restart FormWeb; the last saved state of the open site is restored |
| A copy of many elements is refused | Copy and Cut take at most 64 elements and 8,000 nodes | Select their container instead |
| A `.fpub` is refused with a message pointing to FormPublisher | The package was not built from a FormWeb site (no `site.formweb.json`) | Open it in FormPublisher |
| A `.fig` file will not open on Android | `zstandard` is not packaged for Android | Open it in the desktop app |
| Imported pages came in as code sections | At least one page loads files from other websites, so the review starts on Code sections | Pick Editable elements in the review, or Edit > Convert to editable elements... later |

## Development

| Symptom | Cause | Fix |
| --- | --- | --- |
| CI fails at "Audit frontend packages" | `npm audit --audit-level=low` found an advisory, such as GHSA-p4f5-76q4-ffq7 in Vite 8.3.0 to 8.3.6 | Move the package to a fixed version by hand in `frontend/package.json`, let npm write the lock, and log it in `frontend/HASHOUT_LOG.md` |
| `./formweb mcp` connects but sees no site | It proxies the running HTTP service and does not start an engine | Run `./formweb boot` or `./formweb serve` first and turn Agents on in the window |
| Skill mirror check fails | `.claude/skills` and `.agents/skills` differ | Run `./formweb agents sync`, then `./formweb agents sync --check` |
| Temporary files pile up in the data folder | A paste, load or save was killed | The backend removes its own temporaries older than 10 minutes at start and logs how many |
| `setup/build_android` stops at once | A missing prerequisite | Its STOP line names it: `ANDROID_SDK_ROOT`, `python3.13`, npm, cargo, or an NDK |

## Related

[[Getting-Started]] · [[Development-Workflow]] · [[Android]] · [[Manual-Settings-and-Shortcuts]]
