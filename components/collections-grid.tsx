"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatPrice, getCollectionDescription } from "@/lib/utils";
import { getShippingQuote, NIGERIAN_STATES } from "@/lib/shipping";
import CollectionMedia from "@/components/collection-media";

const CART_STORAGE_KEY = "vivlaviv-collections-cart";
const ITEMS_PER_PAGE = 10;

type Category = {
  id: string;
  name: string;
  slug: string;
};

type CollectionItem = {
  id: string;
  name: string;
  description: string | null;
  price: string | null;
  imageFileId: string | null;
  instagramReelUrl: string | null;
  tiktokReelUrl: string | null;
  categoryId: string;
  category: Category;
};

type PickupLocation = {
  id: string;
  name: string;
  address: string;
};

export default function CollectionsGrid({
  categories,
  items,
  pickupLocations,
}: {
  categories: Category[];
  items: CollectionItem[];
  pickupLocations: PickupLocation[];
}) {
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartLoaded, setCartLoaded] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState<"delivery" | "pickup">(
    "delivery",
  );
  const [pickupLocationId, setPickupLocationId] = useState(
    pickupLocations[0]?.id ?? "",
  );
  const [checkoutError, setCheckoutError] = useState("");
  const [checkingOut, setCheckingOut] = useState(false);
  const cartCountRef = useRef(0);
  const historyGuardActive = useRef(false);
  const checkoutRedirecting = useRef(false);

  const filteredItems = useMemo(() => {
    if (activeCategory === "all") return items;
    return items.filter((item) => item.categoryId === activeCategory);
  }, [activeCategory, items]);
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE));
  const visibleItems = filteredItems.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  );
  const shippingQuote =
    deliveryMethod === "pickup"
      ? getShippingQuote({ method: "pickup" })
      : city.trim() && state
        ? getShippingQuote({ method: "delivery", city, state })
        : null;

  const cartItems = items.filter((item) => cart[item.id] > 0);
  const cartSubtotal = cartItems.reduce(
    (total, item) =>
      total + Math.round(Number(item.price) * 100) * cart[item.id],
    0,
  ) / 100;
  const cartTotal = cartSubtotal + (shippingQuote?.fee ?? 0);
  const cartCount = cartItems.reduce((total, item) => total + cart[item.id], 0);
  cartCountRef.current = cartCount;

  useEffect(() => {
    const payableItemIds = new Set(
      items
        .filter((item) => item.price && Number(item.price) > 0)
        .map((item) => item.id),
    );
    const savedCart: Record<string, number> = {};

    try {
      const savedValue = window.localStorage.getItem(CART_STORAGE_KEY);
      const parsed: unknown = savedValue ? JSON.parse(savedValue) : null;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        for (const [id, quantity] of Object.entries(parsed)) {
          if (
            payableItemIds.has(id) &&
            typeof quantity === "number" &&
            Number.isInteger(quantity) &&
            quantity > 0 &&
            quantity <= 99
          ) {
            savedCart[id] = quantity;
          }
        }
      }
    } catch (error) {
      console.error("[collections cart] failed to restore saved cart", error);
    }

    setCart(savedCart);
    setCartLoaded(true);
  }, [items]);

  useEffect(() => {
    if (!cartLoaded) return;

    try {
      if (cartCount > 0) {
        window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
      } else {
        window.localStorage.removeItem(CART_STORAGE_KEY);
      }
    } catch (error) {
      console.error("[collections cart] failed to save cart", error);
    }
  }, [cart, cartCount, cartLoaded]);

  useEffect(() => {
    if (!cartLoaded) return;

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (cartCountRef.current === 0 || checkoutRedirecting.current) return;
      event.preventDefault();
      event.returnValue = "";
    }

    function handlePopState() {
      if (cartCountRef.current > 0 && !checkoutRedirecting.current) {
        const leave = window.confirm(
          "You have items in your cart. Your cart is saved on this device. Do you want to leave the collections?",
        );
        if (!leave) {
          window.history.pushState(
            { collectionsCartGuard: true },
            "",
            window.location.href,
          );
          historyGuardActive.current = true;
          return;
        }
      }

      historyGuardActive.current = false;
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("popstate", handlePopState);
    };
  }, [cartLoaded]);

  useEffect(() => {
    if (!cartLoaded || cartCount === 0 || historyGuardActive.current) return;

    window.history.pushState(
      { collectionsCartGuard: true },
      "",
      window.location.href,
    );
    historyGuardActive.current = true;
  }, [cartCount, cartLoaded]);

  function updateCart(itemId: string, quantity: number) {
    setCart((currentCart) => {
      const nextCart = { ...currentCart };
      if (quantity <= 0) {
        delete nextCart[itemId];
      } else {
        nextCart[itemId] = quantity;
      }
      return nextCart;
    });
    if (quantity > 0) setCartOpen(true);
  }

  async function handleCheckout(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCheckingOut(true);
    setCheckoutError("");

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          phone,
          delivery:
            deliveryMethod === "pickup"
              ? { method: "pickup", pickupLocationId }
              : { method: "delivery", shippingAddress, city, state },
          items: cartItems.map((item) => ({
            id: item.id,
            quantity: cart[item.id],
          })),
        }),
      });
      const result = (await response.json().catch(() => null)) as
        | { url?: string; error?: string }
        | null;

      if (!response.ok || !result?.url) {
        setCheckoutError(
          result?.error ?? "Could not start checkout. Please try again.",
        );
        setCheckingOut(false);
        return;
      }

      const paymentUrl = new URL(result.url);
      if (
        paymentUrl.protocol !== "https:" ||
        paymentUrl.hostname !== "checkout.flutterwave.com"
      ) {
        throw new Error("Flutterwave returned an invalid checkout URL.");
      }
      checkoutRedirecting.current = true;
      window.location.assign(paymentUrl.toString());
    } catch (error) {
      setCheckoutError(
        error instanceof Error
          ? error.message
          : "Could not start checkout. Please try again.",
      );
      setCheckingOut(false);
    }
  }

  return (
    <>
      <div className="mb-12 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            setActiveCategory("all");
            setCurrentPage(1);
          }}
          className={`px-4 py-2 text-xs uppercase tracking-[0.2em] transition duration-300 ${
            activeCategory === "all"
              ? "bg-brand-primary text-white"
              : "border border-brand-border bg-white text-brand-text hover:border-brand-secondary"
          }`}
        >
          All
        </button>
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            onClick={() => {
              setActiveCategory(category.id);
              setCurrentPage(1);
            }}
            className={`px-4 py-2 text-xs uppercase tracking-[0.2em] transition duration-300 ${
              activeCategory === category.id
                ? "bg-brand-primary text-white"
                : "border border-brand-border bg-white text-brand-text hover:border-brand-secondary"
            }`}
          >
            {category.name}
          </button>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <p className="text-center text-brand-muted">
          No items found in this category.
        </p>
      ) : (
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item, index) => {
            const description = getCollectionDescription(
              item.description,
              item.category.name,
            );

            return (
              <article
                key={item.id}
                className="group card-luxury overflow-hidden transition duration-500 hover:shadow-luxury"
                data-aos="fade-up"
                data-aos-delay={index * 50}
              >
                <div className="relative aspect-[4/5] overflow-hidden bg-brand-marble">
                  <CollectionMedia
                    name={item.name}
                    categoryName={item.category.name}
                    imageFileId={item.imageFileId}
                    instagramReelUrl={item.instagramReelUrl}
                    tiktokReelUrl={item.tiktokReelUrl}
                  />
                  <span className="absolute left-3 top-3 bg-brand-secondary/90 px-2.5 py-1 text-xs uppercase tracking-wider text-white">
                    {item.category.name}
                  </span>
                </div>
                <div className="p-5">
                  <h2 className="font-heading text-lg font-light uppercase tracking-wider text-brand-charcoal">
                    {item.name}
                  </h2>
                  {description && (
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-brand-muted">
                      {description}
                    </p>
                  )}
                  {formatPrice(item.price) && (
                    <p className="mt-3 text-lg font-medium text-brand-secondary">
                      {formatPrice(item.price)}
                    </p>
                  )}
                  {item.price && Number(item.price) > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateCart(item.id, (cart[item.id] ?? 0) + 1)
                      }
                      disabled={(cart[item.id] ?? 0) >= 99}
                      className="btn btn-primary mt-4 w-full text-sm disabled:opacity-50"
                    >
                      {cart[item.id]
                        ? `Add another (${cart[item.id]} in cart)`
                        : "Add to cart"}
                    </button>
                  )}
                  <div className="mt-3 flex justify-end">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(`Hi! I'm interested in the ${item.name} collection. Can you tell me more details?`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Ask about ${item.name} on WhatsApp`}
                      title="Ask about this item on WhatsApp"
                      className="inline-flex items-center gap-2 rounded-full px-2 py-1 text-brand-muted transition hover:bg-green-50 hover:text-green-700"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        className="h-7 w-7"
                      >
                        <path
                          d="M20 11.6a8 8 0 0 1-11.8 7l-4.2 1.1 1.1-4.1A8 8 0 1 1 20 11.6Z"
                          stroke="currentColor"
                          strokeWidth="1.7"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M9 8.5c.3-.6.7-.5 1-.1l.7 1.2c.2.3.1.6-.2.9l-.5.5c.6 1.1 1.4 1.9 2.5 2.4l.5-.6c.2-.3.5-.3.8-.2l1.2.6c.4.2.5.6.2 1-.4.7-1 1-1.8 1-2.2 0-5.7-3.1-5.7-5.3 0-.6.4-1.1 1.3-1.4Z"
                          fill="currentColor"
                        />
                      </svg>
                      <span className="text-[11px] leading-none">
                        Ask about this item
                      </span>
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {filteredItems.length > ITEMS_PER_PAGE && (
        <nav
          aria-label="Collection item pages"
          className="mt-10 flex items-center justify-between gap-4"
        >
          <button
            type="button"
            onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
            disabled={currentPage === 1}
            className="btn btn-secondary disabled:opacity-50"
          >
            Previous
          </button>
          <span aria-live="polite" className="text-sm text-brand-muted">
            Page {currentPage} of {totalPages} · Showing{" "}
            {(currentPage - 1) * ITEMS_PER_PAGE + 1}-
            {Math.min(currentPage * ITEMS_PER_PAGE, filteredItems.length)} of{" "}
            {filteredItems.length}
          </span>
          <button
            type="button"
            onClick={() =>
              setCurrentPage((page) => Math.min(totalPages, page + 1))
            }
            disabled={currentPage === totalPages}
            className="btn btn-secondary disabled:opacity-50"
          >
            Next
          </button>
        </nav>
      )}

      {cartCount > 0 && (
        <div className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm">
          {cartOpen && (
            <section
              id="collections-cart-panel"
              aria-label="Shopping cart"
              className="card-luxury mb-3 max-h-[75vh] overflow-y-auto bg-white p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-heading text-xl font-light uppercase tracking-wider text-brand-charcoal">
                  Your cart
                </h2>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  aria-label="Close cart"
                  className="flex h-9 w-9 items-center justify-center text-xl text-brand-muted hover:text-brand-charcoal"
                >
                  ×
                </button>
              </div>

              <ul className="mt-3 max-h-56 divide-y divide-brand-border overflow-y-auto">
                {cartItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-brand-charcoal">
                        {item.name}
                      </p>
                      <p className="text-xs text-brand-muted">
                        {formatPrice(item.price)} each
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateCart(item.id, cart[item.id] - 1)}
                        aria-label={`Remove one ${item.name}`}
                        className="h-8 w-8 border border-brand-border text-brand-charcoal"
                      >
                        −
                      </button>
                      <span className="min-w-4 text-center text-sm">
                        {cart[item.id]}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCart(item.id, cart[item.id] + 1)}
                        disabled={cart[item.id] >= 99}
                        aria-label={`Add one ${item.name}`}
                        className="h-8 w-8 border border-brand-border text-brand-charcoal disabled:opacity-50"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCart(item.id, 0)}
                        aria-label={`Remove ${item.name} from cart`}
                        className="ml-1 text-xs uppercase tracking-wider text-brand-primary underline"
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-3 space-y-2 border-t border-brand-border pt-3 text-sm text-brand-charcoal">
                <p className="flex justify-between">
                  <span>Items</span>
                  <span>{formatPrice(cartSubtotal)}</span>
                </p>
                <p className="flex justify-between">
                  <span>Shipping</span>
                  <span>
                    {shippingQuote
                      ? formatPrice(shippingQuote.fee)
                      : "Enter destination"}
                  </span>
                </p>
                {shippingQuote && (
                  <p className="text-xs text-brand-muted">
                    Estimated delivery: {shippingQuote.estimate}
                  </p>
                )}
                <p className="flex justify-between border-t border-brand-border pt-2 font-medium">
                  <span>Total</span>
                  <span>{formatPrice(cartTotal)}</span>
                </p>
              </div>

              <form onSubmit={handleCheckout} className="mt-4">
                <fieldset>
                  <legend className="mb-2 text-sm text-brand-muted">
                    Delivery method
                  </legend>
                  <div className="flex flex-wrap gap-4 text-sm text-brand-charcoal">
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="delivery-method"
                        value="delivery"
                        checked={deliveryMethod === "delivery"}
                        onChange={() => setDeliveryMethod("delivery")}
                      />
                      Ship to me
                    </label>
                    {pickupLocations.length > 0 && (
                      <label className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="delivery-method"
                          value="pickup"
                          checked={deliveryMethod === "pickup"}
                          onChange={() => setDeliveryMethod("pickup")}
                        />
                        Pick up in store (free)
                      </label>
                    )}
                  </div>
                </fieldset>

                <label
                  htmlFor="checkout-email"
                  className="mb-1 block text-sm text-brand-muted"
                >
                  Email for your payment receipt
                </label>
                <input
                  id="checkout-email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="form-input w-full"
                  placeholder="you@example.com"
                />
                <label
                  htmlFor="checkout-phone"
                  className="mb-1 mt-3 block text-sm text-brand-muted"
                >
                  Phone number
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  autoComplete="tel"
                  required
                  minLength={7}
                  maxLength={25}
                  pattern="[+0-9().\s-]+"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  className="form-input w-full"
                  placeholder="+234 800 000 0000"
                />
                {deliveryMethod === "delivery" ? (
                  <>
                    <label
                      htmlFor="checkout-shipping-address"
                      className="mb-1 mt-3 block text-sm text-brand-muted"
                    >
                      Street address and area
                    </label>
                    <textarea
                      id="checkout-shipping-address"
                      autoComplete="shipping street-address"
                      required
                      minLength={5}
                      maxLength={500}
                      value={shippingAddress}
                      onChange={(event) => setShippingAddress(event.target.value)}
                      className="form-textarea w-full"
                      rows={3}
                      placeholder="Street address and area"
                    />
                    <label
                      htmlFor="checkout-city"
                      className="mb-1 mt-3 block text-sm text-brand-muted"
                    >
                      City
                    </label>
                    <input
                      id="checkout-city"
                      autoComplete="address-level2"
                      required
                      maxLength={100}
                      value={city}
                      onChange={(event) => setCity(event.target.value)}
                      className="form-input w-full"
                      placeholder="e.g. Benin City"
                    />
                    <label
                      htmlFor="checkout-state"
                      className="mb-1 mt-3 block text-sm text-brand-muted"
                    >
                      State
                    </label>
                    <select
                      id="checkout-state"
                      autoComplete="address-level1"
                      required
                      value={state}
                      onChange={(event) => setState(event.target.value)}
                      className="form-select w-full"
                    >
                      <option value="">Select a state</option>
                      {NIGERIAN_STATES.map((stateName) => (
                        <option key={stateName} value={stateName}>
                          {stateName}
                        </option>
                      ))}
                    </select>
                  </>
                ) : (
                  <>
                    <label
                      htmlFor="checkout-pickup-location"
                      className="mb-1 mt-3 block text-sm text-brand-muted"
                    >
                      Pick-up location
                    </label>
                    <select
                      id="checkout-pickup-location"
                      required
                      value={pickupLocationId}
                      onChange={(event) => setPickupLocationId(event.target.value)}
                      className="form-select w-full"
                    >
                      {pickupLocations.map((location) => (
                        <option key={location.id} value={location.id}>
                          {location.name} — {location.address}
                        </option>
                      ))}
                    </select>
                  </>
                )}
                <button
                  type="submit"
                  disabled={checkingOut}
                  className="btn btn-primary mt-3 w-full disabled:opacity-50"
                >
                  {checkingOut ? "Redirecting..." : "Checkout"}
                </button>
              </form>
              {checkoutError && (
                <p role="alert" className="mt-3 text-sm text-brand-primary">
                  {checkoutError}
                </p>
              )}
            </section>
          )}

          <button
            type="button"
            onClick={() => setCartOpen((isOpen) => !isOpen)}
            aria-expanded={cartOpen}
            aria-controls="collections-cart-panel"
            className="flex w-full items-center justify-between gap-4 rounded-full bg-brand-primary px-5 py-3 text-left text-white shadow-xl transition hover:bg-[#8c151a]"
          >
            <span className="flex items-center gap-3">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
              >
                <path
                  d="M3 4h2l2.2 10.1a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 2-1.6L21 8H6"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="10" cy="20" r="1" fill="currentColor" />
                <circle cx="18" cy="20" r="1" fill="currentColor" />
              </svg>
              <span className="text-sm font-medium">
                Cart · {cartCount} {cartCount === 1 ? "item" : "items"}
              </span>
            </span>
            <span className="text-sm font-semibold">
              {formatPrice(cartSubtotal)}
              {shippingQuote ? ` + ${formatPrice(shippingQuote.fee)} delivery` : ""}
            </span>
          </button>
        </div>
      )}
    </>
  );
}
