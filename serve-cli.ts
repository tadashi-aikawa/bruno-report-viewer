import Bun, { serve } from "bun";
import { realpath } from "node:fs/promises";
import path from "node:path";
import {
  isAllowedHost,
  listensOnAllInterfaces,
  parseServeArgs,
  SERVE_USAGE,
  toBrowseUrl,
} from "./src/utils/serveArgs";

const parsed = parseServeArgs(Bun.argv.slice(2));
if (!parsed.ok) {
  console.error(parsed.error);
  console.error(SERVE_USAGE);
  process.exit(1);
}
const { reportPath, port, hostname, open: shouldOpen } = parsed.args;

const reportFile = Bun.file(reportPath);
const reportData = JSON.parse(await reportFile.text());
const reportLastModified = new Date(reportFile.lastModified).toUTCString();

const distDir = path.join(import.meta.dir, "dist");
// Resolved lazily and cached only on success, so building dist after startup still works.
let resolvedDistRoot: string | undefined;

/** Real path of the file to serve, only when it stays inside dist (symlinks resolved). */
async function resolveDistFile(pathname: string): Promise<string | undefined> {
  resolvedDistRoot ??= await realpath(distDir).catch(() => undefined);
  const distRoot = resolvedDistRoot;
  if (!distRoot) {
    return undefined;
  }
  // Map / -> /index.html, otherwise serve the file from dist
  const target = path.join(
    distRoot,
    pathname === "/" ? "index.html" : pathname,
  );
  const real = await realpath(target).catch(() => undefined);
  if (!real) {
    return undefined;
  }
  const relative = path.relative(distRoot, real);
  const outside =
    relative === ".." ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative);
  return outside ? undefined : real;
}

const server = serve({
  port,
  hostname,
  async fetch(req) {
    if (!isAllowedHost(req.headers.get("host"), hostname)) {
      return new Response("Forbidden", { status: 403 });
    }

    const url = new URL(req.url);

    if (url.pathname === "/api/report") {
      return Response.json(reportData, {
        headers: {
          "Last-Modified": reportLastModified,
          "Cache-Control": "no-store",
        },
      });
    }

    const filePath = await resolveDistFile(url.pathname);
    const file = filePath ? Bun.file(filePath) : undefined;
    if (file && (await file.exists())) {
      return new Response(file);
    }

    return new Response("Not Found", { status: 404 });
  },
});

const browseUrl = toBrowseUrl(hostname, server.port!);

if (shouldOpen) {
  // Append a unique query so the browser reloads the page instead of just
  // re-focusing an existing tab (which would keep showing a previous report).
  Bun.spawn(["open", `${browseUrl}/?t=${Date.now()}`]);
}

console.log(`Serving report at ${browseUrl}`);
if (listensOnAllInterfaces(hostname)) {
  console.warn(
    `Warning: listening on all interfaces (${hostname}). Anyone on your network can read the report.`,
  );
}
console.log("Press Ctrl+C to stop.");
