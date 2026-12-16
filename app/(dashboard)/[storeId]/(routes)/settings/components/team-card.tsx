"use client";

import { Copy, LogOut, Trash2, UserPlus, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-hot-toast";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { MemberSummary } from "@/lib/members";

import { SettingRow, SettingsModal, useOpen } from "./setting-row";

async function call(url: string, init?: RequestInit): Promise<{ data: any; error: string | null }> {
  try {
    const res = await fetch(url, init);
    const data = await res.json().catch(() => null);
    if (res.ok) return { data, error: null };
    const e = data?.error;
    return { data: null, error: (typeof e === "string" ? e : e?.message) || "Something went wrong. Try again." };
  } catch {
    return { data: null, error: "Could not reach the server. Try again." };
  }
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const InviteModal = ({
  storeId,
  onClose,
  onCreated,
}: {
  storeId: string;
  onClose: () => void;
  onCreated: (url: string, email: string) => void;
}) => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setError("");
    setLoading(true);
    const { data, error: err } = await call(`/api/${storeId}/members`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
    });
    setLoading(false);
    if (err || !data?.url) return setError(err ?? "Could not create the invite link. Try again.");
    onCreated(data.url, data.email);
  };

  return (
    <SettingsModal
      title="Invite a teammate"
      isOpen
      onClose={onClose}
      onSave={submit}
      loading={loading}
      error={error}
      saveDisabled={!email.trim()}
    >
      <div className="grid gap-2">
        <label htmlFor="invite-email" className="text-sm font-medium">
          Teammate&apos;s email
        </label>
        <Input
          id="invite-email"
          type="email"
          autoComplete="off"
          placeholder="teammate@example.com"
          value={email}
          disabled={loading}
          onChange={(e) => setEmail(e.target.value)}
        />
        <p className="text-sm text-muted-foreground">
          Teammates can manage products, orders, pages, and settings. Only you can manage teammates, transfer
          ownership, or delete this store.
        </p>
      </div>
    </SettingsModal>
  );
};

const InviteLinkModal = ({ url, email, onClose }: { url: string; email: string; onClose: () => void }) => {
  const copy = () =>
    navigator.clipboard.writeText(url).then(
      () => toast.success("Invite link copied."),
      () => toast.error("Could not copy. Select the text and copy it."),
    );

  return (
    <Modal title="Send this invite link" description="" isOpen onClose={onClose} className="sm:max-w-lg">
      <div className="space-y-6">
        <div className="grid gap-2">
          <div className="flex gap-2">
            <Input readOnly value={url} aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} />
            <Button type="button" variant="outline" size="icon" onClick={copy} aria-label="Copy link">
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Only {email} can accept it, valid for 7 days. Shown only once. Copy it now.
          </p>
        </div>
        <div className="flex justify-end">
          <Button type="button" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
};

const ManageTeamModal = ({
  members,
  removingId,
  onRemove,
  onClose,
}: {
  members: MemberSummary[];
  removingId: string | null;
  onRemove: (member: MemberSummary) => void;
  onClose: () => void;
}) => (
  <Modal title="Manage teammates" description="" isOpen onClose={onClose} className="max-h-[85dvh] overflow-y-auto overflow-x-hidden sm:max-w-lg">
    <div className="min-w-0 space-y-4">
      {members.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">No teammates or pending invites yet.</p>
      ) : (
        <div className="divide-y rounded-lg border">
          {members.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 text-sm sm:flex-nowrap sm:gap-4 sm:px-4">
              <div className="min-w-0 flex-1">
                <p className="break-all font-medium sm:truncate">{m.email}</p>
                <p className="text-xs text-muted-foreground">
                  {m.status === "active"
                    ? `Teammate · joined ${formatDate(m.acceptedAt ?? m.invitedAt)}`
                    : m.status === "expired"
                      ? `Invite expired · sent ${formatDate(m.invitedAt)}`
                      : `Pending invite · sent ${formatDate(m.invitedAt)}`}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={removingId === m.id}
                onClick={() => onRemove(m)}
                className="shrink-0 text-destructive hover:text-destructive"
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                {m.status === "active" ? "Remove" : "Revoke"}
              </Button>
            </div>
          ))}
        </div>
      )}
      <div className="flex justify-end">
        <Button type="button" variant="outline" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  </Modal>
);

const LeaveModal = ({ storeId, onClose }: { storeId: string; onClose: () => void }) => {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const leave = async () => {
    setError("");
    setLoading(true);
    const { error: err } = await call(`/api/${storeId}/members`, { method: "DELETE" });
    setLoading(false);
    if (err) return setError(err);
    toast.success("You left the store.");
    router.push("/");
    router.refresh();
  };

  return (
    <Modal title="Leave this store?" description="" isOpen onClose={onClose} className="sm:max-w-lg">
      <div className="space-y-5">
        <p className="text-sm">
          You will lose access to this store until the owner invites you again. Your own stores are not affected.
        </p>
        {error && (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={loading} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" variant="destructive" disabled={loading} onClick={leave}>
            {loading ? "Leaving..." : "Leave store"}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export const TeamRow = ({ storeId, isOwner }: { storeId: string; isOwner: boolean }) => {
  const [members, setMembers] = useState<MemberSummary[] | undefined>(undefined);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [created, setCreated] = useState<{ url: string; email: string } | null>(null);
  const inviteOpen = useOpen();
  const manageOpen = useOpen();
  const leaveOpen = useOpen();

  const load = useCallback(async () => {
    const { data } = await call(`/api/${storeId}/members`);
    setMembers(Array.isArray(data?.members) ? data.members : []);
  }, [storeId]);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async (member: MemberSummary) => {
    setRemovingId(member.id);
    const { error } = await call(`/api/${storeId}/members/${member.id}`, { method: "DELETE" });
    setRemovingId(null);
    if (error) return toast.error(error);
    toast.success(member.status === "active" ? "Teammate removed." : "Invite revoked.");
    load();
  };

  return (
    <>
      {isOwner ? (
        <SettingRow
          title="Teammates"
          summary={
            members === undefined
              ? "Loading..."
              : members.length === 0
                ? "Only you"
                : `${members.filter((m) => m.status === "active").length} active · ${members.filter((m) => m.status !== "active").length} pending`
          }
          action={
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={manageOpen.show}>
                <Users className="mr-1.5 h-4 w-4" />
                Manage
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={inviteOpen.show}>
                <UserPlus className="mr-1.5 h-4 w-4" />
                Invite
              </Button>
            </div>
          }
        />
      ) : (
        <SettingRow
          title="Teammates"
          summary="Teammate (full store access)"
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={leaveOpen.show}
              className="text-destructive hover:text-destructive"
            >
              <LogOut className="mr-1.5 h-4 w-4" />
              Leave store
            </Button>
          }
        />
      )}

      {inviteOpen.open && (
        <InviteModal
          storeId={storeId}
          onClose={inviteOpen.hide}
          onCreated={(url, email) => {
            inviteOpen.hide();
            setCreated({ url, email });
            load();
          }}
        />
      )}

      {created && (
        <InviteLinkModal url={created.url} email={created.email} onClose={() => setCreated(null)} />
      )}

      {manageOpen.open && (
        <ManageTeamModal
          members={members ?? []}
          removingId={removingId}
          onRemove={remove}
          onClose={manageOpen.hide}
        />
      )}

      {leaveOpen.open && <LeaveModal storeId={storeId} onClose={leaveOpen.hide} />}
    </>
  );
};
