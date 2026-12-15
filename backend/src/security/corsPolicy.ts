export function parseCorsOrigins(
  configuredOrigins: string | undefined,
  environment: string | undefined
): Set<string> {
  const isProduction = environment === "production";

  if (!configuredOrigins?.trim()) {
    if (isProduction) {
      throw new Error("CORS_ORIGINS must be configured in production");
    }

    return new Set(["http://localhost:5173"]);
  }

  const origins = configuredOrigins.split(",").map((origin) => origin.trim());

  if (origins.some((origin) => !origin || origin === "*")) {
    throw new Error("CORS_ORIGINS must contain explicit origins");
  }

  const normalized = new Set<string>();

  for (const origin of origins) {
    let url: URL;

    try {
      url = new URL(origin);
    } catch {
      throw new Error("CORS_ORIGINS contains an invalid origin");
    }

    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username !== "" ||
      url.password !== "" ||
      url.pathname !== "/" ||
      url.search !== "" ||
      url.hash !== "" ||
      (isProduction && url.protocol !== "https:")
    ) {
      throw new Error("CORS_ORIGINS contains an unsafe origin");
    }

    normalized.add(url.origin);
  }

  return normalized;
}
