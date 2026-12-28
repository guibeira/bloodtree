#!/bin/bash
# Proves the Windows program on Windows, in Git Bash: smoke-windows.sh <program> <empty folder on the disk to prove> <shares|copies>
# ReFS and Dev Drive share blocks, NTFS doesn't.
set -eu
exe=$1 disk=$3
cd "$2"
ok() { echo "ok: $1"; }
no() { echo "FAILED: $1"; exit 1; }
bt() { "$exe" "$@" 2>&1 | tr -d '\r'; return "${PIPESTATUS[0]}"; }
same() { [ "$(cat "$1")" = "$2" ] || no "$1 should be '$2', it is '$(cat "$1")'"; }
used() { sleep 1; df -k . | awk 'END { print $3 }'; }

mkdir main
cd main
git init -q -b master
git config user.email t@t
git config user.name t
git config core.autocrlf false
mkdir -p folder/sub cache .godot
echo one > a.txt
echo two > "folder/sub/with space é.txt"
printf "cache/\n.godot/\n" > .gitignore
dd if=/dev/urandom of=cache/big.bin bs=1048576 count=64 2>/dev/null
echo engine > .godot/c
git add a.txt folder .gitignore
git commit -qm one

before=$(used)
said=$(bt sync . '..\copy') || no "sync: $said"
after=$(used)
diff -r --exclude .bloodtree . ../copy || no "the copy is different"
[ "$(stat -c %Y a.txt)" = "$(stat -c %Y ../copy/a.txt)" ] || no "the date did not come along"
if [ "$disk" = shares ]; then
    [ -z "$said" ] || no "should clone quietly: $said"
    [ $((after - before)) -lt 16000 ] || no "spent $((after - before)) KB"
else
    echo "$said" | grep -q "can't share blocks" || no "copied without saying so: $said"
fi
ok "sync: $((after - before)) KB for 64 MB, and the dates"

echo x >> ../copy/a.txt
echo y > ../copy/extra
echo game > ../copy/.godot/c
said=$(bt sync . ../copy --keep .godot) || no "sync again: $said"
[ "$disk" = shares ] || echo "$said" | grep -q "copied 1 file," || no "should copy only what changed: $said"
same a.txt one
same ../copy/a.txt one
same ../copy/.godot/c game
[ ! -e ../copy/extra ] || no "the extra file stayed"
ok "sync again: undoes the edit, removes the extra, keeps --keep"

mkdir ../mine
echo x > ../mine/x
if bt sync . ../mine >/dev/null; then no "mirrored over someone else's folder"; fi
same ../mine/x x
if bt sync . folder >/dev/null; then no "mirrored into the source"; fi
ok "sync refuses someone else's folder and a folder inside the other"

[ -z "$(bt list)" ] || no "list: $(bt list)"
[ -z "$(bt status)" ] || no "status: $(bt status)"
if [ "$disk" = copies ]; then
    if said=$(bt new w); then no "new should refuse on this disk"; fi
    echo "$said" | grep -q "This disk can't share blocks (NTFS), so nothing was made." || no "refused without saying why: $said"
    [ "$(git worktree list | wc -l)" -eq 1 ] && [ ! -e ../main.trees ] || no "new left something behind"
    ok "new refuses, says why and leaves nothing"
    exit
fi

before=$(used)
said=$(bt new w) || no "new: $said"
after=$(used)
cd ../main.trees/w
[ -z "$(git status --porcelain)" ] || no "the worktree was born dirty: $(git status --porcelain)"
cmp cache/big.bin ../../main/cache/big.bin || no "the ignored folder did not come along"
[ $((after - before)) -lt 16000 ] || no "new spent $((after - before)) KB"
echo x >> a.txt
bt status | grep -q "M a.txt" || no "status: $(bt status)"
same ../../main/a.txt one
cd ../../main
bt list | grep -q "^w	w	1	" || no "list: $(bt list)"
if bt rm w >/dev/null; then no "rm cut a branch with work in it"; fi
[ -e ../main.trees/w/a.txt ] || no "rm refused and took files"
bt rm w --force >/dev/null || no "rm --force"
[ ! -e ../main.trees/w ] || no "rm left the folder"
ok "new, status, list and rm: $((after - before)) KB"

git worktree add -q ../plain -b plain
(cd ../plain && bt adopt) || no "adopt"
cmp ../plain/cache/big.bin cache/big.bin || no "adopt left the ignored folder out"
[ -z "$(git -C ../plain status --porcelain)" ] || no "adopt left it dirty"
ok "adopt"

export HOME="$PWD/../home"
mkdir -p "$HOME/.codex"
said=$(bt setup) || no "setup: $said"
echo "$said" | grep -q "every git worktree add" || no "setup without the git hook: $said"
grep -q "adopt --hook" "$HOME/.codex/hooks.json" || no "Codex's hook"
git worktree add -q ../hooked -b hooked
cmp ../hooked/cache/big.bin cache/big.bin || no "the git hook did not adopt"
[ -z "$(git -C ../hooked status --porcelain)" ] || no "the git hook left it dirty"
bt setup --undo >/dev/null || no "undo"
if grep -q bloodtree "$HOME/.codex/hooks.json" "$HOME/.gitconfig"; then no "undo left something"; fi
ok "setup, a worktree adopted by the git hook, and undo"
