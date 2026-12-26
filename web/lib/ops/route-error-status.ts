import { isApiHttpError } from "@/lib/api/errors";
import type { HttpStatusCode } from "@/lib/routing/http-status";
import {
  isHttpStatusCode,
} from "@/lib/routing/http-status";

const STATUS_IN_MESSAGE =
  /\bAPI\s+(401|404|429|500|502|503)\b/i;
const BARE_STATUS = /\b(401|404|429|500|502|503)\b/;
const THROTTLE_COPY =
  /prekro[cč]en[yý]\s+limit\s+po[zž]iadaviek|too many requests|spoma[lľ]\s+na\s+chv[ií][lľ]u/i;

/** Map a route-boundary error to a known HTTP status page code. */
export function statusFromRouteError(error: Error): HttpStatusCode {
  if (isApiHttpError(error) && isHttpStatusCode(error.status)) {
    return error.status;
  }

  const message = error.message ?? "";
  const match =
    message.match(STATUS_IN_MESSAGE) ?? message.match(BARE_STATUS);
  if (match?.[1]) {
    const code = Number(match[1]);
    if (isHttpStatusCode(code)) return code;
  }

  if (THROTTLE_COPY.test(message)) return 429;
  return 500;
}
