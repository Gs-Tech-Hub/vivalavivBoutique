import Reviews from "@/components/reviews";

export const metadata = {
  title: "Testimonials",
  description:
    "Read customer reviews about shopping for ladies’ fashion and children’s clothing at Viv La Viv Boutique in Benin City.",
  alternates: {
    canonical: "/reviews",
  },
};

export default function ReviewsPage() {
  return <Reviews />;
}
