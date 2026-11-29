import { NextRequest, NextResponse } from "next/server";
import { backendUrl } from "@/lib/backend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const route = path.join("/");
  if (
    !/^(auth\/(register|login|logout|me|profile|password)|workspace(\/orders(\/[0-9]+)?|\/investigations(\/[a-f0-9-]+)?)?)$/.test(
      route,
    )
  ) {
    return NextResponse.json({ detail: "Not found." }, { status: 404 });
  }
  const mutation = request.method !== "GET";
  const expectedOrigin =
    process.env.APP_ORIGIN ||
    `${request.nextUrl.protocol}//${request.headers.get("host")}`;
  if (
    mutation &&
    (request.headers.get("x-bizbrain-client") !== "web" ||
      (request.headers.get("origin") &&
        request.headers.get("origin") !== expectedOrigin))
  ) {
    return NextResponse.json(
      { detail: "This request must come from your workspace." },
      { status: 403 },
    );
  }
  let body: string | undefined;
  if (mutation) {
    if (Number(request.headers.get("content-length") || 0) > 16384) {
      return NextResponse.json(
        { detail: "Request is too large." },
        { status: 413 },
      );
    }
    body = await request.text();
    if (Buffer.byteLength(body) > 16384)
      return NextResponse.json(
        { detail: "Request is too large." },
        { status: 413 },
      );
  }
  const headers = new Headers({
    "Content-Type": "application/json",
    "X-BizBrain-Client": "web",
  });
  const token = request.cookies.get("bizbrain_session")?.value;
  if (token)
    headers.set("Cookie", `bizbrain_session=${encodeURIComponent(token)}`);
  try {
    const upstream = await fetch(
      `${backendUrl()}/api/v1/${route}${request.nextUrl.search}`,
      {
        method: request.method,
        headers,
        body,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(115_000),
      },
    );
    const response = new NextResponse(upstream.body, {
      status: upstream.status,
    });
    response.headers.set("Content-Type", "application/json");
    response.headers.set("Cache-Control", "no-store");
    for (const cookie of upstream.headers.getSetCookie()) {
      // Secure follows the public request, even when the private upstream uses HTTP.
      response.headers.append(
        "Set-Cookie",
        request.nextUrl.protocol === "https:" && !/; secure/i.test(cookie)
          ? `${cookie}; Secure`
          : cookie,
      );
    }
    const retryAfter = upstream.headers.get("retry-after");
    if (retryAfter) response.headers.set("Retry-After", retryAfter);
    return response;
  } catch {
    return NextResponse.json(
      {
        detail:
          "The workspace service is unavailable. Please try again shortly.",
      },
      { status: 503 },
    );
  }
}

export { proxy as GET, proxy as POST, proxy as PATCH, proxy as DELETE };
