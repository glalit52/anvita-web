"use client";
import { WorkerIcon } from "@/components/ui/worker-icon";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeftRight, Check, ExternalLink, FileUp, KeyRound, Link2, Loader2, RefreshCw, Server, Share2, ShieldCheck, Unplug, User, Users, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select } from "@/components/ui/input";
import { Segmented } from "@/components/ui/tabs";
import { confirm } from "@/components/ui/confirm";
import { AppLogo } from "@/components/brand/app-logo";
import { useApp } from "@/lib/store";
import { appById } from "@/lib/apps";
import type { AppDef, Connection, McpServer } from "@/lib/types";
import { cn, sleep } from "@/lib/utils";
import { API_URL, del, isLive, post } from "@/lib/api";
import { load } from "@/lib/backend";
import { connectWithCredentials, startOAuth, testConnection } from "@/lib/connect";
import { importSpec, previewSpec } from "@/lib/custom-apis";


type Scope = Connection["scope"];
export const GROUPS = ["Marketing", "Finance", "Support", "Sales", "Operations", "Leadership"];

const scopeOptions: { v: Scope; icon: typeof Users; t: string; d: string }[] = [
  { v: "workspace", icon: Users, t: "Whole workspace", d: "Shared service account — best for Workers" },
  { v: "user", icon: User, t: "Just me", d: "Medha acts as you, with your permissions" },
  { v: "shared", icon: Share2, t: "Me + selected people", d: "Share your account with a team or group" },
];

function ScopePicker({ scope, onChange }: { scope: Scope; onChange: (s: Scope) => void }) {
  return (
    <div className="grid gap-2">
      {scopeOptions.map((o) => (
        <button key={o.v} type="button" onClick={() => onChange(o.v)} className={cn("flex items-center gap-3 rounded-xl border p-3 text-left cursor-pointer", scope === o.v ? "border-primary bg-primary-soft/40" : "border-border hover:bg-subtle")}>
          <o.icon className="size-4 text-muted-foreground" />
          <div className="flex-1">
            <p className="text-[13.5px] font-medium">{o.t}</p>
            <p className="text-[12px] text-muted-foreground">{o.d}</p>
          </div>
          {scope === o.v && <Check className="size-4 text-primary" />}
        </button>
      ))}
    </div>
  );
}

function GroupPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {GROUPS.map((g) => {
        const on = value.includes(g);
        return (
          <button key={g} type="button" onClick={() => onChange(on ? value.filter((x) => x !== g) : [...value, g])} className={cn("rounded-full border px-2.5 py-1 text-[12px] cursor-pointer", on ? "border-primary bg-primary-soft text-primary-soft-foreground" : "border-border text-muted-foreground hover:text-foreground")}>
            {on && "✓ "}
            {g}
          </button>
        );
      })}
    </div>
  );
}

function Permissions() {
  return (
    <div className="rounded-xl bg-subtle p-3 text-[12.5px]">
      <p className="font-medium">Medha will be able to</p>
      <ul className="mt-1.5 grid gap-1 text-muted-foreground">
        <li>• Read records and reports</li>
        <li>
          • Create and update records <span className="text-warning">(approval required by policy)</span>
        </li>
        <li className="text-danger">• Never delete records (blocked by policy)</li>
      </ul>
    </div>
  );
}

type Method = "oauth" | "key";

type GuideT = NonNullable<NonNullable<ReturnType<typeof useApp.getState>["appAuth"][string]>["guide"]>;

