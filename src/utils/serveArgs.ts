import { match, P } from "ts-pattern";

export const DEFAULT_PORT = 3000;
export const DEFAULT_HOSTNAME = "127.0.0.1";
export const SERVE_USAGE =
  "Usage: bun serve <report.json> [port:3000] [--host <address>:127.0.0.1] [--open]";

export type ServeArgs = {
  reportPath: string;
  port: number;
  hostname: string;
  open: boolean;
};

export type ParseServeArgsResult =
  | { ok: true; args: ServeArgs }
  | { ok: false; error: string };

const HOST_FLAG = "--host";
const OPEN_FLAG = "--open";

/**
 * Parse `<report.json> [port] [--host <address>] [--open]`.
 * Flags may appear anywhere; the rest is read by position.
 */
export function parseServeArgs(argv: string[]): ParseServeArgsResult {
  const positionals: string[] = [];
  let hostname = DEFAULT_HOSTNAME;
  let open = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;

    if (arg === OPEN_FLAG) {
      open = true;
      continue;
    }

    if (arg === HOST_FLAG || arg.startsWith(`${HOST_FLAG}=`)) {
      const value =
        arg === HOST_FLAG ? argv[++i] : arg.slice(HOST_FLAG.length + 1);
      if (!value || value.startsWith("--")) {
        return { ok: false, error: `${HOST_FLAG} requires an address` };
      }
      hostname = value;
      continue;
    }

    positionals.push(arg);
  }

  const [reportPath, rawPort] = positionals;
  if (!reportPath) {
    return { ok: false, error: "<report.json> is required" };
  }

  const port = rawPort === undefined ? DEFAULT_PORT : parsePort(rawPort);
  if (port === undefined) {
    return { ok: false, error: `Invalid port: ${rawPort}` };
  }

  return { ok: true, args: { reportPath, port, hostname, open } };
}

function parsePort(raw: string): number | undefined {
  if (!/^\d+$/.test(raw)) {
    return undefined;
  }
  const port = Number(raw);
  return port <= 65535 ? port : undefined;
}

/**
 * Canonical form of a host name or IP address, without IPv6 brackets or zone ID.
 * e.g. `0:0:0:0:0:0:0:0` -> `::`, `[::]` -> `::`, `fe80::1%en0` -> `fe80::1`, `0` -> `0.0.0.0`
 */
function normalizeHostname(hostname: string): string {
  const unbracketed =
    hostname.startsWith("[") && hostname.endsWith("]")
      ? hostname.slice(1, -1)
      : hostname;
  const bare = unbracketed.includes(":")
    ? unbracketed.replace(/%.*$/, "")
    : unbracketed;
  const forUrl = bare.includes(":") ? `[${bare}]` : bare;
  try {
    const normalized = new URL(`http://${forUrl}`).hostname;
    return normalized.startsWith("[") ? normalized.slice(1, -1) : normalized;
  } catch {
    return bare;
  }
}

/** Whether the address accepts connections from other machines on any interface. */
export function listensOnAllInterfaces(hostname: string): boolean {
  const normalized = normalizeHostname(hostname);
  return normalized === "0.0.0.0" || normalized === "::";
}

/** Host part of a URL that reaches the given listening address from this machine. */
function toUrlHost(hostname: string): string {
  return match(normalizeHostname(hostname))
    .with("0.0.0.0", () => "127.0.0.1")
    .with("::", () => "[::1]")
    .with(P.string.includes(":"), (h) => `[${h}]`)
    .otherwise((h) => h);
}

/** URL to open in a browser on this machine for the given listening address. */
export function toBrowseUrl(hostname: string, port: number): string {
  return `http://${toUrlHost(hostname)}:${port}`;
}

const LOOPBACK_URL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/**
 * Whether a request with the given Host header may be answered.
 * Guards against DNS rebinding unless the server is exposed on all interfaces on purpose.
 */
export function isAllowedHost(
  hostHeader: string | null,
  listenHostname: string,
): boolean {
  if (listensOnAllInterfaces(listenHostname)) {
    return true;
  }
  if (!hostHeader || /[@/?#\\]/.test(hostHeader)) {
    return false;
  }

  let requestHost: string;
  try {
    requestHost = new URL(`http://${hostHeader}`).hostname;
  } catch {
    return false;
  }

  return (
    LOOPBACK_URL_HOSTS.includes(requestHost) ||
    requestHost === toUrlHost(listenHostname)
  );
}
