"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function OrderActions({
  id,
  txRef,
  status,
  delivered,
  archived,
}: {
  id: string;
  txRef: string;
  status: string;
  delivered: boolean;
  archived: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function updateOrder(
    payload: { action: "delivered"; delivered: boolean } | {
      action: "archived";
      archived: boolean;
    },
  ) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setError(result?.error ?? "Could not update order.");
        setBusy(false);
        return;
      }
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not update order.",
      );
      setBusy(false);
    }
  }

  async function deleteOrder() {
    if (
      !window.confirm(
        `Permanently delete order ${txRef} (${status}) and its order lines? This cannot be undone.`,
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/orders/${id}`, {
        method: "DELETE",
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setError(result?.error ?? "Could not delete order.");
        setBusy(false);
        return;
      }
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not delete order.",
      );
      setBusy(false);
    }
  }

  return (
    <div className="border-t border-brand-border pt-4">
      <div className="flex flex-wrap gap-2">
        {status === "successful" && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              updateOrder({ action: "delivered", delivered: !delivered })
            }
            className="rounded-lg border border-green-700 px-3 py-2 text-sm text-green-800 transition hover:bg-green-50 disabled:opacity-50"
          >
            {delivered ? "Undo delivered" : "Mark delivered"}
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            updateOrder({ action: "archived", archived: !archived })
          }
          className="rounded-lg border border-brand-border px-3 py-2 text-sm text-brand-charcoal transition hover:border-brand-secondary disabled:opacity-50"
        >
          {archived ? "Restore from archive" : "Archive"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={deleteOrder}
          className="rounded-lg border border-red-300 px-3 py-2 text-sm text-red-700 transition hover:bg-red-50 disabled:opacity-50"
        >
          Delete permanently
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
