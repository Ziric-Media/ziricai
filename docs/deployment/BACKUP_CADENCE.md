# Spencer backup cadence (GitHub restore points)

## Goal

Preserve Sarah app designs and functionality on GitHub so you can roll back to a known-good day.

## Cadence

- **At least every 3 calendar days** while active Sarah/consumer work is in progress, **or**
- **Immediately** when Spencer asks to save/push/checkpoint.

## Agent checklist

1. Branch: `recovery/sarah-tasks-integration` (or Spencer’s current feature branch).
2. Stage: `users/`, `prototype/sarah-app-ux/`, related API/services, relevant `docs/architecture/`, admin Sarah dashboard tweaks.
3. **Never** stage: `.*-wt/`, `.*-prestage/`, `.env`, credential JSON, ephemeral worktrees.
4. Commit: `checkpoint(sarah): <theme> — Spencer restore point YYYY-MM-DD`
5. `git push origin HEAD` (no force).
6. Append row in [BACKUP_CHECKPOINTS.md](./BACKUP_CHECKPOINTS.md).

Local Cursor agents also follow `.cursor/rules/spencer-github-backup-cadence.mdc` (not in git; this file is the repo copy).