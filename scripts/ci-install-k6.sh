#!/usr/bin/env bash
# Install a pinned k6 binary from GitHub Releases (no apt keyserver).
# Usage: ./scripts/ci-install-k6.sh
set -euo pipefail

K6_VERSION="${K6_VERSION:-v2.4.0}"

if command -v k6 >/dev/null 2>&1; then
  echo "k6 already on PATH: $(k6 version)"
  exit 0
fi

os="$(uname -s | tr '[:upper:]' '[:lower:]')"
arch="$(uname -m)"
case "$arch" in
  x86_64 | amd64) k6arch="amd64" ;;
  aarch64 | arm64) k6arch="arm64" ;;
  *)
    echo "Unsupported architecture: $arch" >&2
    exit 1
    ;;
esac

if [[ "$os" != "linux" ]]; then
  echo "ci-install-k6.sh is for Linux CI. Locally: brew install k6" >&2
  exit 1
fi

tmpdir="$(mktemp -d)"
trap 'rm -rf "$tmpdir"' EXIT

url="https://github.com/grafana/k6/releases/download/${K6_VERSION}/k6-${K6_VERSION}-linux-${k6arch}.tar.gz"
echo "==> Download k6 ${K6_VERSION} (${k6arch})"
curl -fsSL --retry 4 --retry-delay 2 --retry-all-errors "$url" -o "$tmpdir/k6.tgz"
tar -xzf "$tmpdir/k6.tgz" -C "$tmpdir"
bin="$(find "$tmpdir" -type f -name k6 | head -n 1)"
if [[ -z "$bin" ]]; then
  echo "k6 binary missing from ${url}" >&2
  exit 1
fi

if [[ -w /usr/local/bin ]]; then
  install -m 0755 "$bin" /usr/local/bin/k6
else
  sudo install -m 0755 "$bin" /usr/local/bin/k6
fi

k6 version
