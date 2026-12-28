#!/bin/bash
# Lives on the Mac that runs the macOS job, outside any checkout, as ACTIONS_RUNNER_HOOK_JOB_STARTED: it runs before every job.
# A pull request from a fork can bring its own workflow file, so the refusal can't be in one.
case "$GITHUB_REPOSITORY $GITHUB_EVENT_NAME $GITHUB_ACTOR" in
    "sergiofilhowz/bloodtree push sergiofilhowz" | "sergiofilhowz/bloodtree workflow_dispatch sergiofilhowz") exit 0 ;;
esac
echo "This Mac refuses $GITHUB_EVENT_NAME by $GITHUB_ACTOR"
kill -9 $PPID # the job's worker: only failing would still let steps with if: always() run
exit 1
