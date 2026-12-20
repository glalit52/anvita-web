"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AtSign, Copy, Forward, Mail, Plus, Send, ShieldCheck, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { get, isLive, post } from "@/lib/api";
import { useApp, useSetting } from "@/lib/store";
import { runAgent } from "@/lib/simulate";

/** Medha's own email address: CC or forward Medha to delegate work, like a teammate. */
export function medhaAddress(workspaceName: string) {
  const slug = workspaceName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "workspace";
  return `medha@${slug}.anvita.ai`;
}

export function MedhaEmailCard() {
  const router = useRouter();
  const wsName = useApp((s) => s.workspaceInfo.name) || "Kesar Foods";
  const email = useApp((s) => s.profile.email);
  const domain = email.includes("@") ? email.split("@")[1] : "yourcompany.in";
  // Live mode: the server owns the address (workspace slugs carry a unique suffix).
  const [serverAddress, setServerAddress] = useState<string | null>(null);
  useEffect(() => {
    if (!isLive()) return;
    get<{ address: string }>("/medha-email")
      .then((r) => setServerAddress(r.address))
      .catch(() => setServerAddress(null));
  }, []);
  const address = serverAddress ?? medhaAddress(wsName);
  const [enabled, setEnabled] = useSetting("medhaEmail.enabled", true);
  const [companyOnly, setCompanyOnly] = useSetting("medhaEmail.companyOnly", true);
  const [replyExternal, setReplyExternal] = useSetting("medhaEmail.replyExternalNeedsApproval", true);
  const [extraRaw, setExtraRaw] = useSetting("medhaEmail.allowed", "[]");
  const [newSender, setNewSender] = useState("");
  let extra: string[] = [];
  try {
    extra = JSON.parse(extraRaw) as string[];
  } catch {
    extra = [];
  }

  const addSender = () => {
    const v = newSender.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) && !/^@[^@\s]+\.[^@\s]+$/.test(v)) return toast.error("Enter an email address or @domain");
    if (extra.includes(v)) return;
    setExtraRaw(JSON.stringify([...extra, v]));
    setNewSender("");
  };

  const sendTest = async () => {
    if (isLive()) {
      try {
        await post("/medha-email/test", {});
        toast.success(`Test email sent to ${address}`);
      } catch (e) {
        toast.error(`The server couldn't send a test: ${(e as Error).message}`);
      }
      return;
    }
    const s = useApp.getState();
    const text = "Can you find a 30-minute slot next week with the Gujarat distributor (rakesh@gujaratfoods.in) and me, and send the invite?";
    const id = s.createThread("Email: slot with Gujarat distributor");
    s.updateThread(id, { channel: "email", channelLabel: `Email · from ${s.profile.name}` });
    void runAgent(id, text);
    router.push(`/chat/${id}`);
  };

  return (
    <Card className="mb-6 overflow-hidden" data-testid="medha-email">
      <div className="flex flex-wrap items-start gap-3 bg-subtle p-4">
        <span className="flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
          <Mail className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold">
            Medha's email address {enabled ? <Badge variant="success">On</Badge> : <Badge>Off</Badge>}
          </p>
          <p className="text-[12.5px] text-muted-foreground">Email Medha like a teammate. CC it on a thread or forward an email with what you want done — it replies in the thread and asks before writing to anyone outside the company.</p>
        </div>
        <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Medha email address on" />
      </div>
      <div className="grid gap-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <code className="rounded-lg border border-border bg-card px-3 py-1.5 font-mono text-[13px]">{address}</code>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              navigator.clipboard?.writeText(address).catch(() => {});
              toast("Address copied");
            }}
          >
            <Copy /> Copy
          </Button>
          <Button size="sm" variant="outline" onClick={() => void sendTest()} disabled={!enabled}>
            <Send /> Send a test email
          </Button>
        </div>
        <div className="grid gap-2 text-[12.5px] sm:grid-cols-3">
          {[
            { icon: AtSign, t: "CC to delegate", d: "“@Medha find a slot with Rakesh next week” — Medha books it and replies all." },
            { icon: Forward, t: "Forward with a note", d: "Forward an invoice or a long thread and say what you need: a summary, a reply draft, a sheet." },
            { icon: ShieldCheck, t: "Same rules as chat", d: "Approval policies, memory and connected apps work exactly as they do in Ask Medha." },
          ].map((x) => (
            <div key={x.t} className="rounded-xl border border-border p-3">
              <p className="flex items-center gap-1.5 font-medium">
                <x.icon className="size-3.5 text-primary" /> {x.t}
              </p>
              <p className="mt-1 text-muted-foreground">{x.d}</p>
            </div>
          ))}
        </div>
        <div className="grid gap-3 rounded-xl border border-border p-3.5 text-[13px]">
          <label className="flex items-center justify-between gap-4">
            <span>
              Only accept email from people at <b>@{domain}</b>
              <span className="block text-[12px] text-muted-foreground">Mail from anyone else is ignored unless they're on the list below.</span>
            </span>
            <Switch checked={companyOnly} onCheckedChange={setCompanyOnly} aria-label="Only accept company email" />
          </label>
          <label className="flex items-center justify-between gap-4">
            <span>
              Ask before replying to people outside the company
              <span className="block text-[12px] text-muted-foreground">Medha drafts the reply and sends you an approval card.</span>
            </span>
            <Switch checked={replyExternal} onCheckedChange={setReplyExternal} aria-label="Ask before replying externally" />
          </label>
          <div>
            <p className="mb-1.5">Also accept email from</p>
            <div className="flex flex-wrap gap-1.5">
              {extra.map((x) => (
                <Badge key={x} variant="outline" className="gap-1.5 py-1">
                  {x}
                  <button type="button" aria-label={`Remove ${x}`} className="cursor-pointer rounded hover:text-danger" onClick={() => setExtraRaw(JSON.stringify(extra.filter((y) => y !== x)))}>
                    <Trash2 className="size-3" />
                  </button>
                </Badge>
              ))}
              {extra.length === 0 && <span className="text-[12px] text-muted-foreground">No one else yet.</span>}
            </div>
            <form
              className="mt-2 flex max-w-md gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                addSender();
              }}
            >
              <Input value={newSender} onChange={(e) => setNewSender(e.target.value)} placeholder="name@partner.com or @partner.com" aria-label="Allowed sender" />
              <Button type="submit" size="sm" variant="outline">
                <Plus /> Add
              </Button>
            </form>
          </div>
        </div>
      </div>
    </Card>
  );
}
