# Agent skills

Skills for agents that develop and test this app (or another Expo app). Each folder has a `SKILL.md`.

| Skill | Use it for |
|---|---|
| [expo-app-development](expo-app-development/SKILL.md) | writing code: versions, dependencies, platform traps |
| [expo-app-testing](expo-app-testing/SKILL.md) | checks that need no device |
| [android-device-testing](android-device-testing/SKILL.md) | screenshots from a real emulator, locally or in GitHub Actions |

To add one to an agent in a web UI, upload a ZIP of the folder's contents (`SKILL.md` at the top):

```bash
cd .agents/skills/<name> && zip -r ../../../<name>.zip .
```

Expo also publishes its own skills (MIT) at https://github.com/expo/skills.
