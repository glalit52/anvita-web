"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Download, Eye, FilePlus2, Languages } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/settings/field";
import { downloadFile } from "@/lib/download";
import { useApp } from "@/lib/store";
import { DEFAULT_RIGHTS, fmtDate, INDIAN_LANGUAGES, noticeBody, noticeFamily, useCompliance, type ConsentNotice } from "@/lib/compliance";
import { DocPreview, SubHeader } from "./shared";

const fileName = (n: Pick<ConsentNotice, "family" | "version">) => `kesar-foods-notice-${n.family}-v${n.version}.md`;

export function ConsentNotices() {
  const notices = useCompliance((s) => s.notices);
  const config = useCompliance((s) => s.config);
  const log = useApp((s) => s.log);
  const [showOld, setShowOld] = useState(false);
  const [editing, setEditing] = useState<ConsentNotice | "new" | null>(null);
  const [viewing, setViewing] = useState<ConsentNotice | null>(null);
  const list = notices.filter((n) => showOld || n.status === "published");

  const download = (n: ConsentNotice) => {
    downloadFile(fileName(n), n.body, "text/markdown;charset=utf-8");
    log("compliance.notice.downloaded", `${n.title} v${n.version}`);
  };

  return (
    <div>
      <SubHeader
        title="Consent notices"
        description={`Plain-language notices under section 5 of the DPDP Act, each versioned. ${config.consentRecords.toLocaleString("en-IN")} consents are logged against these versions.`}
        actions={
          <>
            <Segmented value={showOld ? "all" : "live"} onChange={(v) => setShowOld(v === "all")} options={[{ value: "live", label: "Published" }, { value: "all", label: "All versions" }]} />
            <Button onClick={() => setEditing("new")}>
              <FilePlus2 /> New notice
            </Button>
          </>
        }
      />
      <div className="grid gap-3">
        {list.map((n) => (
          <Card key={n.id} className="p-4" data-testid={`notice-${n.family}-v${n.version}`}>
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold">
                  {n.title} <Badge variant="outline" className="ml-1">v{n.version}</Badge>{" "}
                  {n.status === "published" ? <Badge variant="success">Published</Badge> : <Badge>Superseded</Badge>}
                </p>
                <p className="mt-1 text-[12.5px] text-muted-foreground">Purpose: {n.purpose}</p>
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setViewing(n)} aria-label={`Preview ${n.title} v${n.version}`}>
                  <Eye /> <span className="hidden sm:inline">Preview</span>
                </Button>
                <Button size="sm" variant="ghost" onClick={() => download(n)} aria-label={`Download ${n.title} v${n.version}`}>
                  <Download /> <span className="hidden sm:inline">.md</span>
                </Button>
                {n.status === "published" && (
                  <Button size="sm" variant="outline" onClick={() => setEditing(n)}>
                    New version
                  </Button>
                )}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {n.dataItems.map((d) => (
                <Badge key={d}>{d}</Badge>
              ))}
            </div>
            <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Languages className="size-3.5" /> {n.languages.join(" · ")}
              </span>
              <span>
                Published {fmtDate(n.publishedAt)} by {n.publishedBy}
              </span>
            </p>
          </Card>
        ))}
      </div>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-2xl">
          <DialogTitle>
            {viewing?.title} · v{viewing?.version}
          </DialogTitle>
          <DialogDescription className="mt-1">As shown to customers before they consent.</DialogDescription>
          {viewing && <DocPreview text={viewing.body} className="mt-4 rounded-lg border border-border p-4" />}
          <div className="mt-4 flex justify-end">
            <Button variant="outline" onClick={() => viewing && download(viewing)}>
              <Download /> Download .md
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {editing && <NoticeDialog base={editing === "new" ? null : editing} onClose={() => setEditing(null)} onPublished={download} />}
    </div>
  );
}

