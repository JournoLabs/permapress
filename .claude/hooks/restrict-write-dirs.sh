#!/usr/bin/env bash
# PreToolUse guard: file-writing tools may only touch this repo, ../permapress-api, or this
# project's Claude Code memory folder.
set -euo pipefail

input=$(cat)
target=$(printf '%s' "$input" | jq -r '.tool_input.file_path // .tool_input.notebook_path // empty')
[ -z "$target" ] && exit 0

project=$(cd "${CLAUDE_PROJECT_DIR:-$PWD}" && pwd -P)
# In a worktree under .claude/worktrees, $project is the worktree. The API clone sits beside the
# main checkout, and the memory folder is keyed by the main checkout's path.
common=$(git -C "$project" rev-parse --path-format=absolute --git-common-dir 2>/dev/null || echo "$project/.git")
main=$(cd "$(dirname "$common")" && pwd -P)
api=$(cd "$main/.." && pwd -P)/permapress-api
# Claude Code names a project's folder after its path, with every / as -.
memory="$HOME/.claude/projects/$(printf '%s' "$main" | tr '/' '-')/memory"

case "$target" in /*) ;; *) target="$project/$target" ;; esac

# Resolve the nearest existing ancestor so new files, `..` segments and symlinks normalise.
dir=$(dirname "$target")
rest=$(basename "$target")
while [ ! -d "$dir" ]; do
  rest="$(basename "$dir")/$rest"
  dir=$(dirname "$dir")
done
resolved="$(cd "$dir" && pwd -P)/$rest"

for allowed in "$project" "$api" "$memory"; do
  case "$resolved/" in "$allowed"/*) exit 0 ;; esac
done

jq -n --arg p "$resolved" '{
  hookSpecificOutput: {
    hookEventName: "PreToolUse",
    permissionDecision: "deny",
    permissionDecisionReason: ("Blocked: " + $p + " is outside permapress, ../permapress-api and the project memory folder. File changes are restricted to those three directories.")
  }
}'
