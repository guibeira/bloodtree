#!/bin/sh
# The essentials, on any system: smoke.sh <program> <empty folder on the disk to prove> <shares|copies>
# Linux, from a Mac: docker run --rm --privileged --platform linux/amd64 -v "$PWD":/b alpine:edge sh /b/smoke-linux.sh
set -eu
bt=$1 disk=$3
cd "$2"
ok() { echo "ok: $1"; }
no() { echo "FAILED: $1"; exit 1; }
same() { [ "$(cat "$1")" = "$2" ] || no "$1 should be '$2', it is '$(cat "$1")'"; }
export HOME="$PWD/home"
mkdir -p "$HOME/.codex"

git init -q -b master main
cd main
git config user.email t@t
git config user.name t
mkdir -p folder/sub cache .godot
echo one > a.txt
echo two > "folder/sub/with space é.txt"
echo '#!/bin/sh' > run.sh
chmod 755 run.sh
ln -s a.txt link
echo cache/ > .gitignore
dd if=/dev/zero of=cache/big.bin bs=1048576 count=64 2>/dev/null
echo engine > .godot/c
git add a.txt folder run.sh link .gitignore
git commit -qm one
used() { sync; df -k . | awk 'END { print $(NF - 3) }'; }

before=$(used)
said=$("$bt" sync . ../copy 2>&1) || no "sync: $said"
after=$(used)
diff -r --exclude .bloodtree . ../copy || no "the copy is different"
[ -x ../copy/run.sh ] && [ "$(readlink ../copy/link)" = a.txt ] || no "permission or link"
[ "$(stat -c %y a.txt)" = "$(stat -c %y ../copy/a.txt)" ] || no "the date did not come along"
if [ "$disk" = shares ]; then
    [ -z "$said" ] || no "should clone quietly: $said"
    [ $((after - before)) -lt 8000 ] || no "spent $((after - before)) KB"
else
    echo "$said" | grep -q "can't share blocks" || no "copied without saying so"
fi
ok "sync: $((after - before)) KB for 64 MB"

echo x >> ../copy/a.txt
echo y > ../copy/extra
echo game > ../copy/.godot/c
same a.txt one
"$bt" sync . ../copy --keep .godot >/dev/null 2>&1
same ../copy/a.txt one
same ../copy/.godot/c game
[ ! -e ../copy/extra ] || no "the extra file stayed"
ok "sync again: undoes the edit, removes the extra, keeps --keep"

mkdir ../mine
echo x > ../mine/x
if "$bt" sync . ../mine 2>/dev/null; then no "mirrored over someone else's folder"; fi
same ../mine/x x
ok "sync refuses a folder that isn't its own"

if [ "$disk" = copies ]; then
    if said=$("$bt" new w 2>&1); then no "new should refuse on this disk"; fi
    echo "$said" | grep -q "This disk can't share blocks (ext4), so nothing was made." || no "refused without saying why: $said"
    echo "$said" | grep -q "a full 64 MB copy" || no "the size: $said"
    [ "$(git worktree list | wc -l)" -eq 1 ] && [ ! -e ../main.trees ] || no "new left something behind"
    git worktree add -q ../plain -b plain
    (cd ../plain && "$bt" adopt --hook </dev/null && [ ! -e cache ]) || no "the hook must be quiet here"
    ok "new refuses, says why and leaves nothing; the hook leaves a plain worktree alone"
    exit
fi
echo x > cache/outbox.db
git config --add bloodtree.skip 'cache/outbox*'
before=$(used)
"$bt" new w >/dev/null
after=$(used)
cd ../main.trees/w
[ -z "$(git status --porcelain)" ] || no "the worktree was born dirty"
[ -s cache/big.bin ] || no "the ignored folder did not come along"
[ ! -e cache/outbox.db ] || no "bloodtree.skip did not leave the file behind"
[ $((after - before)) -lt 8000 ] || no "new spent $((after - before)) KB"
echo x >> a.txt
"$bt" status | grep -q "M a.txt" || no "status"
same ../../main/a.txt one
sleep 2
git restore a.txt
[ -z "$("$bt" status)" ] || no "git undid it and the mark stayed: $("$bt" status)"
cd ../../main
[ "$("$bt" list)" = "$(printf 'w\tw\t0\t4')" ] || # the 4 bytes git wrote to undo it
    no "list: $("$bt" list)"
"$bt" rm w | grep -q "w is cut. 4 B came back." || no "rm"
ok "new, status, list and rm: $((after - before)) KB"

"$bt" setup > ../said
grep -q "● Codex" ../said || no "setup: $(cat ../said)"
grep -q "adopt --hook" "$HOME/.codex/hooks.json" || no "Codex's hook"
before=$(used)
git worktree add -q ../plain -b plain
if grep -q "every git worktree add" ../said; then how="by the git hook"; else (cd ../plain && "$bt" adopt); how="by hand, $(git --version) has no hooks in its settings"; fi
after=$(used)
[ -s ../plain/cache/big.bin ] && [ -z "$(git -C ../plain status --porcelain)" ] || no "adopt"
[ $((after - before)) -lt 8000 ] || no "adopt spent $((after - before)) KB"
"$bt" setup --undo >/dev/null
! grep -q bloodtree "$HOME/.codex/hooks.json" "$HOME/.gitconfig" || no "undo"
ok "setup, adopt $how: $((after - before)) KB; undo"
