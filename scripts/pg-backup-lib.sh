# Shared Postgres backup helpers. Source from pg-backup / restore scripts.

spst_pg_require_password() {
  local env_name="${ASPNETCORE_ENVIRONMENT:-${DOTNET_ENVIRONMENT:-Development}}"
  local pass="${Database__Postgres__Password:-${POSTGRES_PASSWORD:-}}"

  if [[ -z "$pass" ]]; then
    if [[ "$env_name" == "Production" ]]; then
      echo "Postgres password is required (Database__Postgres__Password / POSTGRES_PASSWORD)." >&2
      return 1
    fi
    pass="spst"
  fi

  if [[ "$env_name" == "Production" ]]; then
    if [[ "$pass" == "spst" || ${#pass} -lt 16 ]]; then
      echo "Production Postgres password must be at least 16 chars and not the local default." >&2
      return 1
    fi
  fi

  export PGPASSWORD="$pass"
}

spst_backup_encryption_key() {
  printf '%s' "${SPST_BACKUP_KEY:-${BACKUP_ENCRYPTION_KEY:-}}"
}

spst_backup_require_openssl() {
  if ! command -v openssl >/dev/null 2>&1; then
    echo "Chýba openssl (potrebné na šifrovanie záloh)." >&2
    return 1
  fi
}

# Encrypt stdin → stdout. Key via env, never argv.
spst_backup_encrypt() {
  local key
  key="$(spst_backup_encryption_key)"
  openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:SPST_BACKUP_OPENSSL_PASS
}

spst_backup_decrypt() {
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass env:SPST_BACKUP_OPENSSL_PASS
}

spst_backup_prepare_crypto() {
  local env_name="${ASPNETCORE_ENVIRONMENT:-${DOTNET_ENVIRONMENT:-Development}}"
  local key
  key="$(spst_backup_encryption_key)"

  if [[ -n "$key" ]]; then
    if [[ ${#key} -lt 16 ]]; then
      echo "SPST_BACKUP_KEY must be at least 16 characters." >&2
      return 1
    fi
    spst_backup_require_openssl || return 1
    export SPST_BACKUP_OPENSSL_PASS="$key"
    export SPST_BACKUP_ENCRYPT=1
    return 0
  fi

  if [[ "$env_name" == "Production" || "${SPST_BACKUP_ALLOW_PLAINTEXT:-}" != "1" ]]; then
    echo "Set SPST_BACKUP_KEY (≥16) to encrypt dumps. Local plaintext only with SPST_BACKUP_ALLOW_PLAINTEXT=1." >&2
    return 1
  fi

  export SPST_BACKUP_ENCRYPT=0
  echo "  · plaintext dumps (SPST_BACKUP_ALLOW_PLAINTEXT=1)"
}
