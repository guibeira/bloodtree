#!/bin/sh
# Makes dist/, the files of a release, all from a Mac. Blood compiles; Zig (https://ziglang.org/download, in $ZIG or in the PATH)
# links the Linux program, static with musl, and the Windows one, with mingw's libraries: neither needs anything installed.
set -e
cd "$(dirname "$0")"
PATH=$HOME/.blood/bin:$PATH
zig=${ZIG:-zig}
work=$(mktemp -d) # the intermediate code; macOS empties its temporary folder by itself
mkdir -p dist

other() { # system, Zig's target, file, libraries
    ir=$work/$1 target=$2 out=$PWD/dist/$3
    BLOOD_CPU=x86-64 blood build bloodtree.main --release --emit ir --target "$1-x64" -o "$ir"
    shift 3
    (cd "$ir" && "$zig" cc -target "$target" -mcpu=x86_64 -O2 -s -w ./*.ll -o "$out" "$@")
}

blood build bloodtree.main --release -o dist/bloodtree-macos-arm64
other linux x86_64-linux-musl bloodtree-linux-x64
other windows x86_64-windows-gnu bloodtree-windows-x64.exe -lapi-ms-win-core-synch-l1-2-0 -lbcrypt -lws2_32
cd dist
shasum -a 256 bloodtree-macos-arm64 bloodtree-linux-x64 bloodtree-windows-x64.exe > SHA256SUMS
ls -l
