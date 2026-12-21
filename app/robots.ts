import type { MetadataRoute } from "next";

/** The front page is for search engines; the portal behind the login is not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: [
        "/",
        "/login",
        "/packages",
        "/blog",
        "/psycho-test",
        "/rrb-alp-psycho-test",
        "/rrb-alp-cbt-2-mock-test",
        "/rrb-station-master-psycho-test",
        "/rrb-section-controller-psycho-test",
        "/metro-psycho-test",
        "/terms",
        "/privacy",
        "/refund-policy",
      ],
      disallow: ["/admin", "/staff", "/dashboard", "/test", "/tests", "/mock", "/mocks", "/practice", "/cbt", "/results", "/profile", "/api", "/auth", "/forgot"],
    },
    sitemap: "https://kautilyaonline.com/sitemap.xml",
  };
}
