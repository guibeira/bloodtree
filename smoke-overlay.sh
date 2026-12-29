#!/bin/sh
# Linux, as an ordinary user with /dev/fuse, fuse-overlayfs and fusermount3.
# Run with the absolute path of the binary. Use only the temporary repo below.
set -eu
bt=${1:?usage: smoke-overlay.sh /absolute/path/to/bloodtree}
root=$(mktemp -d "${TMPDIR:?}/bloodtree-overlay.XXXXXXXX")
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
cleanup() {
    cd "$root"
    for view in "$root"/.bloodtree-*/view; do
        if mountpoint -q "$view"; then fusermount3 -u "$view" || return 1; fi
    done
    cd /
    rm -rf "$root"
}
trap cleanup EXIT
reject() {
    if "$@" >"$root/out" 2>&1; then echo "unexpected success: $*"; exit 1; fi
}
cd "$root"
mkdir 'frozen build' other
seed="$root/frozen build"
echo original > "$seed/object"
echo old > "$seed/obsolete"
git init -q -b main repo
cd repo
git config user.email test@example.invalid
git config user.name test
echo first > tracked
echo .env > .gitignore
git add tracked .gitignore
git commit -qm first
echo second > tracked
git commit -qam second
echo dirty > tracked
echo ignored > .env
reject "$bt" overlay "$seed"
reject "$bt" new invalid --overlay "$root/absent"
test ! -e "$root/repo.trees/invalid"
reject git rev-parse --verify refs/heads/invalid
mkdir "$root/bad,option"
reject "$bt" new bad --overlay "$root/bad,option"
test ! -e "$root/repo.trees/bad"
mkdir "$root/fail"
printf '#!/bin/sh\nexit 1\n' > "$root/fail/fuse-overlayfs"
chmod +x "$root/fail/fuse-overlayfs"
reject env PATH="$root/fail:$PATH" "$bt" new failed --overlay "$seed"
reject git rev-parse --verify refs/heads/failed
test ! -e "$root/repo.trees/failed"
test -z "$(find "$root" -name '.bloodtree-*' -print)"
echo "ok: invalid seeds roll back the worktree and branch"

mkdir target
git config --local bloodtree.overlaySeed target
reject "$bt" new live
reject git rev-parse --verify refs/heads/live
test ! -e "$root/repo.trees/live"
rmdir target
git config --local bloodtree.overlaySeed '../frozen build'
reject env PATH="$root/fail:$PATH" "$bt" new auto-failure
reject git rev-parse --verify refs/heads/auto-failure
test ! -e "$root/repo.trees/auto-failure"
one=$("$bt" new one HEAD~1)
mountpoint -q "$(cat "$(git -C "$one" rev-parse --absolute-git-dir)/bloodtree.overlay")/view"
git config --local bloodtree.overlaySeed "$root/other"
two=$("$bt" new two --overlay "$seed")
test "$(cat "$one/tracked")" = first
test "$(cat "$two/tracked")" = second
test ! -e "$one/.env"
test ! -e "$two/.env"
cd "$one"
a=$("$bt" overlay)
test "$a" = "$("$bt" overlay "$seed")"
reject "$bt" overlay "$root/other"
echo private > "$a/object"
rm "$a/obsolete"
echo new > "$a/new"
cd "$two"
b=$("$bt" overlay)
test "$a" != "$b"
test "$(cat "$b/object")" = original
test "$(cat "$b/obsolete")" = old
test ! -e "$b/new"
echo "ok: independent worktrees, changes and whiteouts"

cd "$one"
"$bt" unmount
test ! -e "$a/object"
"$bt" adopt
mountpoint -q "$a"
test "$("$bt" overlay)" = "$a"
test "$(cat "$a/object")" = private
test ! -e "$a/obsolete"
echo dirty > tracked
cd "$root/repo"
reject "$bt" rm one
test "$(cat "$a/new")" = new
# A live file descriptor must block even a forced removal.
exec 8< "$a/object"
reject "$bt" rm one --force
exec 8<&-
test -f "$one/tracked"
test "$(cat "$a/new")" = new
# Refuse a different mount at the same path or a redirected worktree record.
slot=${a%/view}
mv "$slot/mount" "$root/mount-id"
echo wrong > "$slot/mount"
reject "$bt" rm one --force
mv "$root/mount-id" "$slot/mount"
admin=$(git -C "$one" rev-parse --absolute-git-dir)
printf '%s' "${b%/view}" > "$admin/bloodtree.overlay"
reject "$bt" rm one --force
printf '%s' "$slot" > "$admin/bloodtree.overlay"
test "$(cat "$b/object")" = original
cd "$one"
"$bt" unmount
echo unsaved > "$a/offline"
reject "$bt" overlay
cd "$root/repo"
reject "$bt" rm one --force
test "$(cat "$a/offline")" = unsaved
rm "$a/offline"
"$bt" rm one --force
test ! -e "${a%/view}"
"$bt" rm two
test ! -e "${b%/view}"
test "$(cat "$seed/object")" = original
test "$(cat "$seed/obsolete")" = old
echo "ok: remount, busy removal, offline files and cleanup"

git worktree add -q -b existing ../existing
cd ../existing
reject "$bt" overlay
git config --local bloodtree.overlaySeed "$seed"
echo local >tracked
"$bt" adopt --hook
test "$(cat tracked)" = local
git restore tracked
view=$("$bt" overlay)
test "$(cat "$view/object")" = original
"$bt" unmount
mv "$seed" "$root/replaced"
mkdir "$seed"
reject "$bt" overlay
cd "$root/repo"
"$bt" rm existing
test ! -e "${view%/view}"
test "$(git worktree list | wc -l)" -eq 1
echo "ok: attach to existing worktrees, refuse a replaced base"

git config --local --unset bloodtree.overlaySeed
reject "$bt" new without-seed
grep -q 'bloodtree.overlaySeed' "$root/out"
test ! -e "$root/repo.trees/without-seed"
echo "ok: automatic overlays, explicit overrides and no implicit live base"
