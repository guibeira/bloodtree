#!/bin/sh
# dist.sh [macos] [linux] [windows]: makes the programs of a release in dist/, all three when none is named.
# Blood compiles; Zig (https://ziglang.org/download, in $ZIG or in the PATH) links the Linux program, static with musl,
# and the Windows one, with mingw's libraries: neither needs anything installed. The macOS one only links on a Mac.
set -e
cd "$(dirname "$0")"
PATH=$HOME/.blood/bin:$PATH
zig=${ZIG:-zig}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p dist

other() { # system, Zig's target, file, libraries
    ir=$work/$1 target=$2 out=$PWD/dist/$3
    BLOOD_CPU=x86-64 blood build bloodtree.main --release --emit ir --target "$1-x64" -o "$ir"
    shift 3
    (cd "$ir" && "$zig" cc -target "$target" -mcpu=x86_64 -O2 -s -w ./*.ll -o "$out" "$@")
}

[ $# -gt 0 ] || set -- macos linux windows
for system; do
    case $system in
        macos) blood build bloodtree.main --release -o dist/bloodtree-macos-arm64 ;;
        linux) other linux x86_64-linux-musl bloodtree-linux-x64 ;;
        windows) other windows x86_64-windows-gnu bloodtree-windows-x64.exe -lapi-ms-win-core-synch-l1-2-0 -lbcrypt -lws2_32 ;;
        *) echo "dist.sh doesn't know $system" >&2; exit 1 ;;
    esac
done
ls -l dist
