import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/lib/utils";

type CheckoutResultPageProps = {
  searchParams: Promise<{ tx_ref?: string; status?: string }>;
};

export const metadata = {
  title: "Checkout status",
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default async function CheckoutResultPage({
  searchParams,
}: CheckoutResultPageProps) {
  const params = await searchParams;
  const order = params.tx_ref
    ? await prisma.paymentOrder.findUnique({
        where: { txRef: params.tx_ref },
        include: { items: true },
      })
    : null;

  const isSuccessful = order?.status === "successful";
  const isFailed = order?.status === "failed";
  const wasCancelled = params.status === "cancelled";

  return (
    <section className="mx-auto w-full max-w-3xl grow px-4 py-20 sm:px-6">
      <div className="card-luxury p-8 text-center sm:p-12">
        <p className="section-subtitle mb-3">
          {isSuccessful
            ? "Payment received"
            : isFailed || wasCancelled
              ? "Checkout not completed"
              : "Payment confirmation"}
        </p>
        <h1 className="font-heading text-3xl font-light uppercase tracking-widest text-brand-charcoal">
          {isSuccessful
            ? "Thank you for your order"
            : isFailed || wasCancelled
              ? "Your payment was not completed"
              : "We are checking your payment"}
        </h1>
        <p className="mt-4 leading-7 text-brand-muted">
          {isSuccessful
            ? "Your payment has been verified. Please contact us on WhatsApp to arrange delivery or collection."
            : isFailed || wasCancelled
              ? "No successful payment was recorded for this checkout. You can return to the collections and try again."
              : "Your payment has not yet been confirmed. If you were charged, please contact the boutique with your order reference."}
        </p>

        {order && (
          <div className="mx-auto mt-8 max-w-xl border-t border-brand-border pt-6 text-left">
            <p className="mb-3 text-xs uppercase tracking-[0.2em] text-brand-muted">
              Order {order.txRef}
            </p>
            <ul className="space-y-2">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-4 text-sm">
                  <span>
                    {item.productName} × {item.quantity}
                  </span>
                  <span>
                    {formatPrice(item.unitPrice.mul(item.quantity).toString())}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-4 flex justify-between border-t border-brand-border pt-4 text-sm">
              <span>
                {order.deliveryMethod === "pickup" ? "Pick-up" : "Shipping"}
                {order.shippingEstimate ? ` · ${order.shippingEstimate}` : ""}
              </span>
              <span>{formatPrice(order.shippingFee.toString())}</span>
            </p>
            <p className="mt-2 flex justify-between font-medium">
              <span>Total</span>
              <span>{formatPrice(order.amount.toString())}</span>
            </p>
          </div>
        )}

        <Link href="/collections" className="btn btn-primary mt-8">
          Back to collections
        </Link>
      </div>
    </section>
  );
}
