import { readFile } from "node:fs/promises";
import http from "node:http";
import { drawChart, findTables, type Download } from "./app.ts";
import { UserError } from "./errors.ts";

const PUBLIC_DIR = new URL("../public/", import.meta.url);

const STATIC_FILES: Record<string, [file: string, type: string]> = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/style.css": ["style.css", "text/css; charset=utf-8"],
};

const MAX_BODY_BYTES = 10 * 1024 * 1024;

export interface ServerOptions {
  download?: Download;
}

export function createServer(options: ServerOptions = {}): http.Server {
  return http.createServer((request, response) => {
    handle(request, response, options).catch((error: unknown) => {
      if (error instanceof UserError) {
        sendJson(response, 400, { error: error.message });
      } else {
        console.error(error);
        sendJson(response, 500, {
          error:
            "Unexpected error. The details are in the terminal where the program runs.",
        });
      }
    });
  });
}

async function handle(
  request: http.IncomingMessage,
  response: http.ServerResponse,
  options: ServerOptions,
) {
  const url = new URL(request.url ?? "/", "http://localhost");

  if (request.method === "GET" && url.pathname in STATIC_FILES) {
    const [file, type] = STATIC_FILES[url.pathname];
    const body = await readFile(new URL(file, PUBLIC_DIR));
    response.writeHead(200, {
      "content-type": type,
      "cache-control": "no-cache",
    });
    response.end(body);
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/tables") {
    sendJson(
      response,
      200,
      await findTables(url.searchParams.get("url") ?? "", options.download),
    );
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/chart") {
    sendJson(response, 200, drawChart(await readJson(request)));
    return;
  }

  sendJson(response, 404, {
    error: `Not found: ${request.method} ${url.pathname}`,
  });
}

async function readJson(request: http.IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES)
      throw new UserError("The chart request is too large.");
    chunks.push(chunk as Buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new UserError("The chart request is not valid JSON.");
  }
}

function sendJson(
  response: http.ServerResponse,
  status: number,
  body: unknown,
) {
  if (response.headersSent) {
    response.end();
    return;
  }
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(body));
}
