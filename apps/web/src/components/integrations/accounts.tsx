"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import { useApp } from "@/lib/store";
import { appById } from "@/lib/mock/apps";
import type { Connection, ConnectedAccount } from "@/lib/types";
import { sleep } from "@/lib/utils";

const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/** Several accounts of the same app (e.g. sales@ and accounts@ Gmail). Medha uses the default unless told otherwise. */
export function AccountsSection({ conn }: { conn: Connection }) {
  const update = useApp((s) => s.updateConnection);
  const me = useApp((s) => s.profile);
  const [adding, setAdding] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const app = appById[conn.appId];
  const primary: ConnectedAccount = { id: "primary", account: conn.account || `${conn.connectedBy.split(" ")[0].toLowerCase()}@kesarfoods.in`, connectedBy: conn.connectedBy, connectedAt: conn.connectedAt, isDefault: !conn.accounts?.some((a) => a.isDefault) };
  const all = [primary, ...(conn.accounts ?? [])];
  const log = (action: string, target: string) => useApp.getState().log(action, `${app?.name ?? conn.appId} · ${target}`);

  const setDefault = (id: string) => {
    update(conn.appId, { accounts: (conn.accounts ?? []).map((a) => ({ ...a, isDefault: a.id === id })) });
    log("connection.default_account", all.find((a) => a.id === id)?.account ?? id);
    toast.success("Default account changed");
  };
  const remove = (a: ConnectedAccount) => {
    update(conn.appId, { accounts: (conn.accounts ?? []).filter((x) => x.id !== a.id) });
    log("connection.account_removed", a.account);
    toast(`${a.account} disconnected`);
  };
  const add = async () => {
    const acc = email.trim().toLowerCase();
    if (all.some((a) => a.account === acc)) {
      toast.error("That account is already connected");
      return;
    }
    setBusy(true);
    await sleep(900); // stands in for the provider's OAuth window
    update(conn.appId, { accounts: [...(conn.accounts ?? []), { id: crypto.randomUUID(), account: acc, connectedBy: me.name, connectedAt: "just now" }] });
    log("connection.account_added", acc);
    toast.success(`${acc} connected`);
    setBusy(false);
    setAdding(false);
    setEmail("");
  };

  return (
    <div className="mt-6" data-testid="connection-accounts">
      <div className="flex items-center justify-between">
        <Label>Accounts</Label>
        {!adding && (
          <Button size="sm" variant="ghost" onClick={() => setAdding(true)}>
            <Plus /> Add another account
          </Button>
        )}
      </div>
      <div className="mt-2 flex flex-col divide-y divide-border rounded-xl border border-border">
        {all.map((a) => (
          <div key={a.id} className="flex items-center gap-2 px-3 py-2 text-[13px]">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{a.account}</p>
              <p className="truncate text-[11.5px] text-muted-foreground">
                {a.connectedBy} · {a.connectedAt}
              </p>
            </div>
            {a.isDefault ? (
              <Badge variant="primary">Default</Badge>
            ) : (
              <Button size="sm" variant="ghost" className="h-7 px-2" aria-label={`Make ${a.account} the default`} onClick={() => setDefault(a.id === "primary" ? "" : a.id)}>
                <Star /> Make default
              </Button>
            )}
            {a.id !== "primary" && (
              <Button size="icon-sm" variant="ghost" className="hover:text-danger" aria-label={`Disconnect ${a.account}`} onClick={() => remove(a)}>
                <Trash2 />
              </Button>
            )}
          </div>
        ))}
      </div>
      {adding && (
        <div className="mt-2 flex flex-wrap items-end gap-2 rounded-xl bg-subtle p-3">
          <div className="grid min-w-48 flex-1 gap-1">
            <Label htmlFor="acc-email">Account to connect</Label>
            <Input id="acc-email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="accounts@kesarfoods.in" />
          </div>
          <Button variant="ghost" size="sm" onClick={() => setAdding(false)}>
            Cancel
          </Button>
          <Button size="sm" disabled={!validEmail(email) || busy} onClick={() => void add()}>
            {busy ? "Connecting…" : `Sign in with ${app?.name ?? "the app"}`}
          </Button>
        </div>
      )}
      <p className="mt-1.5 text-[11.5px] text-muted-foreground">Medha uses the default account unless you name another, e.g. “send it from accounts@”.</p>
    </div>
  );
}
