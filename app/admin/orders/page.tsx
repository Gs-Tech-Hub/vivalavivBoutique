import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import OrderActions from "@/components/admin/order-actions";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/lib/utils";

const pageSize = 50;
const statusSchema = z.enum(["all", "pending", "successful", "failed"]);

export const metadata = {
  title: "Manage Orders",
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

function statusClass(status: string) {
  if (status === "successful") return "bg-green-100 text-green-800";
  if (status === "failed") return "bg-red-100 text-red-800";
  return "bg-amber-100 text-amber-800";
}

function ordersUrl(
  status: string,
  sort: string,
  page: number,
  archived: boolean,
) {
  const params = new URLSearchParams();
  if (status !== "all") params.set("status", status);
  if (sort !== "newest") params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  if (archived) params.set("archived", "true");
  const query = params.toString();
  return query ? `/admin/orders?${query}` : "/admin/orders";
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    sort?: string;
    page?: string;
    archived?: string;
  }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/admin/login");
  }

  const params = await searchParams;
  const statusResult = statusSchema.safeParse(params.status ?? "all");
  const status = statusResult.success ? statusResult.data : "all";
  const sort = params.sort === "status" ? "status" : "newest";
  const archived = params.archived === "true";
  const requestedPage = Number(params.page ?? 1);
  const safePage =
    Number.isSafeInteger(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const where = {
    archivedAt: archived ? { not: null } : null,
    ...(status !== "all" ? { status } : {}),
  };
  const totalOrders = await prisma.paymentOrder.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalOrders / pageSize));
  const page = Math.min(safePage, totalPages);
  const orders = await prisma.paymentOrder.findMany({
    where,
    include: { items: true },
    orderBy:
      sort === "status"
        ? [{ status: "asc" }, { createdAt: "desc" }]
        : { createdAt: "desc" },
    skip: (page - 1) * pageSize,
    take: pageSize,
  });

  return (
    <div className="space-y-8">
      <div>
        <p className="section-subtitle">Manage</p>
        <h1 className="mt-2 font-heading text-3xl font-light uppercase tracking-widest text-brand-charcoal">
          Orders
        </h1>
        <p className="mt-2 text-brand-muted">
          Customer contact, shipping, product, and payment details.
        </p>
      </div>

      <div className="card-luxury flex flex-wrap items-end justify-between gap-4 p-4">
        <form action="/admin/orders" className="flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="order-status"
              className="mb-1 block text-sm text-brand-muted"
            >
              Payment status
            </label>
            <select
              id="order-status"
              name="status"
              defaultValue={status}
              className="form-select"
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="successful">Successful</option>
              <option value="failed">Failed</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="order-sort"
              className="mb-1 block text-sm text-brand-muted"
            >
              Sort orders
            </label>
            <select
              id="order-sort"
              name="sort"
              defaultValue={sort}
              className="form-select"
            >
              <option value="newest">Newest first</option>
              <option value="status">Payment status</option>
            </select>
          </div>
          {archived && <input type="hidden" name="archived" value="true" />}
          <button type="submit" className="btn btn-primary">
            Filter
          </button>
        </form>

        <Link
          href={ordersUrl(status, sort, 1, !archived)}
          className="text-sm font-medium text-brand-primary underline"
        >
          {archived ? "View active orders" : "View archived orders"}
        </Link>
        <p className="w-full text-sm text-brand-muted">
          {totalOrders} {totalOrders === 1 ? "order" : "orders"} · showing up to{" "}
          {pageSize} per page
        </p>
      </div>

      {orders.length === 0 ? (
        <p className="card-luxury p-6 text-brand-muted">
          {archived ? "No archived orders found." : "No orders found."}
        </p>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => (
            <article key={order.id} className="card-luxury p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-brand-border pb-4">
                <div>
                  <p className="font-medium text-brand-charcoal">
                    Order {order.txRef}
                  </p>
                  <p className="mt-1 text-sm text-brand-muted">
                    {order.createdAt.toLocaleString("en-GB", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium uppercase tracking-wider ${statusClass(order.status)}`}
                  >
                    {order.status}
                  </span>
                  {order.deliveredAt && (
                    <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-medium uppercase tracking-wider text-blue-800">
                      Delivered
                    </span>
                  )}
                  {order.archivedAt && (
                    <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium uppercase tracking-wider text-gray-700">
                      Archived
                    </span>
                  )}
                </div>
              </div>

              <div className="grid gap-5 py-5 md:grid-cols-2">
                <section>
                  <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-secondary">
                    Customer
                  </h2>
                  <dl className="mt-3 space-y-2 text-sm">
                    <div>
                      <dt className="inline text-brand-muted">Email: </dt>
                      <dd className="inline break-all text-brand-charcoal">
                        <a className="underline" href={`mailto:${order.email}`}>
                          {order.email}
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt className="inline text-brand-muted">Phone: </dt>
                      <dd className="inline text-brand-charcoal">
                        {order.phone ? (
                          <a className="underline" href={`tel:${order.phone}`}>
                            {order.phone}
                          </a>
                        ) : (
                          "Not provided"
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-brand-muted">
                        {order.deliveryMethod === "pickup"
                          ? "Pick-up location"
                          : "Shipping address"}
                      </dt>
                      <dd className="mt-1 whitespace-pre-wrap text-brand-charcoal">
                        {order.shippingAddress || "Not provided"}
                      </dd>
                    </div>
                    {order.shippingEstimate && (
                      <div>
                        <dt className="inline text-brand-muted">
                          Delivery estimate:{" "}
                        </dt>
                        <dd className="inline text-brand-charcoal">
                          {order.shippingEstimate}
                        </dd>
                      </div>
                    )}
                  </dl>
                </section>

                <section>
                  <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-secondary">
                    Payment
                  </h2>
                  <dl className="mt-3 space-y-2 text-sm">
                    <div>
                      <dt className="inline text-brand-muted">
                        Shipping:{" "}
                      </dt>
                      <dd className="inline text-brand-charcoal">
                        {formatPrice(order.shippingFee.toString())}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline text-brand-muted">Total: </dt>
                      <dd className="inline font-semibold text-brand-charcoal">
                        {formatPrice(order.amount.toString())}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline text-brand-muted">Currency: </dt>
                      <dd className="inline text-brand-charcoal">
                        {order.currency}
                      </dd>
                    </div>
                    {order.flutterwaveTransactionId && (
                      <div>
                        <dt className="inline text-brand-muted">
                          Flutterwave transaction:{" "}
                        </dt>
                        <dd className="inline break-all text-brand-charcoal">
                          {order.flutterwaveTransactionId}
                        </dd>
                      </div>
                    )}
                  </dl>
                </section>
              </div>

              <section className="border-t border-brand-border pt-4">
                <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-secondary">
                  Products
                </h2>
                <ul className="mt-3 divide-y divide-brand-border">
                  {order.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                    >
                      {item.productId ? (
                        <Link
                          href={`/admin/collections?edit=${encodeURIComponent(item.productId)}`}
                          className="text-brand-primary underline"
                        >
                          {item.productName} × {item.quantity}
                        </Link>
                      ) : (
                        <span className="text-brand-charcoal">
                          {item.productName} × {item.quantity} (product no longer exists)
                        </span>
                      )}
                      <span className="text-brand-muted">
                        {formatPrice(
                          item.unitPrice.mul(item.quantity).toString(),
                        )}
                        <span className="ml-1 text-xs">
                          ({formatPrice(item.unitPrice.toString())} each)
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>

              <OrderActions
                id={order.id}
                txRef={order.txRef}
                status={order.status}
                delivered={Boolean(order.deliveredAt)}
                archived={Boolean(order.archivedAt)}
              />
            </article>
          ))}
        </div>
      )}

      {totalOrders > pageSize && (
        <nav
          aria-label="Order pages"
          className="flex items-center justify-between gap-4"
        >
          {page > 1 ? (
            <Link
              href={ordersUrl(status, sort, page - 1, archived)}
              className="btn btn-secondary"
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-brand-muted">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link
              href={ordersUrl(status, sort, page + 1, archived)}
              className="btn btn-secondary"
            >
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
