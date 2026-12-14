import type { Branch } from "@prisma/client";

import { getImageUrl } from "@/lib/utils";
import { getSiteUrl } from "@/lib/seo";

export default function LocalBusinessSchema({
  branches,
}: {
  branches: Branch[];
}) {
  const siteUrl = getSiteUrl();
  const organizationId = `${siteUrl}/#organization`;
  const primaryBranch =
    branches.find((branch) => /head|flagship/i.test(branch.name)) || branches[0];

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: "Viv La Viv Boutique",
        url: siteUrl,
        ...(primaryBranch?.phone ? { telephone: primaryBranch.phone } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: "Viv La Viv Boutique",
        publisher: { "@id": organizationId },
      },
      ...branches.map((branch) => {
        const imagePath = getImageUrl(branch.imageFileId);

        return {
          "@type": "ClothingStore",
          "@id": `${siteUrl}/#branch-${encodeURIComponent(branch.id)}`,
          name: branch.name,
          url:
            branch.id === primaryBranch?.id
              ? siteUrl
              : `${siteUrl}/locations#branch-${encodeURIComponent(branch.id)}`,
          parentOrganization: { "@id": organizationId },
          ...(branch.phone ? { telephone: branch.phone } : {}),
          address: {
            "@type": "PostalAddress",
            streetAddress: branch.address,
            addressLocality: "Benin City",
            addressRegion: "Edo",
            addressCountry: "NG",
          },
          ...(branch.latitude != null && branch.longitude != null
            ? {
                geo: {
                  "@type": "GeoCoordinates",
                  latitude: branch.latitude,
                  longitude: branch.longitude,
                },
              }
            : {}),
          ...(imagePath && !imagePath.startsWith("data:")
            ? { image: new URL(imagePath, siteUrl).toString() }
            : {}),
        };
      }),
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
      }}
    />
  );
}
