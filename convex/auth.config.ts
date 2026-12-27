import type { AuthConfig } from "convex/server";

import { env } from "./_generated/server";

const jwks = env.BEACON_JWKS;
export default {
  providers: jwks
    ? [
        {
          type: "customJwt",
          issuer: "https://beacon.invalid",
          applicationID: "beacon-dashboard",
          algorithm: "ES256",
          jwks,
        },
      ]
    : [],
} satisfies AuthConfig;