function SetupGuide({ app, guide }: { app: string; guide: GuideT }) {
  return (
    <details className="mt-3 rounded-xl border border-border bg-subtle/60 px-3 py-2.5 text-[12.5px]" open>
      <summary className="cursor-pointer font-medium">How to get your {app} credentials</summary>
      <ol className="mt-2 grid list-decimal gap-1.5 pl-5 text-muted-foreground">
        {guide.steps.map((s) => (
          <li key={s} className="break-words">{s}</li>
        ))}
      </ol>
      {guide.permissions && <p className="mt-2 text-muted-foreground">🔒 {guide.permissions}</p>}
      {guide.docsUrl && (
        <a href={guide.docsUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-primary hover:underline">
          {app} documentation <ExternalLink className="size-3" />
        </a>
      )}
    </details>
  );
}

/** For admins: what the server needs to offer "Sign in with …" for this app. */
function OAuthAdminGuide({ app, admin }: { app: string; admin: NonNullable<GuideT["oauthAdmin"]> }) {
  return (
    <details className="mt-3 rounded-xl border border-dashed border-border px-3 py-2.5 text-[12.5px]">
      <summary className="cursor-pointer font-medium">Enable “Sign in with {app}” (server admin)</summary>
      <ol className="mt-2 grid list-decimal gap-1.5 pl-5 text-muted-foreground">
        <li>Open the {admin.console}.</li>
        {admin.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
        <li>
          Redirect URI: <code className="break-all rounded bg-muted px-1 font-mono text-[11.5px]">{admin.redirectUri}</code>
        </li>
        <li>
          Set <code className="rounded bg-muted px-1 font-mono text-[11.5px]">{admin.env.join(" and ")}</code>
          {" "}
          on the API server and restart it.
        </li>
      </ol>
      {admin.docsUrl && (
        <a href={admin.docsUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-primary hover:underline">
          Provider documentation <ExternalLink className="size-3" />
        </a>
      )}
    </details>
  );
}

export function ConnectDialog({ app, onClose, returnTo }: { app: AppDef | null; onClose: () => void; returnTo?: string }) {
  const auth = useApp((s) => (app ? s.appAuth[app.id] : undefined));
  const [scope, setScope] = useState<Scope>("workspace");
  const [groups, setGroups] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [method, setMethod] = useState<Method | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  if (!app) return null;

  const live = isLive();
  const methods: { value: Method; label: string }[] = ([
        ...(auth?.oauth && auth.oauthConfigured ? [{ value: "oauth" as const, label: `Sign in with ${app.name}` }] : []),
        ...(auth?.apiKey ? [{ value: "key" as const, label: "API key" }] : []),
      ]);
  const m = method && methods.some((x) => x.value === method) ? method : (methods[0]?.value);
  const needed = m === "oauth" ? (auth?.oauthNeeds ?? []) : m === "key" ? (auth?.apiKey?.fields ?? []) : [];
  const missing = needed.some((f) => !(f as { optional?: boolean }).optional && !fields[f.key]?.trim());

  const reset = () => {
    setScope("workspace");
    setGroups([]);
    setMethod(null);
    setFields({});
    setError(null);
    setLoading(false);
  };
  const close = () => {
    reset();
    onClose();
  };

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      if (m === "oauth") {
        await startOAuth(app.id, { scope, sharedWith: scope === "shared" ? groups : undefined, returnTo: returnTo ?? window.location.pathname, extra: fields });
        return; // the browser is leaving for the provider
      } else if (m === "key") {
        await connectWithCredentials(app.id, scope, fields, scope === "shared" ? groups : undefined);
        toast.success(`${app.name} connected — using your live account`);
      } else throw new Error("Configure a provider authentication method first.");
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't connect");
      setLoading(false);
    }
  };

  return (
    <Dialog open={!!app} onOpenChange={(o) => !o && close()}>
      <DialogContent>
        <div className="-mx-6 -mt-6 rounded-t-2xl border-b border-border bg-gradient-to-b from-primary-soft/80 to-card px-6 pb-5 pt-7">
          <div className="flex items-center justify-center gap-3" aria-hidden>
            <AppLogo appId="medha" size={46} className="shadow-sm" />
            <span className="relative flex w-16 items-center">
              <span className="h-px w-full border-t-2 border-dashed border-primary/35" />
              <span className="absolute left-1/2 flex size-6 -translate-x-1/2 items-center justify-center rounded-full bg-card text-primary shadow-sm ring-1 ring-border">
                {loading ? <Loader2 className="size-3.5 animate-spin" /> : <ArrowLeftRight className="size-3.5" />}
              </span>
            </span>
            <AppLogo appId={app.id} size={46} className="shadow-sm" />
          </div>
          <DialogTitle className="mt-4 text-center">Connect {app.name}</DialogTitle>
          <DialogDescription className="mx-auto mt-1 max-w-sm text-center">{app.description}</DialogDescription>
          <ol className="mt-4 flex items-center justify-center gap-2 text-[11.5px] font-medium text-muted-foreground">
            {[m === "oauth" ? `Sign in to ${app.name}` : "Add credentials", "Medha verifies access", "Ready for workers"].map((label, i) => (
              <li key={label} className="flex items-center gap-2">
                {i > 0 && <span className="h-px w-4 bg-border" />}
                <span className={cn("flex size-4 items-center justify-center rounded-full text-[10px] font-semibold", i === 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{i + 1}</span>
                <span className={i === 0 ? "text-foreground" : ""}>{label}</span>
              </li>
            ))}
          </ol>
        </div>
        {(methods.length > 1) && (
          <div className="mt-5">
            <Segmented value={m!} onChange={(v) => { setMethod(v); setError(null); }} options={methods} />
          </div>
        )}
        {(m === "key") && auth?.apiKey && !auth.guide?.steps.length && <p className="mt-3 text-[12.5px] text-muted-foreground">{auth.apiKey.help}</p>}
        {(m === "key") && auth?.guide && auth.guide.steps.length > 0 && <SetupGuide app={app.name} guide={auth.guide} />}
        {(!m) && (
          <p className="mt-3 rounded-xl bg-subtle p-3 text-[12.5px] text-muted-foreground">
            Provider authentication is unavailable.
            {auth?.oauth && !auth.oauthConfigured && !auth.apiKey && ` Sign-in with ${app.name} isn't set up on this server yet.`}
            {!auth?.live && ` A live ${app.name} connector isn't available yet.`}
          </p>
        )}
        {(auth?.oauth) && !auth.oauthConfigured && auth.guide?.oauthAdmin && <OAuthAdminGuide app={app.name} admin={auth.guide.oauthAdmin} />}
        {needed.length > 0 && (
          <div className="mt-4 grid gap-3">
            {needed.map((f) => (
              <div key={f.key} className="grid gap-1.5">
                <Label htmlFor={`f-${f.key}`}>{f.label}</Label>
                <Input id={`f-${f.key}`} type={(f as { secret?: boolean }).secret ? "password" : "text"} autoComplete="off" value={fields[f.key] ?? ""} onChange={(e) => setFields({ ...fields, [f.key]: e.target.value })} placeholder={f.placeholder} />
              </div>
            ))}
          </div>
        )}
        <div className="mt-5 grid gap-2">
          <Label>Who is this connection for?</Label>
          <ScopePicker scope={scope} onChange={setScope} />
          {scope === "shared" && (
            <div className="mt-1 grid gap-1.5">
              <Label>Share with</Label>
              <GroupPicker value={groups} onChange={setGroups} />
            </div>
          )}
        </div>
        <div className="mt-4">
          <Permissions />
        </div>
        {error && (
          <p role="alert" className="mt-3 rounded-xl bg-danger-soft px-3 py-2.5 text-[12.5px] text-danger">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button disabled={!m || loading || missing || (scope === "shared" && groups.length === 0)} onClick={submit}>
            {loading ? <Loader2 className="animate-spin" /> : <KeyRound />} {(m === "oauth") ? `Continue to ${app.name}` : "Verify & connect"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ManageConnectionDrawer({ appId, onClose }: { appId: string | null; onClose: () => void }) {
  const conn = useApp((s) => s.connections.find((c) => c.appId === appId));
  const workers = useApp((s) => s.workers);
  const connect = useApp((s) => s.connectApp);
  const disconnect = useApp((s) => s.disconnectApp);
  const update = useApp((s) => s.updateConnection);
  const [testing, setTesting] = useState(false);
  const [reconnectOpen, setReconnectOpen] = useState(false);
  const live = isLive();
  const app = appId ? appById[appId] : null;
  const usedBy = workers.filter((w) => appId && w.apps.includes(appId));

  return (
    <Dialog open={!!appId && !!conn} onOpenChange={(o) => !o && onClose()}>
      <DialogContent side="right">
        {conn && app && (
          <>
            <div className="flex items-center gap-3 border-b border-border px-6 py-5">
              <AppLogo appId={conn.appId} size={40} />
              <div className="min-w-0 flex-1">
                <DialogTitle>{app.name}</DialogTitle>
                <DialogDescription>{app.description}</DialogDescription>
              </div>
              {(conn.mode) && <Badge variant={conn.mode === "live" ? "info" : "outline"}>{conn.mode === "live" ? "Live" : "Reconnect required"}</Badge>}
              <Badge variant={conn.status === "healthy" ? "success" : conn.status === "expired" ? "warning" : "danger"} className="mr-8 capitalize">
                {conn.status}
              </Badge>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5 scrollbar-thin">
              {conn.status !== "healthy" && (() => {
                const fix = setupLink(conn.statusDetail);
                return (
                  <div className={cn("mb-5 rounded-xl border p-3 text-[13px]", fix ? "border-warning/30 bg-warning-soft/60" : "border-danger/30 bg-danger-soft/60")}>
                    <p className="font-medium">{fix ? "Signed in — one setup step left" : conn.status === "expired" ? "The login has expired" : "Calls to this app are failing"}</p>
                    <p className="mt-0.5 break-words text-muted-foreground">
                      <LinkedText text={conn.statusDetail ?? (conn.status === "expired" ? "Reconnect to refresh the token. Runs that need it are paused." : "The provider returned errors for the last 12 calls. Reconnecting usually fixes revoked permissions.")} />
                    </p>
                    {fix && (
                      <a href={fix} target="_blank" rel="noreferrer" className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-foreground px-3 py-1.5 text-[12.5px] font-medium text-background hover:opacity-90">
                        Enable the API in Google Cloud <ExternalLink className="size-3.5" />
                      </a>
                    )}
                  </div>
                );
              })()}
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  ["Actions · 30d", conn.actionsUsed30d.toLocaleString("en-IN")],
                  ["Connected", conn.connectedAt],
                  ["By", conn.connectedBy.split(" ")[0]],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-muted/60 py-2.5">
                    <p className="text-[14px] font-semibold">{v}</p>
                    <p className="text-[11px] text-muted-foreground">{k}</p>
                  </div>
                ))}
              </div>
              {((
                <div className="mt-4 rounded-xl border border-border p-3 text-[12.5px]">
                  <p className="font-medium">{conn.mode === "live" ? `Connected account${conn.account ? ` · ${conn.account}` : ""}` : "Provider credentials required"}</p>
                  <p className="mt-0.5 break-words text-muted-foreground">{conn.mode === "live" ? (conn.status === "healthy" ? (conn.statusDetail ?? "Credentials stored encrypted") : "Credentials stored encrypted") : "Reconnect with your account to use real data."}</p>
                </div>
              ))}
              {((conn.appId === "slack" || conn.appId === "whatsapp")) && conn.mode === "live" && (
                <div className="mt-4 rounded-xl bg-subtle p-3 text-[12.5px]">
                  <p className="font-medium">{conn.appId === "slack" ? "Let people @mention Medha in Slack" : "Answer customers on WhatsApp"}</p>
                  <p className="mt-0.5 text-muted-foreground">{conn.appId === "slack" ? "In your Slack app → Event Subscriptions, set the request URL to:" : "In Meta for Developers → WhatsApp → Configuration, set the callback URL to (use your verify token):"}</p>
                  <code className="mt-1.5 block break-all rounded-lg bg-card px-2 py-1.5 font-mono text-[11.5px]">{`${API_URL}/v1/hooks/${conn.appId === "slack" ? "slack/events" : "whatsapp"}`}</code>
                  {conn.appId === "slack" && <p className="mt-1 text-muted-foreground">Subscribe to app_mention and message.im.</p>}
                  {conn.appId === "whatsapp" && <p className="mt-1 text-muted-foreground">Messages are answered by your live Worker whose channels include WhatsApp; handoffs land in the Inbox.</p>}
                </div>
              )}
              <div className="mt-6 grid gap-2">
                <Label>Who can use this connection</Label>
                <ScopePicker
                  scope={conn.scope}
                  onChange={(s) => {
                    update(conn.appId, { scope: s, sharedWith: s === "shared" ? conn.sharedWith ?? [] : undefined });
                    toast.success("Access updated");
                  }}
                />
                {conn.scope === "shared" && (
                  <div className="mt-1 grid gap-1.5">
                    <Label>Shared with</Label>
                    <GroupPicker value={conn.sharedWith ?? []} onChange={(v) => update(conn.appId, { sharedWith: v })} />
                  </div>
                )}
              </div>
              <div className="mt-6">
                <Permissions />
              </div>
              <div className="mt-6">
                <Label>Used by Workers</Label>
                <div className="mt-2 flex flex-col gap-1.5">
                  {usedBy.length === 0 && <p className="text-[12.5px] text-muted-foreground">Only used by Ask Medha chats.</p>}
                  {usedBy.map((w) => (
                    <div key={w.id} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-[13px]">
                      <WorkerIcon emoji={w.emoji} color={w.color} size={22} />
                      <span className="flex-1">{w.name}</span>
                      <Badge variant="outline" className="capitalize">
                        {w.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-t border-border px-6 py-4">
              <Button
                variant="ghost"
                className="text-danger hover:bg-danger-soft"
                onClick={async () => {
                  const ok = await confirm({
                    title: `Disconnect ${app.name}?`,
                    description: usedBy.length ? `${usedBy.length} Worker(s) use this app and will pause until it is reconnected.` : "Medha will no longer be able to read or act in this app.",
                    confirmLabel: "Disconnect",
                    danger: true,
                  });
                  if (!ok) return;
                  disconnect(conn.appId);
                  toast(`${app.name} disconnected`);
                  onClose();
                }}
              >
                <Unplug /> Disconnect
              </Button>
              <div className="flex gap-2">
                {((
                  <Button
                    variant="outline"
                    disabled={testing}
                    onClick={async () => {
                      setTesting(true);
                      try {
                        const r = await testConnection(conn.appId);
                        if (r.ok) toast.success(r.detail);
                        else toast.error(r.detail);
                      } catch (e) {
                        toast.error(e instanceof Error ? e.message : "Test failed");
                      } finally {
                        setTesting(false);
                      }
                    }}
                  >
                    {testing ? <Loader2 className="animate-spin" /> : <Check />} Test
                  </Button>
                ))}
                <Button
                  variant={conn.status === "healthy" ? "outline" : "default"}
                  onClick={() => setReconnectOpen(true)}
                >
                  <RefreshCw /> {conn.mode !== "live" ? "Use my account" : "Reconnect"}
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
      <ConnectDialog app={reconnectOpen ? app : null} onClose={() => setReconnectOpen(false)} />
    </Dialog>
  );
}

const validUrl = (u: string) => /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(u.trim());

export function AddMcpDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const add = useApp((s) => s.addMcpServer);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [auth, setAuth] = useState<McpServer["auth"]>("oauth");
  const [token, setToken] = useState("");
  const [test, setTest] = useState<"idle" | "running" | "ok" | "fail">("idle");
  const [tools, setTools] = useState(0);
  const urlError = url && !validUrl(url) ? "Enter a full URL starting with https://" : "";

  const reset = () => {
    setName("");
    setUrl("");
    setAuth("oauth");
    setToken("");
    setTest("idle");
  };

  const [liveError, setLiveError] = useState<string | null>(null);

  /** Live mode: the server connects, lists tools and stores the server; failures are rolled back so you can fix and retry. */
  const addLive = async () => {
    setTest("running");
    setLiveError(null);
    try {
      const r = await post<McpServer & { lastError?: string | null }>("/mcp-servers", { name: name.trim(), url: url.trim(), auth, token: token || undefined });
      if (r.status !== "healthy") {
        await del(`/mcp-servers/${r.id}`);
        setLiveError(r.lastError ?? "Couldn't reach the server");
        setTest("fail");
        return;
      }
      await load.mcp();
      toast.success(`${r.name} added — ${r.tools} tools available to Medha`);
      reset();
      onOpenChange(false);
    } catch (e) {
      setLiveError(e instanceof Error ? e.message : "Couldn't add the server");
      setTest("fail");
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent>
        <DialogTitle className="flex items-center gap-2">
          <Server className="size-5 text-primary" /> Add MCP server
        </DialogTitle>
        <DialogDescription className="mt-1">Give Medha and your Workers the tools exposed by any remote MCP server.</DialogDescription>
        <div className="mt-5 grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="mcp-name">Name</Label>
            <Input id="mcp-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Warehouse inventory" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="mcp-url">Server URL</Label>
            <Input
              id="mcp-url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setTest("idle");
              }}
              placeholder="https://mcp.example.com/sse"
              className={cn(urlError && "border-danger")}
            />
            {urlError && <p className="text-[11.5px] text-danger">{urlError}</p>}
          </div>
          <div className="grid gap-1.5">
            <Label>Authentication</Label>
            <Segmented
              value={auth}
              onChange={setAuth}
              options={[
                { value: "oauth", label: "OAuth" },
                { value: "bearer", label: "Bearer token" },
                { value: "none", label: "None" },
              ]}
            />
            {(auth === "bearer" || ((auth === "oauth"))) && <Input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder={auth === "oauth" ? "Paste an OAuth access token — stored encrypted" : "Paste token — stored encrypted"} />}
          </div>
          {test === "ok" && (
            <div className="flex items-center gap-2 rounded-xl bg-success-soft px-3 py-2.5 text-[13px] text-success">
              <Check className="size-4" /> Connected · {tools} tools discovered
            </div>
          )}
          {test === "fail" && (
            <div className="flex items-center gap-2 rounded-xl bg-danger-soft px-3 py-2.5 text-[13px] text-danger">
              <X className="size-4 shrink-0" /> {liveError ?? "Couldn't reach the server. MCP servers must be public HTTPS endpoints."}
            </div>
          )}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          {((
            <Button disabled={!validUrl(url) || !name.trim() || test === "running" || (auth !== "none" && !token)} onClick={addLive}>
              {test === "running" ? <Loader2 className="animate-spin" /> : <Link2 />} Connect & add
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface Operation {
  method: string;
  path: string;
}

export function ImportOpenApiDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const add = useApp((s) => s.addMcpServer);
  const [mode, setMode] = useState<"url" | "file">("url");
  const [url, setUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "parsed" | "error">("idle");
  const [result, setResult] = useState<{ title: string; ops: Operation[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // Live mode: the server parses the spec and stores it with the API's credentials.
  const request = useRef(0);
  const [source, setSource] = useState<{ spec?: string; specUrl?: string; digest: string } | null>(null);
  const [baseUrl, setBaseUrl] = useState("");
  const [authType, setAuthType] = useState<string>("none");
  const [authName, setAuthName] = useState("");
  const [secret, setSecret] = useState("");
  const [error, setError] = useState("");
  const [importing, setImporting] = useState(false);
  const invalidate = () => {
    request.current++;
    setSource(null);
    setResult(null);
    setBaseUrl("");
    setAuthName("");
    setAuthType("none");
    setSecret("");
    setState("idle");
  };
  const livePreview = async (file?: File) => {
    invalidate();
    const id = request.current;
    setState("loading");
    setError("");
    try {
      const body = file ? { spec: await file.text() } : { specUrl: url.trim() };
      if (id !== request.current) return;
      const p = await previewSpec(body);
      if (id !== request.current) return;
      setSource({ ...body, digest: p.digest });
      setResult({ title: p.title, ops: p.operations.map((o) => ({ method: o.method, path: o.path })) as Operation[] });
      setBaseUrl(p.baseUrl ?? "");
      setAuthType(p.auth.type);
      setAuthName(p.auth.name ?? "");
      setState(p.operations.length ? "parsed" : "error");
    } catch (e) {
      if (id !== request.current) return;
      setError((e as Error).message);
      setState("error");
    }
  };

  const reset = () => {
    setUrl("");
    setFileName("");
    invalidate();
  };

  const fetchUrl = () => livePreview();
  const onFile = (file: File) => {
    setFileName(file.name);
    return livePreview(file);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-w-xl">
        <DialogTitle className="flex items-center gap-2">
          <FileUp className="size-5 text-primary" /> Import an OpenAPI spec
        </DialogTitle>
        <DialogDescription className="mt-1">
          Turn any internal REST API into tools Medha can call. Each operation becomes one action you can use in chat and in Workflow steps.
        </DialogDescription>
        <fieldset disabled={importing} className="mt-5">
          <Segmented
            value={mode}
            onChange={(m) => {
              setMode(m);
              reset();
            }}
            options={[
              { value: "url", label: "From URL" },
              { value: "file", label: "Upload file" },
            ]}
          />
        </fieldset>
        <div className="mt-4">
          {mode === "url" ? (
            <div className="flex gap-2">
              <Input value={url} onChange={(e) => { invalidate(); setUrl(e.target.value); }} placeholder="https://api.example.com/openapi.json" />
              <Button variant="outline" onClick={fetchUrl} disabled={!validUrl(url) || state === "loading"}>
                {state === "loading" ? <Loader2 className="animate-spin" /> : "Fetch"}
              </Button>
            </div>
          ) : (
            <>
              <input
                ref={fileRef}
                type="file"
                accept=".json,.yaml,.yml,application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onFile(f);
                  e.target.value = "";
                }}
              />
              <button type="button" onClick={() => fileRef.current?.click()} className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-border p-6 text-[13px] text-muted-foreground hover:border-primary/40 hover:text-foreground cursor-pointer">
                <FileUp className="size-5" />
                {fileName ? <span className="font-medium text-foreground">{fileName}</span> : "Choose an openapi.json or .yaml file"}
              </button>
            </>
          )}
        </div>
        {state === "error" && <p className="mt-3 rounded-xl bg-danger-soft px-3 py-2.5 text-[13px] text-danger">{error || "No operations found. Make sure the file is an OpenAPI 3 / Swagger 2 spec with a `paths` section."}</p>}
        {(state === "parsed") && (
          <div className="mt-4 grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="api-base">Base URL</Label>
              <Input id="api-base" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.example.com/v1" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="api-auth">Authentication</Label>
                <Select id="api-auth" value={authType} onChange={(e) => setAuthType(e.target.value)}>
                  <option value="none">None</option>
                  <option value="bearer">Bearer token</option>
                  <option value="header">API key in header</option>
                  <option value="query">API key in query</option>
                  <option value="basic">Basic (user:password)</option>
                </Select>
              </div>
              {(authType === "header" || authType === "query") && (
                <div className="grid gap-1.5">
                  <Label htmlFor="api-auth-name">{authType === "header" ? "Header name" : "Parameter name"}</Label>
                  <Input id="api-auth-name" value={authName} onChange={(e) => setAuthName(e.target.value)} placeholder={authType === "header" ? "X-API-Key" : "api_key"} />
                </div>
              )}
            </div>
            {authType !== "none" && (
              <div className="grid gap-1.5">
                <Label htmlFor="api-secret">{authType === "basic" ? "user:password" : "Token / key"}</Label>
                <Input id="api-secret" type="password" value={secret} onChange={(e) => setSecret(e.target.value)} autoComplete="off" />
                <p className="text-[11.5px] text-muted-foreground">Stored encrypted. Never shown to the AI or returned by the API.</p>
              </div>
            )}
          </div>
        )}
        {state === "parsed" && result && (
          <div className="mt-4 overflow-hidden rounded-xl border border-border">
            <div className="flex items-center justify-between border-b border-border bg-subtle px-3.5 py-2 text-[13px]">
              <span className="font-medium">{result.title}</span>
              <Badge variant="primary">{result.ops.length} operations</Badge>
            </div>
            <div className="max-h-52 overflow-y-auto scrollbar-thin">
              {result.ops.slice(0, 50).map((o, i) => (
                <div key={i} className="flex items-center gap-2 border-b border-border px-3.5 py-1.5 font-mono text-[12px] last:border-0">
                  <span className={cn("w-14 font-semibold", o.method === "GET" ? "text-info" : o.method === "DELETE" ? "text-danger" : "text-warning")}>{o.method}</span>
                  {o.path}
                </div>
              ))}
            </div>
            <p className="flex items-center gap-1.5 border-t border-border px-3.5 py-2 text-[12px] text-muted-foreground">
              <ShieldCheck className="size-3.5 text-primary" /> Write and delete operations follow your workspace policies (approval / deny).
            </p>
          </div>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => { reset(); onOpenChange(false); }}>
            Cancel
          </Button>
          <Button
            disabled={state !== "parsed" || !result || importing}
            onClick={async () => {
              if (!result || !source || importing) return;
              {
                setImporting(true);
                try {
                  const api = await importSpec({ ...source, baseUrl: baseUrl.trim() || undefined, authType, authName: authName.trim() || undefined, secret: secret || undefined });
                  toast.success(`${api.name} imported — ${api.operations.length} actions available as api.${api.slug}.*`);
                  reset();
                  setSecret("");
                  onOpenChange(false);
                } catch (e) {
                  toast.error((e as Error).message);
                } finally {
                  setImporting(false);
                }
                return;
              }
            }}
          >
            Import {result ? `${result.ops.length} actions` : ""}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const URL_RE = /(https:\/\/[^\s]+[^\s.,)])/g;

/** A provider's setup link in a connection's status, e.g. Google's "enable this API" page. */
export function setupLink(detail: string | null | undefined) {
  return /https:\/\/console\.(?:developers|cloud)\.google\.com\/[^\s]+[^\s.,)]/.exec(detail ?? "")?.[0] ?? null;
}

function LinkedText({ text }: { text: string }) {
  return (
    <>
      {text.split(URL_RE).map((part, i) =>
        i % 2 ? (
          <a key={i} href={part} target="_blank" rel="noreferrer" className="break-all text-primary underline underline-offset-2">
            {part.replace(/^https:\/\//, "").slice(0, 48)}…
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}
