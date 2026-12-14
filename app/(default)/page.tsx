import SinglePageHome from "@/components/single";

export const metadata = {
  title: {
    absolute: "Viv La Viv Boutique | Ladies’ & Children’s Clothing in Benin City",
  },
  description:
    "Shop stylish ladies’ fashion and children’s clothing at Viv La Viv Boutique in Benin City, Edo State. Discover quality, comfort and great styles.",
  keywords: [
    "boutique in Benin City",
    "ladies’ clothing store in Benin City",
    "children’s clothing in Benin City",
    "fashion store in Benin City",
  ],
  alternates: {
    canonical: "/",
  },
};

export default async function Home() {
  return <SinglePageHome />;
}
