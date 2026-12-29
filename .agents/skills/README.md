# skills

The purpose of this folder is to hold the procedures an agent follows when working in this
project, so that `AGENTS.md` keeps only the rules that apply to every change.

This is important because `AGENTS.md` is read in full every session, while a skill is read only
when its work comes up. A procedure in `AGENTS.md` costs every session; in a skill it costs only
the ones that need it.

The skills follow the OEIG work instruction standard, `WORK_INSTRUCTIONS.md` => "Skills" in
[oeig-io/wi-base](https://github.com/oeig-io/wi-base). Read that before writing or changing one.

## How an Agent Finds a Skill

- **Claude Code** loads `.claude/skills/<name>/SKILL.md` (`.claude/skills` is a symlink to this
  folder) and matches its frontmatter `description` against the work in front of it
- **An agent that follows the `.agents/skills/` convention** finds `<name>/SKILL.md` here itself
- **Any other agent** reads `AGENTS.md` => "Skills", whose table maps a situation to a file here

Keep both routes current, or one kind of agent never sees the skill.

```bash
rg -N '^description:' .agents/skills/*/SKILL.md    # what is each skill for?
```

## Add a Skill

1. [ ] Write `.agents/skills/<name>-task/SKILL.md` for a procedure or `<name>-tool/SKILL.md` for
   reference on one system, with the frontmatter block from wi-base => "Skill Frontmatter
   Standards". Use `scope: idempiere-react-ui`
2. [ ] Add a row to `AGENTS.md` => "Skills" naming the situation and the file
3. [ ] If the skill takes over a procedure that was in `AGENTS.md`, delete it there and leave a
   one-line pointer. Keep in `AGENTS.md` what applies to every change

One skill per concern: writing a component, placing a feature's code. When a skill starts to cover
a second concern, split it and point between them.

The name must be unique in this folder:

```bash
rg -N '^name: <name>$' .agents/skills
```

## Writing Rules for This Folder

- **Verify every claim** against the code, or the iDempiere server source. A skill is
  followed without being checked, so a wrong sentence is copied into new code
- **Rules come from `AGENTS.md`, the user, or the code the user named as the example.** What most
  of the code happens to do is not a rule: ask before writing it as one
- **End with "Known Non-conformance"**: existing code that breaks the skill's rules, so it is not
  copied. It is a list to report, not to fix
- **Reference, don't repeat.** Point at an `AGENTS.md` section or another skill by name. When you
  rename an `AGENTS.md` section, search here for the old name:
  ```bash
  rg -n '"<Section Name>"' .agents/skills
  ```
