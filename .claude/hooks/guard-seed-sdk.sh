#!/usr/bin/env bash
# PreToolUse guard: ../seed-protocol-sdk is read-only for agents unless the user expressly asks
# (AGENTS.md, "The Seed SDK is someone else's repo"). restrict-write-dirs.sh already refuses
# Edit and Write there; this covers Bash. A command that names the SDK, or runs with its working
# directory inside it, may only read: every segment must be a read-only command, and nothing may
# be redirected into a file. It is a text match and errs towards refusing.
set -euo pipefail

input=$(cat)
cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // empty')
cwd=$(printf '%s' "$input" | jq -r '.cwd // empty')
[ -z "$cmd" ] && exit 0

project=$(cd "${CLAUDE_PROJECT_DIR:-$PWD}" && pwd -P)
# The SDK sits beside the main checkout, which a worktree under .claude/worktrees is not.
common=$(git -C "$project" rev-parse --path-format=absolute --git-common-dir 2>/dev/null || echo "$project/.git")
sdk="$(cd "$(dirname "$common")/.." && pwd -P)/seed-protocol-sdk"

in_sdk=false
case "$cmd" in *seed-protocol-sdk*) in_sdk=true ;; esac
if [ -n "$cwd" ] && [ -d "$cwd" ]; then
  case "$(cd "$cwd" && pwd -P)/" in "$sdk"/*) in_sdk=true ;; esac
fi
$in_sdk || exit 0

deny() {
  jq -n --arg r "$1" '{
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: ("Blocked: ../seed-protocol-sdk is read-only unless the user expressly asks for an edit there. " + $r + " Write the change up for the SDK developer instead.")
    }
  }'
  exit 0
}

# Redirections that write nowhere, dropped before looking for a real one.
clean=$(printf '%s' "$cmd" | sed -E 's/[0-9]*>&[0-9]+//g; s/&?[0-9]*>>?[[:space:]]*\/dev\/null//g')
case "$clean" in *'>'*) deny "This command redirects output into a file." ;; esac

# One shell segment per line, split on ; & | and newlines; quotes and subshell marks dropped.
while IFS= read -r seg; do
  seg=$(printf '%s' "$seg" | tr -d "\"'\`()" | sed -E 's/^[[:space:]]*(\{|then|do|else|!)?[[:space:]]*//')
  [ -z "${seg// }" ] && continue

  # Skip leading VAR=value assignments.
  set -f
  # shellcheck disable=SC2086
  set -- $seg
  set +f
  while [ $# -gt 0 ] && printf '%s' "$1" | grep -qE '^[A-Za-z_][A-Za-z0-9_]*='; do shift; done
  [ $# -eq 0 ] && continue
  word=${1##*/}
  shift

  case "$word" in
    cat|head|tail|less|grep|egrep|rg|ls|wc|file|stat|diff|cmp|jq|readlink|realpath|tree|cd|pwd|\
    echo|printf|basename|dirname|sort|uniq|cut|tr|column|true|test|\[|fi|done|esac|\}|du|which|type)
      ;;
    sed)
      case " $* " in *" -i"*|*" --in-place"*) deny "sed -i edits files in place." ;; esac ;;
    find)
      case " $* " in *" -delete "*|*" -exec"*|*" -ok"*|*" -fprint"*) deny "find may only list files." ;; esac ;;
    git)
      sub=""
      while [ $# -gt 0 ]; do
        case "$1" in
          -C|-c|--git-dir|--work-tree) shift; [ $# -gt 0 ] && shift ;;
          -*) shift ;;
          *) sub=$1; break ;;
        esac
      done
      case "$sub" in
        log|show|diff|status|blame|grep|ls-files|ls-tree|rev-parse|describe|shortlog|cat-file|reflog) ;;
        stash)
          case "${2:-}" in list|show) ;; *) deny "git stash changes the repo." ;; esac ;;
        branch|tag|remote|config|worktree)
          shift
          case " $* " in
            ""|"  "|*" --list "*|*" -l "*|*" -v "*|*" -a "*|*" --show-current "*|*" --get "*|*" --get-all "*|*" list "*) ;;
            *) deny "git $sub with these arguments changes the repo." ;;
          esac ;;
        *) deny "git ${sub:-(no subcommand)} changes the repo or its working tree." ;;
      esac ;;
    *)
      deny "$word is not on the read-only list for the SDK repo." ;;
  esac
done < <(printf '%s\n' "$clean" | tr ';&|' '\n\n\n')

exit 0
