"use client";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertCircle,
  ChevronDown,
  Copy,
  Globe,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { confirm } from "@/components/ui/confirm";
import { SettingRow } from "@/components/settings-section";
import { post, put } from "@/lib/api";
import { cn } from "@/lib/utils";

export interface DomainStatus {
  domain: string;
  verified: boolean;
  verifiedElsewhere?: boolean;
  record: { type: "TXT"; name: string; host?: string; value: string | null };
}

/** The parts of the SSO settings this section reads and updates. */
export interface DomainSettings {
  domains: string[];
  verifiedDomains: string[];
  domainStatus: DomainStatus[];
  enforced: boolean;
}

const DOMAIN_RE = /^[a-z0-9.-]+\.[a-z]{2,}$/;
const PUBLIC_EMAIL = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "yahoo.com",
  "icloud.com",
  "proton.me",
  "protonmail.com",
  "rediffmail.com",
  "aol.com",
]);
const MAX_DOMAINS = 20;

function Copyable({
  label,
  value,
  mono = true,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="grid min-w-0 gap-1">
      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <div className="flex min-w-0 items-center gap-1.5">
        <code
          className={cn(
            "min-w-0 flex-1 truncate rounded-md border border-border bg-subtle px-2 py-1.5 text-[12px]",
            mono && "font-mono",
          )}
          title={value}
        >
          {value}
        </code>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label={`Copy ${label.toLowerCase()}`}
          onClick={() => {
            void navigator.clipboard?.writeText(value);
            toast.success(`${label} copied`);
          }}
        >
          <Copy />
        </Button>
      </div>
    </div>
  );
}

function StatusBadge({ d }: { d: DomainStatus }) {
  if (d.verified)
    return (
      <Badge variant="success">
        <ShieldCheck className="size-3" /> Verified
      </Badge>
    );
  if (d.verifiedElsewhere)
    return <Badge variant="warning">Held by another workspace</Badge>;
  return <Badge variant="warning">Waiting for DNS</Badge>;
}

/**
 * Email domains for SAML: add a domain, publish the TXT record shown, then check it. Only verified
 * domains send people to the identity provider, can require SSO and are trusted with existing accounts.
 */
