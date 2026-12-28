#!/bin/bash
# Proves the Windows program on a Mac: smoke-wine.sh <wine> <MinGit folder> <empty folder>
# Wine has no ReFS: this proves the copy with its warning, the mirror and the refusals. Clones only on a Windows with a Dev Drive.
set -eu
wine=$1 git=$2 here=$(cd "$(dirname "$0")" && pwd)
export WINEDEBUG=-all WINEPATH="Z:${git//\//\\}\\cmd"
cd "$3"
ok() { echo "ok: $1"; }
no() { echo "FAILED: $1"; exit 1; }
bt() { "$wine" "$here/dist/bloodtree-windows-x64.exe" "$@" 2>&1 | tr -d '\r'; return "${PIPESTATUS[0]}"; }
same() { [ "$(cat "$1")" = "$2" ] || no "$1 should be '$2', it is '$(cat "$1")'"; }

mkdir main
cd main
git init -q -b master
git config user.email t@t
git config user.name t
mkdir -p folder/sub cache .godot
echo one > a.txt
echo two > "folder/sub/with space é.txt"
printf "cache/\n.godot/\n" > .gitignore
echo c > cache/c.bin
echo engine > .godot/c
git add a.txt folder .gitignore
git commit -qm one

said=$(bt sync . '..\copy') || no "sync: $said"
echo "$said" | grep -q "can't share blocks" || no "copied without saying so: $said"
diff -r --exclude .bloodtree . ../copy || no "the copy is different"
[ "$(stat -f %m a.txt)" = "$(stat -f %m ../copy/a.txt)" ] || no "the date did not come along"
ok "sync copies, says so and keeps the dates"

inode=$(stat -f %i "../copy/folder/sub/with space é.txt")
echo x >> ../copy/a.txt
echo y > ../copy/extra
echo game > ../copy/.godot/c
bt sync . ../copy --keep .godot | grep -q "copied 1 file," || no "should copy only what changed"
same ../copy/a.txt one
same ../copy/.godot/c game
[ ! -e ../copy/extra ] || no "the extra file stayed"
[ "$inode" = "$(stat -f %i "../copy/folder/sub/with space é.txt")" ] || no "made again what had not changed"
ok "sync again: only what changed, keeps --keep"

mkdir ../mine
echo x > ../mine/x
if bt sync . ../mine >/dev/null; then no "mirrored over someone else's folder"; fi
same ../mine/x x
if bt sync . folder >/dev/null; then no "mirrored into the source"; fi
ok "sync refuses someone else's folder and a folder inside the other"

[ -z "$(bt list)" ] || no "list: $(bt list)"
[ -z "$(bt status)" ] || no "status: $(bt status)"
if said=$(bt new w); then no "new should refuse on this disk"; fi
echo "$said" | grep -q "This disk can't share blocks (NTFS), so nothing was made." || no "refused without saying why: $said"
[ "$(git worktree list | wc -l | tr -d ' ')" = 1 ] && [ ! -e ../main.trees ] || no "new left something behind"
ok "talks to git on Windows; new refuses, says why and leaves nothing"
