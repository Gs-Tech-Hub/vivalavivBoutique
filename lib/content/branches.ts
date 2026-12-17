import type { Branch } from "@prisma/client";

export const BRANCH_OPENING_HOURS =
  "Mon–Sat 9am–8pm; Sunday 11am–8pm";

export const BRANCH_DIRECTORY: Branch[] = [
  {
    id: "head-office",
    name: "VivLaViv Head Office",
    address: "11A 1st Ugbor, Benin City, Edo State, Nigeria",
    openingHours: BRANCH_OPENING_HOURS,
    phone: "+234 813 106 4022",
    email: "vivlaviv13@gmail.com",
    latitude: 6.2990255,
    longitude: 5.6151112,
    mapEmbedUrl: "https://maps.app.goo.gl/SdLbVq6EqdphvvXp8",
    imageFileId: "/images/head-office.jpeg",
    imageFileName: "head-office.jpeg",
    sortOrder: 1,
    published: true,
  },
  {
    id: "shoprite",
    name: "VivLaViv Shoprite",
    address: "Edo Mall, Benin City, Edo State, Nigeria",
    openingHours: BRANCH_OPENING_HOURS,
    phone: "+234 813 106 4022",
    email: "vivlaviv13@gmail.com",
    latitude: 6.3215168,
    longitude: 5.625856,
    mapEmbedUrl: "https://maps.app.goo.gl/N514NCE7EN8ThcF3A",
    imageFileId: "/images/shoprite.jpeg",
    imageFileName: "shoprite.jpeg",
    sortOrder: 2,
    published: true,
  },
  {
    id: "market-square",
    name: "VivLaViv Market Square",
    address: "Market Square, Benin City, Edo State, Nigeria",
    openingHours: BRANCH_OPENING_HOURS,
    phone: "+234 813 106 4022",
    email: "vivlaviv13@gmail.com",
    latitude: 6.2675075,
    longitude: 5.5808359,
    mapEmbedUrl: "https://maps.app.goo.gl/sfCLNycYc5EFRRs4A",
    imageFileId: "/images/branch-shop.jpeg",
    imageFileName: "branch-shop.jpeg",
    sortOrder: 3,
    published: true,
  },
];

export function getBranchDirectory(branches: Branch[]) {
  return branches.length > 0 ? branches : BRANCH_DIRECTORY;
}
