"use client";
import { useEffect, useRef, useState } from "react";
import { isLive, post } from "@/lib/api";
import { load } from "@/lib/backend";
import { toast } from "sonner";
import { FileText, Globe, Loader2, Upload, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { AppLogo } from "@/components/brand/app-logo";
import { useApp } from "@/lib/store";
import type { KnowledgeBase } from "@/lib/types";
import { formatBytes } from "@/lib/download";
import { cn } from "@/lib/utils";

type Source = KnowledgeBase["sources"][number];

export function KbFormDialog({ open, onOpenChange, kb, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; kb?: KnowledgeBase; onCreated?: (id: string) => void }) {
  const add = useApp((s) => s.addKnowledgeBase);
  const update = useApp((s) => s.updateKnowledgeBase);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (open) {
      setName(kb?.name ?? "");
      setDescription(kb?.description ?? "");
    }
  }, [open, kb]);

  const submit = () => {
    if (!name.trim()) return;
    if (kb) {
      update(kb.id, { name: name.trim(), description: description.trim(), updatedAt: "just now" });
      toast.success("Knowledge base updated");
    } else {
      const id = add({ name: name.trim(), description: description.trim() });
      toast.success(`“${name.trim()}” created — add a source to fill it`);
      onCreated?.(id);
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>{kb ? "Edit knowledge base" : "New knowledge base"}</DialogTitle>
        <DialogDescription className="mt-1">Group the documents a Worker should search. Answers always cite these sources.</DialogDescription>
        <form
          className="mt-5 grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor="kb-name">Name</Label>
            <Input id="kb-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Vendor contracts" autoFocus />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="kb-desc">Description</Label>
            <Textarea id="kb-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What's in it and who should use it" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!name.trim()}>
              {kb ? "Save" : "Create"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddSourceDialog({ kb, open, onOpenChange }: { kb: KnowledgeBase; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [indexed, setIndexed] = useState(false);
  async function upload() {
    if ((!indexed && !files.length) || busy) return;
    setBusy(true);
    try {
      if (!indexed) {
        const form = new FormData();
        for (const file of files) form.append("file", file);
        const result = await post<{ data: { chunks: number }[] }>(`/knowledge-bases/${kb.id}/documents`, form);
        setIndexed(true);
        toast.success(`Indexed ${result.data.length} documents`);
      }
      await load.knowledge();
      setIndexed(false);
      setFiles([]);
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) { setIndexed(false); setFiles([]); onOpenChange(next); } }}>
      <DialogContent>
        <DialogTitle>Add documents to {kb.name}</DialogTitle>
        <DialogDescription>Upload text, Markdown, CSV, JSON or HTML files to index their contents.</DialogDescription>
        <Input type="file" multiple accept=".txt,.md,.csv,.json,.htm,.html" disabled={busy || indexed} onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
        <Button onClick={upload} disabled={busy || !files.length}>{indexed ? (busy ? "Refreshing…" : "Retry refresh") : busy ? "Indexing…" : "Upload and index"}</Button>
      </DialogContent>
    </Dialog>
  );
}
