#!/usr/bin/env bash
# Scan the git history for secrets with a pinned, checksum-verified gitleaks (Linux x64).
set -euo pipefail
version=8.30.1
sha=551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
curl -sSfL -o "$dir/gitleaks.tar.gz" \
  "https://github.com/gitleaks/gitleaks/releases/download/v$version/gitleaks_${version}_linux_x64.tar.gz"
echo "$sha  $dir/gitleaks.tar.gz" | sha256sum -c -
tar -xzf "$dir/gitleaks.tar.gz" -C "$dir" gitleaks
"$dir/gitleaks" git --redact --no-banner .
