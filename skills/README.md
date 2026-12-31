# Skills for Speak with Dreams

Five skills for reading and picturing dreams and one for the brand, for Claude, for the app and for other agents. Each folder is one skill, and `SKILL.md` is the whole of it (dream-cultures also has one file per tradition).

| Skill | What it does |
|---|---|
| [dream-freud](dream-freud/SKILL.md) | piece by piece, from the dreamer's own associations and the day before |
| [dream-jung](dream-jung/SKILL.md) | round each image, and what the dream adds to how somebody lives |
| [dream-cultures](dream-cultures/SKILL.md) | how a named people or old dream book reads it, with a source for every meaning |
| [dream-story](dream-story/SKILL.md) | who wants what, where it turns, where it breaks off |
| [dream-picture](dream-picture/SKILL.md) | imagines one abstract, detailed picture before anything is drawn |
| [speak-with-dreams-brand](speak-with-dreams-brand/SKILL.md) | the look, the voice and what may be claimed, for anything people will see |

**Which one?** The one somebody asks for. If they don't say: long with many people, or breaking off, dream-story. A stranger, an animal or a dream that returns, dream-jung. Clearly about yesterday, dream-freud. "What does it mean when you dream of teeth?", dream-cultures.

**The four that read** ask who is who before reading a dream full of names, ask one question at a time, say how sure they are, never predict anything, and speak natural Polish to people who write in Polish.

**Install** for Claude Code: copy the folders into `~/.claude/skills/`. This folder is the original: change it here, then copy again.

**Sources.** Every claim goes back to the research of December 2026. The library with all sources, what each one supports and how it was checked isn't in this repository. On the computer where the app is made it is the page `localhost:4600/sources.html`, and `node ~/Desktop/PERSONAL/dream-brands/sources/find.mjs <words>` finds the source behind a claim. After changing a skill, run `node build.mjs` there.
