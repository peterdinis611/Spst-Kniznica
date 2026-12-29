# Per-service InternalApi keys for Production.
# Source from start-all / deploy gates. Do not execute as a standalone secrets dump.

SPST_INTERNAL_SERVICES=(
  AdminService
  AuthService
  AuthorService
  BookService
  BookingService
  CacheService
  CategoryService
  EmailService
  GatewayService
  LogService
  AnalyticsService
  MessagingService
  RoleService
  WorkersService
)

spst_short_to_service() {
  case "$1" in
    author) echo AuthorService ;;
    category) echo CategoryService ;;
    book) echo BookService ;;
    booking) echo BookingService ;;
    workers) echo WorkersService ;;
    messaging) echo MessagingService ;;
    cache) echo CacheService ;;
    auth) echo AuthService ;;
    admin) echo AdminService ;;
    email) echo EmailService ;;
    roles) echo RoleService ;;
    logs) echo LogService ;;
    analytics) echo AnalyticsService ;;
    gateway) echo GatewayService ;;
    *) echo "" ;;
  esac
}

spst_incoming_key_for() {
  local service="$1"
  local var="InternalApi__IncomingKey_${service}"
  printf '%s' "${!var:-}"
}

spst_outbound_targets_for() {
  local service="$1"
  local targets=(AdminService RoleService)
  if [[ "$service" != "LogService" ]]; then
    targets+=(LogService)
  fi
  case "$service" in
    BookingService)
      targets+=(BookService EmailService)
      ;;
    WorkersService)
      targets+=(BookingService)
      ;;
    BookService|AuthorService|CategoryService)
      targets+=(BookService)
      ;;
    AdminService)
      targets+=(EmailService LogService AnalyticsService)
      ;;
    AnalyticsService)
      targets+=(
        AuthService BookService CategoryService AuthorService BookingService
        WorkersService MessagingService CacheService EmailService RoleService
        LogService AdminService AnalyticsService GatewayService
      )
      ;;
  esac
  printf '%s\n' "${targets[@]}" | awk 'NF && !seen[$0]++'
}

# Apply least-privilege InternalApi env in the current process (call inside the service subshell).
spst_apply_internal_api_env() {
  local service="$1"
  local incoming
  incoming="$(spst_incoming_key_for "$service")"
  export InternalApi__RequirePerServiceKeys=true
  export InternalApi__IncomingKey="$incoming"
  export InternalApi__SharedKey=""
  export InternalApi__AllowInsecureDefaultKey=false

  local target key
  while IFS= read -r target; do
    [[ -z "$target" ]] && continue
    key="$(spst_incoming_key_for "$target")"
    export "InternalApi__OutboundKeys__${target}=${key}"
  done < <(spst_outbound_targets_for "$service")
}
