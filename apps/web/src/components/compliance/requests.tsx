"use client";
import { useState } from "react";
import { toast } from "sonner";
import { BadgeCheck, CircleCheck, Download, MoreHorizontal, Plus, UserPlus, XCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/tabs";
import { Table, TD, TH, THead, TR } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown";
import { ask, confirm } from "@/components/ui/confirm";
import { Field } from "@/components/settings/field";
import { downloadCSV } from "@/lib/download";
import { useApp } from "@/lib/store";
import { fmtDate, fmtDuration, isOpenRequest, isOverdue, requestStatusLabel, requestTypeLabel, useCompliance, useNow, type PrincipalRequest, type RequestStatus, type RequestType } from "@/lib/compliance";
import { cn } from "@/lib/utils";
import { SubHeader } from "./shared";

const statusVariant: Record<RequestStatus, "default" | "info" | "warning" | "success" | "danger"> = {
  new: "info",
  verifying: "warning",
  in_progress: "default",
  fulfilled: "success",
  rejected: "danger",
};

type Filter = "open" | "overdue" | "all";

export function PrincipalRequests() {
  const requests = useCompliance((s) => s.requests);
  const config = useCompliance((s) => s.config);
  const update = useCompliance((s) => s.updateRequest);
  const log = useApp((s) => s.log);
  const now = useNow(60000);
  const [filter, setFilter] = useState<Filter>("open");
  const [logging, setLogging] = useState(false);
  const [assigning, setAssigning] = useState<PrincipalRequest | null>(null);

  const overdue = requests.filter((r) => isOverdue(r, now));
  const list = requests.filter((r) => (filter === "all" ? true : filter === "overdue" ? isOverdue(r, now) : isOpenRequest(r)));

  const verify = async (r: PrincipalRequest) => {
    if (!(await confirm({ title: `Verify ${r.requester}'s identity?`, description: `Confirm you matched ${r.contact} to the customer record (e.g. an OTP to the registered mobile or email). Don't collect more data than you need.`, confirmLabel: "Identity verified" }))) return;
    update(r.id, { verified: true, status: "in_progress" }, "verified", r.requester);
    toast.success(`${r.ref}: identity verified`);
  };
  const fulfil = async (r: PrincipalRequest) => {
    const what = await ask({ title: `Fulfil ${r.ref}`, description: `${requestTypeLabel[r.type]} request from ${r.requester}. Say what was done — it goes on the record.`, confirmLabel: "Mark fulfilled", input: { label: "What was done", placeholder: r.type === "erasure" ? "Deleted account, marketing and support data" : "Summary of data emailed to the customer", minLength: 5 } });
    if (!what) return;
    update(r.id, { status: "fulfilled", resolution: what, closedAt: new Date().toISOString() }, "fulfilled", what);
    toast.success(`${r.ref} fulfilled`);
  };
  const reject = async (r: PrincipalRequest) => {
    const why = await ask({ title: `Reject ${r.ref}?`, description: "Give the legal reason. The requester can take it to the Data Protection Board.", confirmLabel: "Reject request", danger: true, input: { label: "Reason", placeholder: "e.g. Records must be kept 8 years under GST law", minLength: 5 } });
    if (!why) return;
    update(r.id, { status: "rejected", resolution: why, closedAt: new Date().toISOString() }, "rejected", why);
    toast(`${r.ref} rejected`);
  };

  return (
    <div>
      <SubHeader
        title="Data-principal requests"
        description={`Access, correction, erasure, grievance and nomination requests (DPDP Act sections 11–14). Due dates use your configured SLA: ${config.requestSlaDays} days, grievances ${config.grievanceSlaDays} days.`}
        actions={
          <>
            <Button
              variant="outline"
              disabled={list.length === 0}
              onClick={() => {
                downloadCSV(
                  `kesar-foods-dpdp-requests-${new Date().toISOString().slice(0, 10)}.csv`,
                  list.map((r) => ({ ...r, type: requestTypeLabel[r.type], status: requestStatusLabel[r.status], overdue: isOverdue(r, now) ? "yes" : "no", receivedAt: r.receivedAt.slice(0, 10), dueAt: r.dueAt.slice(0, 10), closedAt: r.closedAt?.slice(0, 10) ?? "" })),
                  ["ref", "type", "requester", "contact", "channel", "receivedAt", "dueAt", "status", "verified", "assignee", "overdue", "resolution", "closedAt"],
                );
                log("compliance.requests.exported", `${list.length} requests`);
              }}
            >
              <Download /> Export CSV
            </Button>
            <Button onClick={() => setLogging(true)}>
              <Plus /> Log a request
            </Button>
          </>
        }
      />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Segmented<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: "open", label: `Open (${requests.filter(isOpenRequest).length})` },
            { value: "overdue", label: `Overdue (${overdue.length})` },
            { value: "all", label: "All" },
          ]}
        />
        {overdue.length > 0 && <Badge variant="danger">{overdue.length} past your configured SLA</Badge>}
      </div>
      <Card>
        <Table>
          <THead>
            <tr>
              <TH>Requester</TH>
              <TH>Type</TH>
              <TH>Received</TH>
              <TH>Due (your configured SLA)</TH>
              <TH>Status</TH>
              <TH className="relative w-10">
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <tbody>
            {list.length === 0 && (
              <tr>
                <TD colSpan={6} className="text-center text-muted-foreground">
                  No requests here.
                </TD>
              </tr>
            )}
            {list.map((r) => {
              const late = isOverdue(r, now);
              const left = new Date(r.dueAt).getTime() - now;
              return (
                <TR key={r.id} data-testid={`request-${r.ref}`} data-status={r.status} className={cn(late && "bg-danger-soft/40")}>
                  <TD>
                    <p className="font-medium">{r.requester}</p>
                    <p className="text-[12px] text-muted-foreground">
                      {r.ref} · {r.channel}
                      {r.assignee ? ` · ${r.assignee}` : ""}
                    </p>
                    {r.resolution && <p className="mt-0.5 max-w-xs text-[12px] text-muted-foreground">→ {r.resolution}</p>}
                  </TD>
                  <TD>
                    <Badge variant="outline">{requestTypeLabel[r.type]}</Badge>
                  </TD>
                  <TD className="whitespace-nowrap">{fmtDate(r.receivedAt)}</TD>
                  <TD className="whitespace-nowrap">
                    {fmtDate(r.dueAt)}
                    {isOpenRequest(r) && <p className={cn("text-[12px]", late ? "font-medium text-danger" : "text-muted-foreground")}>{late ? `${fmtDuration(left)} overdue` : `${fmtDuration(left)} left`}</p>}
                  </TD>
                  <TD className="whitespace-nowrap">
                    <Badge variant={statusVariant[r.status]}>{requestStatusLabel[r.status]}</Badge>
                    {r.verified && isOpenRequest(r) && (
                      <Badge variant="success" className="ml-1">
                        <BadgeCheck /> ID
                      </Badge>
                    )}
                  </TD>
                  <TD>
                    {isOpenRequest(r) && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="icon-sm" variant="ghost" aria-label={`Actions for ${r.ref}`}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          {!r.verified && (
                            <DropdownMenuItem onSelect={() => void verify(r)}>
                              <BadgeCheck /> Verify identity
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem onSelect={() => setAssigning(r)}>
                            <UserPlus /> Assign
                          </DropdownMenuItem>
                          <DropdownMenuItem disabled={!r.verified} onSelect={() => void fulfil(r)}>
                            <CircleCheck /> Fulfil{!r.verified ? " (verify first)" : ""}
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => void reject(r)} className="text-danger">
                            <XCircle /> Reject with reason
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TD>
                </TR>
              );
            })}
          </tbody>
        </Table>
      </Card>
      {logging && <LogRequestDialog onClose={() => setLogging(false)} />}
      {assigning && <AssignDialog r={assigning} onClose={() => setAssigning(null)} />}
    </div>
  );
}

