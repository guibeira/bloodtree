#!/bin/sh
# Inside the container: proves the Linux program on a disk that shares blocks (Btrfs) and on one that doesn't (ext4).
set -e
apk add -q git btrfs-progs e2fsprogs coreutils diffutils procps >/dev/null
for kind in btrfs ext4; do
    truncate -s 400M /$kind.img
    mkfs.$kind -q /$kind.img
    mkdir -p /$kind
    mount -t $kind -o loop /$kind.img /$kind
    mkdir /$kind/proof
done
echo "== btrfs"
sh /b/smoke.sh /b/dist/bloodtree-linux-x64 /btrfs/proof shares
echo "== ext4"
sh /b/smoke.sh /b/dist/bloodtree-linux-x64 /ext4/proof copies