export function SsoDomains<T extends DomainSettings>({
  s,
  onChange: apply,
}: {
  s: T;
  onChange: (next: T) => void;
}) {
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [checking, setChecking] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [problems, setProblems] = useState<
    Record<string, { message: string; at: Date }>
  >({});
  const [openSteps, setOpenSteps] = useState<Record<string, boolean>>({});

  const verifiedCount = s.domainStatus.filter((d) => d.verified).length;
  const value = draft
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^.*@/, "")
    .replace(/\/.*$/, "");
  const draftError = !value
    ? null
    : !DOMAIN_RE.test(value)
      ? "Use a domain like kesarfoods.in"
      : PUBLIC_EMAIL.has(value)
        ? `${value} is a public email service, so it can't be routed to your identity provider`
        : s.domains.includes(value)
          ? `${value} is already listed`
          : s.domains.length >= MAX_DOMAINS
            ? `You can list up to ${MAX_DOMAINS} domains`
            : null;

  const add = async () => {
    if (!value || draftError) return;
    setAdding(true);
    try {
      apply(await put<T>("/workspace/sso", { domains: [...s.domains, value] }));
      setDraft("");
      setOpenSteps((o) => ({ ...o, [value]: true }));
      toast.success(`${value} added. Add its TXT record, then check it.`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setAdding(false);
    }
  };

  const check = async (domain: string) => {
    setChecking(domain);
    try {
      apply(await post<T>("/workspace/sso/domains/verify", { domain }));
      setProblems(({ [domain]: _, ...rest }) => rest);
      toast.success(`${domain} is verified`);
    } catch (e) {
      setProblems((p) => ({
        ...p,
        [domain]: { message: (e as Error).message, at: new Date() },
      }));
      setOpenSteps((o) => ({ ...o, [domain]: true }));
    } finally {
      setChecking(null);
    }
  };

  const remove = async (d: DomainStatus) => {
    const lastRequired =
      d.verified && s.enforced && s.verifiedDomains.length === 1;
    if (lastRequired) {
      toast.error(
        `Turn off "Require SSO" first: ${d.domain} is the only verified domain it applies to.`,
      );
      return;
    }
    const ok = await confirm({
      title: `Remove ${d.domain}?`,
      description: d.verified
        ? `People with @${d.domain} emails will no longer be sent to your identity provider${s.enforced ? " or required to use it" : ""}. To add it back, you'll need to verify it again.`
        : `${d.domain} will be removed from the list. You can add it again any time.`,
      confirmLabel: "Remove domain",
      danger: d.verified,
    });
    if (!ok) return;
    setRemoving(d.domain);
    try {
      apply(
        await put<T>("/workspace/sso", {
          domains: s.domains.filter((x) => x !== d.domain),
        }),
      );
      setProblems(({ [d.domain]: _, ...rest }) => rest);
      toast(`${d.domain} removed`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRemoving(null);
    }
  };

  return (
    <Card data-testid="sso-domains">
      <SettingRow
        title="Email domains"
        description="Prove your company owns its email domains with a DNS record. Only verified domains send people to your identity provider, can require SSO, and are trusted with existing Medha accounts."
      >
        {s.domainStatus.length ? (
          <Badge
            variant={
              verifiedCount === s.domainStatus.length ? "success" : "warning"
            }
          >
            {verifiedCount} of {s.domainStatus.length} verified
          </Badge>
        ) : (
          <Badge>None yet</Badge>
        )}
      </SettingRow>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 p-5">
        <form
          className="grid min-w-0 gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <label htmlFor="sso-domain-add" className="text-[12.5px] font-medium">
            Add a domain
          </label>
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Globe className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="sso-domain-add"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="kesarfoods.in"
                className="pl-8"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={!!draftError}
                aria-describedby="sso-domain-hint"
              />
            </div>
            <Button
              type="submit"
              className="shrink-0"
              disabled={!value || !!draftError || adding}
            >
              {adding ? <Loader2 className="animate-spin" /> : <Plus />} Add
            </Button>
          </div>
          <p
            id="sso-domain-hint"
            className={cn(
              "text-[11.5px]",
              draftError ? "text-danger" : "text-muted-foreground",
            )}
          >
            {draftError ??
              "The part after @ in your company's email addresses. Add each domain your people use, including subsidiaries."}
          </p>
        </form>

        {s.domainStatus.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center">
            <Globe className="mx-auto size-5 text-muted-foreground" />
            <p className="mt-2 text-[13px] font-medium">No domains yet</p>
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              Add your company&apos;s email domain to get the DNS record to
              publish.
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
            {s.domainStatus.map((d) => {
              const problem = problems[d.domain];
              const open = !d.verified && (openSteps[d.domain] ?? true);
              const host = d.record.host ?? "_medha-verification";
              return (
                <li
                  key={d.domain}
                  className={cn(
                    "min-w-0 rounded-lg border",
                    d.verified
                      ? "border-border"
                      : "border-warning/40 bg-warning-soft/20",
                  )}
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-3.5 py-2.5">
                    <div className="flex min-w-[10rem] flex-1 items-center gap-2">
                      <span
                        className="min-w-0 truncate font-mono text-[13px]"
                        title={d.domain}
                      >
                        {d.domain}
                      </span>
                      <StatusBadge d={d} />
                    </div>
                    <div className="ml-auto flex items-center gap-1">
                      {!d.verified && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={checking !== null || !d.record.value}
                            onClick={() => void check(d.domain)}
                          >
                            {checking === d.domain ? (
                              <Loader2 className="animate-spin" />
                            ) : (
                              <RefreshCw />
                            )}{" "}
                            {problem ? "Check again" : "Check now"}
                          </Button>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={
                              open
                                ? `Hide setup steps for ${d.domain}`
                                : `Show setup steps for ${d.domain}`
                            }
                            aria-expanded={open}
                            onClick={() =>
                              setOpenSteps((o) => ({ ...o, [d.domain]: !open }))
                            }
                          >
                            <ChevronDown
                              className={cn(
                                "transition-transform",
                                open && "rotate-180",
                              )}
                            />
                          </Button>
                        </>
                      )}
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Remove ${d.domain}`}
                        disabled={removing !== null}
                        onClick={() => void remove(d)}
                      >
                        {removing === d.domain ? (
                          <Loader2 className="animate-spin" />
                        ) : (
                          <Trash2 />
                        )}
                      </Button>
                    </div>
                  </div>

                  {d.verified && (
                    <p className="border-t border-border px-3.5 py-2 text-[11.5px] text-muted-foreground">
                      Keep the TXT record in place: it&apos;s how you&apos;d
                      prove ownership again if the domain ever needs to move
                      between Medha workspaces.
                    </p>
                  )}

                  {!d.verified && d.verifiedElsewhere && (
                    <p className="border-t border-warning/30 px-3.5 py-2 text-[11.5px] text-muted-foreground">
                      Another Medha workspace has verified {d.domain}, so its
                      people sign in there. Publishing your record below and
                      checking it moves the domain to this workspace; the other
                      workspace loses it straight away.
                    </p>
                  )}

                  {open && d.record.value && (
                    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 border-t border-warning/30 px-3.5 py-3">
                      <ol className="grid grid-cols-[minmax(0,1fr)] gap-3 text-[12.5px]">
                        <li>
                          <span className="font-medium">
                            1. Open the DNS settings for {d.domain}
                          </span>
                          <span className="block text-[11.5px] text-muted-foreground">
                            Wherever its DNS is managed: Cloudflare, GoDaddy,
                            Route 53, Google Cloud DNS, Hostinger, your IT
                            team&apos;s DNS…
                          </span>
                        </li>
                        <li className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
                          <span className="font-medium">
                            2. Add a TXT record
                          </span>
                          <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
                            <div className="grid gap-1">
                              <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                                Type
                              </span>
                              <code className="rounded-md border border-border bg-subtle px-2.5 py-1.5 font-mono text-[12px]">
                                TXT
                              </code>
                            </div>
                            <Copyable label="Name / host" value={host} />
                          </div>
                          <Copyable
                            label="Value / content"
                            value={d.record.value}
                          />
                          <p className="text-[11.5px] text-muted-foreground">
                            Leave TTL at its default. If your provider wants the
                            full name, use{" "}
                            <code className="font-mono">{d.record.name}</code>.
                            Don&apos;t include quotes unless your provider adds
                            them itself.
                          </p>
                        </li>
                        <li>
                          <span className="font-medium">
                            3. Click Check now
                          </span>
                          <span className="block text-[11.5px] text-muted-foreground">
                            New records usually show within a few minutes, but
                            some providers take up to 48 hours.
                          </span>
                        </li>
                      </ol>
                      {problem && (
                        <div
                          role="alert"
                          className="flex gap-2 rounded-md border border-danger/30 bg-danger-soft/40 px-3 py-2 text-[12px]"
                        >
                          <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" />
                          <div className="min-w-0">
                            <p className="break-words">{problem.message}</p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              Checked at{" "}
                              {problem.at.toLocaleTimeString([], {
                                hour: "numeric",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
