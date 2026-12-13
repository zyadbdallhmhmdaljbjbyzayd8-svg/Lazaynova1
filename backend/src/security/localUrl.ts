const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

export function requireLoopbackHttpBaseUrl(
  value: string,
  setting: string,
  expectedPath = "/"
): string {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new Error(`${setting} is not a valid URL`);
  }

  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const actualPath = url.pathname.replace(/\/+$/, "") || "";
  const requiredPath = expectedPath.replace(/\/+$/, "") || "";

  if (
    url.protocol !== "http:" ||
    !LOOPBACK_HOSTS.has(hostname) ||
    url.username !== "" ||
    url.password !== "" ||
    url.search !== "" ||
    url.hash !== "" ||
    actualPath !== requiredPath
  ) {
    throw new Error(
      `${setting} must use HTTP loopback with the expected path and no credentials, query, or fragment`
    );
  }

  return url.toString().replace(/\/+$/, "");
}
