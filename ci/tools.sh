#!/bin/sh
# tools.sh blood [zig]: puts them in the runner's tool folder, checked by SHA-256, and in the PATH of the next steps.
set -eu
get() { # folder, sha256, url, folder inside the archive
    to=$RUNNER_TOOL_CACHE/$1
    if [ ! -d "$to" ]; then
        file=$RUNNER_TEMP/$1.archive
        curl -fsSL --retry 3 "$3" -o "$file"
        echo "$2  $file" | shasum -a 256 -c -
        rm -rf "$to.part" && mkdir -p "$to.part"
        tar -xf "$file" -C "$to.part"
        rm "$file"
        mv "$to.part" "$to"
    fi
    echo "$to$4" >> "$GITHUB_PATH"
}
blood=https://github.com/anomalyco/blood/releases/download/v0.0.23/blood-0.0.23
for tool; do
    case "$tool $(uname -s) $(uname -m)" in
        "blood Darwin arm64") get blood-0.0.23 f211878a859e2c230a952092a10b07979783afc18d68ab321f4ea927c3e34355 $blood-macos-arm64.tar.gz "" ;;
        "blood Linux x86_64") get blood-0.0.23 22bc7b4896607dfc0d69dab91db54416b94367b81646e77d12054f682866ec9a $blood-linux-x86_64.tar.gz "" ;;
        "zig Linux x86_64") get zig-0.17.1 3581863e3cbcfd0fce0efc682ce7e9e93da96668a977791d356a26d2a7e9b17a https://ziglang.org/download/0.17.1/zig-x86_64-linux-0.17.1.tar.xz /zig-x86_64-linux-0.17.1 ;;
        *) echo "no $tool for $(uname -sm)" >&2; exit 1 ;;
    esac
done
