"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

type State =
  | { kind: "ok"; storeName: string }
  | { kind: "wrong_account"; email: string }
  | { kind: "invalid" }
  | { kind: "expired" };

const MESSAGE = {
  invalid: "This invite link is no longer valid. Ask the store owner for a new one.",
  expired: "This invite link has expired. Ask the store owner for a new one.",
} as const;

export const AcceptInviteModal = ({ state, storeId, token }: { state: State; storeId: string; token: string }) => {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const leave = () => router.push("/");

  const accept = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/invite/${storeId}/${token}`, { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setLoading(false);
        const e = data?.error;
        return setError((typeof e === "string" ? e : e?.message) || "Something went wrong. Try again.");
      }
      router.push(`/${storeId}`);
      router.refresh();
    } catch {
      setLoading(false);
      setError("Could not reach the server. Try again.");
    }
  };

  if (state.kind !== "ok") {
    return (
      <Modal title="Store invite" description="" isOpen onClose={leave}>
        <div className="space-y-5">
          <p className="text-sm">
            {state.kind === "wrong_account"
              ? `This invite was sent to ${state.email}. Sign in with that email to join.`
              : MESSAGE[state.kind]}
          </p>
          <div className="flex justify-end">
            <Button type="button" variant="outline" onClick={leave}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={`Join ${state.storeName}?`} description="" isOpen onClose={leave}>
      <div className="space-y-5">
        <p className="text-sm">
          You have been invited as a teammate on <span className="font-medium">{state.storeName}</span>. You will be
          able to manage its products, orders, pages, and settings alongside the owner. Your own stores are not
          affected.
        </p>
        {error && (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={loading} onClick={leave}>
            Not now
          </Button>
          <Button type="button" disabled={loading} onClick={accept}>
            {loading ? "Joining..." : "Join store"}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
