#!/bin/sh
# curl -fsSL https://raw.githubusercontent.com/sergiofilhowz/bloodtree/master/install.sh | sh
# Downloads this system's program from the latest release, checks its SHA-256 and puts it in ~/.local/bin.
set -eu
from=${BLOODTREE_RELEASE:-https://github.com/sergiofilhowz/bloodtree/releases/latest/download}
to=${BLOODTREE_BIN:-$HOME/.local/bin}
name=bloodtree
fail() { echo "$1" >&2; exit 1; }

case "$(uname -s) $(uname -m)" in
    "Darwin arm64") file=bloodtree-macos-arm64 ;;
    "Linux x86_64") file=bloodtree-linux-x64 ;;
    MINGW*x86_64 | MSYS*x86_64) file=bloodtree-windows-x64.exe name=bloodtree.exe ;;
    *) fail "There is no bloodtree for $(uname -s) $(uname -m) yet: macOS on Apple Silicon, Linux and Windows on x86-64." ;;
esac

mkdir -p "$to"
work=$(mktemp -d "$to/.bloodtree.XXXXXX") # beside the target, so that the last step is a rename
trap 'rm -rf "$work"' EXIT
curl -fsSL "$from/$file" -o "$work/$file" || fail "Could not download $from/$file"
curl -fsSL "$from/SHA256SUMS" -o "$work/all" || fail "Could not download $from/SHA256SUMS"
grep " $file\$" "$work/all" > "$work/sum" || fail "SHA256SUMS does not list $file"
if command -v sha256sum >/dev/null; then check="sha256sum -c"; else check="shasum -a 256 -c"; fi
(cd "$work" && $check sum >/dev/null 2>&1) || fail "The SHA-256 of $file is wrong, so nothing was installed."
chmod 755 "$work/$file"
mv -f "$work/$file" "$to/$name"

echo "bloodtree is in $to/$name"
case ":$PATH:" in *":$to:"*) ;; *) echo "Add $to to your PATH." ;; esac
echo "Run bloodtree setup to hook it into git and your agents."