function NoticeDialog({ base, onClose, onPublished }: { base: ConsentNotice | null; onClose: () => void; onPublished: (n: ConsentNotice) => void }) {
  const config = useCompliance((s) => s.config);
  const notices = useCompliance((s) => s.notices);
  const publish = useCompliance((s) => s.publishNotice);
  const [title, setTitle] = useState(base?.title ?? "");
  const [purpose, setPurpose] = useState(base?.purpose ?? "");
  const [items, setItems] = useState(base?.dataItems.join("\n") ?? "");
  const [retention, setRetention] = useState(base?.retention ?? "");
  const [rights, setRights] = useState(base?.rights ?? DEFAULT_RIGHTS);
  const [third, setThird] = useState(base?.languages.find((l) => l !== "English" && l !== "Hindi") ?? "Marathi");
  const [view, setView] = useState<"edit" | "preview">("edit");

  const dataItems = items.split(/\n|,/).map((x) => x.trim()).filter(Boolean);
  const languages = ["English", "Hindi", third];
  const family = base?.family ?? noticeFamily(title);
  const version = notices.filter((n) => n.family === family).reduce((m, n) => Math.max(m, n.version), 0) + 1;
  const ready = title.trim() && purpose.trim() && dataItems.length > 0 && retention.trim() && rights.trim();
  const body = noticeBody({ title: title || "Untitled notice", purpose: purpose || "…", dataItems, retention: retention || "…", rights, languages, version }, config);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogTitle>{base ? `New version of “${base.title}”` : "New consent notice"}</DialogTitle>
        <DialogDescription className="mt-1">Fill in the parts; Anvita writes a plain-language notice from a template. Publishing creates version {version}.</DialogDescription>
        <Segmented
          className="mt-4"
          value={view}
          onChange={setView}
          options={[
            { value: "edit", label: "Details" },
            { value: "preview", label: "Preview" },
          ]}
        />
        {view === "edit" ? (
          <div className="mt-4 grid gap-3.5">
            <Field label="Notice title">
              <Input aria-label="Notice title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Loyalty programme" disabled={!!base} />
            </Field>
            <Field label="Purpose" hint="What you will use the data for, in everyday words.">
              <Textarea aria-label="Purpose" rows={2} value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="give you loyalty points on every order and send your points balance on WhatsApp" />
            </Field>
            <Field label="Data items" hint="One per line (or comma-separated).">
              <Textarea aria-label="Data items" rows={3} value={items} onChange={(e) => setItems(e.target.value)} placeholder={"Name\nMobile number\nOrder history"} />
            </Field>
            <Field label="Retention">
              <Input aria-label="Retention" value={retention} onChange={(e) => setRetention(e.target.value)} placeholder="Until you leave the programme, or 2 years after your last order" />
            </Field>
            <Field label="Rights text">
              <Textarea aria-label="Rights text" rows={4} value={rights} onChange={(e) => setRights(e.target.value)} />
            </Field>
            <Field label="Languages" hint="English and Hindi are always included. Add one more scheduled language your customers use.">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary">English</Badge>
                <Badge variant="primary">Hindi</Badge>
                <Select aria-label="Third language" className="w-40" value={third} onChange={(e) => setThird(e.target.value)}>
                  {INDIAN_LANGUAGES.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </Select>
              </div>
            </Field>
          </div>
        ) : (
          <DocPreview text={body} className="mt-4 rounded-lg border border-border p-4" />
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="outline" disabled={!ready} onClick={() => downloadFile(`kesar-foods-notice-draft.md`, body, "text/markdown;charset=utf-8")}>
            <Download /> Download draft
          </Button>
          <Button
            disabled={!ready}
            onClick={() => {
              const n = publish({ family, title: title.trim(), purpose: purpose.trim(), dataItems, retention: retention.trim(), rights: rights.trim(), languages });
              toast.success(`Published “${n.title}” v${n.version}`, { action: { label: "Download", onClick: () => onPublished(n) } });
              onClose();
            }}
          >
            Publish v{version}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
