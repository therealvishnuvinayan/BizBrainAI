export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      ...options,
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        "X-BizBrain-Client": "web",
        ...options.headers,
      },
    });
  } catch {
    throw new ApiError(
      "Could not reach the workspace. Check your connection and try again.",
      0,
    );
  }
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail =
      typeof body.detail === "string"
        ? body.detail
        : Array.isArray(body.detail)
          ? body.detail.map((item: { msg: string }) => item.msg).join(". ")
          : "The request could not finish. Please try again.";
    if (
      response.status === 401 &&
      !["auth/login", "auth/register"].includes(path)
    )
      window.dispatchEvent(new Event("bizbrain:session-expired"));
    throw new ApiError(detail, response.status);
  }
  return body as T;
}

export function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}