function AssignDialog({ r, onClose }: { r: PrincipalRequest; onClose: () => void }) {
  const members = useApp((s) => s.members);
  const update = useCompliance((s) => s.updateRequest);
  const active = members.filter((m) => m.status === "active");
  const [who, setWho] = useState(r.assignee ?? active.find((m) => m.name === "Anita Rao")?.name ?? active[0]?.name ?? "");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogTitle>Assign {r.ref}</DialogTitle>
        <DialogDescription className="mt-1">
          {requestTypeLabel[r.type]} request from {r.requester}.
        </DialogDescription>
        <div className="mt-4">
          <Field label="Assignee">
            <Select aria-label="Assignee" value={who} onChange={(e) => setWho(e.target.value)}>
              {active.map((m) => (
                <option key={m.id}>{m.name}</option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!who}
            onClick={() => {
              update(r.id, { assignee: who, status: r.status === "new" ? (r.verified ? "in_progress" : "verifying") : r.status }, "assigned", who);
              toast.success(`${r.ref} assigned to ${who}`);
              onClose();
            }}
          >
            Assign
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function LogRequestDialog({ onClose }: { onClose: () => void }) {
  const config = useCompliance((s) => s.config);
  const logRequest = useCompliance((s) => s.logRequest);
  const [type, setType] = useState<RequestType>("access");
  const [requester, setRequester] = useState("");
  const [contact, setContact] = useState("");
  const [channel, setChannel] = useState<PrincipalRequest["channel"]>("Email");
  const [details, setDetails] = useState("");
  const sla = type === "grievance" ? config.grievanceSlaDays : config.requestSlaDays;
  const ok = requester.trim() && contact.trim();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogTitle>Log a request</DialogTitle>
        <DialogDescription className="mt-1">Record a request that came in by email, WhatsApp, phone or your web form.</DialogDescription>
        <form
          className="mt-4 grid gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!ok) return;
            const r = logRequest({ type, requester: requester.trim(), contact: contact.trim(), channel, details: details.trim() });
            toast.success(`${r.ref} logged — due ${fmtDate(r.dueAt)}`);
            onClose();
          }}
        >
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Request type">
              <Select aria-label="Request type" value={type} onChange={(e) => setType(e.target.value as RequestType)}>
                {(Object.keys(requestTypeLabel) as RequestType[]).map((t) => (
                  <option key={t} value={t}>
                    {requestTypeLabel[t]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Received via">
              <Select aria-label="Received via" value={channel} onChange={(e) => setChannel(e.target.value as PrincipalRequest["channel"])}>
                {["Email", "WhatsApp", "Web form", "Phone"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <Field label="Requester name">
              <Input aria-label="Requester name" value={requester} onChange={(e) => setRequester(e.target.value)} placeholder="e.g. Meera Pillai" />
            </Field>
            <Field label="Email or mobile">
              <Input aria-label="Email or mobile" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="meera@example.com" />
            </Field>
          </div>
          <Field label="What they asked for">
            <Textarea aria-label="What they asked for" rows={3} value={details} onChange={(e) => setDetails(e.target.value)} />
          </Field>
          <p className="text-[12px] text-muted-foreground">Due in {sla} days (your configured SLA). You can change it on the Overview tab.</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!ok}>
              Log request
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
