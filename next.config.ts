import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Character renders and gallery photos post the raw image through a
      // Server Action. Headroom over the 10MB gallery cap so an oversized file
      // is refused by the action with a readable error rather than by the
      // framework with a truncated-body failure.
      bodySizeLimit: "12mb",
    },
  },
  images: {
    /**
     * Next 16 refuses a LOCAL next/image source carrying any query string
     * unless it is allowed here. Every uploaded image in this project is
     * served from our own API with a `?v=<updatedAt>` buster, so the first
     * branding upload took down whichever page drew it: the club's home page
     * 500'd on the watermark with "using a query string which is not
     * configured in images.localPatterns".
     *
     * This is an ALLOWLIST. Adding it blocks every local path NOT named here,
     * so the list has to cover every directory next/image is ever pointed at,
     * not just the one that broke.
     */
    localPatterns: [
      {
        /**
         * Uploaded art: branding assets, gallery photos, patch art and
         * character renders. `search` is omitted rather than pinned because
         * the value is a timestamp; it changes on every upload and the option
         * matches exactly, with no wildcard. That widens the optimizer to any
         * query on these paths, which is the cost of the `?v=` scheme buying
         * immutable responses and a fresh URL per re-upload.
         */
        pathname: "/api/orgs/**",
      },
      // Everything below ships in the repo and is requested with no query at
      // all, so each is pinned to the empty search rather than left open.
      { pathname: "/brand/**", search: "" },
      { pathname: "/gallery/**", search: "" },
      { pathname: "/maps/**", search: "" },
    ],
  },
};

export default nextConfig;
