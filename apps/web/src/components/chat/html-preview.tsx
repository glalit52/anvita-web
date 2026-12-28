"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Runs a generated HTML app or dashboard in an isolated frame.
 *
 * The frame never gets `allow-same-origin`: with it, the app would share Medha's origin and could
 * read the signed-in user's tokens. Without it the frame has an opaque origin, where
 * localStorage, sessionStorage and cookies throw, which made most generated apps die on their
 * first line and show a blank page. A small bootstrap, injected before the app's own code,
 * gives them in-memory storage and reports script errors and blank renders back to us.
 */

const CHANNEL = "medha-preview";

const bootstrap = (nonce: string) => `<script>(function(){
var post=function(m){try{parent.postMessage(Object.assign({channel:${JSON.stringify(CHANNEL)},nonce:${JSON.stringify(nonce)}},m),"*")}catch(e){}};
function mem(){var d=Object.create(null);return{get length(){return Object.keys(d).length},key:function(i){return Object.keys(d)[i]||null},getItem:function(k){k=String(k);return k in d?d[k]:null},setItem:function(k,v){d[String(k)]=String(v)},removeItem:function(k){delete d[String(k)]},clear:function(){d=Object.create(null)}}}
["localStorage","sessionStorage"].forEach(function(n){var ok=true;try{window[n].getItem("x")}catch(e){ok=false}if(!ok){try{Object.defineProperty(window,n,{value:mem(),configurable:true})}catch(e){}}});
try{document.cookie}catch(e){var jar="";try{Object.defineProperty(Document.prototype,"cookie",{get:function(){return jar},set:function(v){jar=String(v).split(";")[0]},configurable:true})}catch(e2){}}
var errs=0;window.addEventListener("error",function(e){if(errs++>4)return;var t=e.target;if(t&&t!==window&&(t.src||t.href)){post({type:"error",message:"Couldn't load "+(t.src||t.href)});return}post({type:"error",message:String(e.message||"Script error"),line:e.lineno||0})},true);
window.addEventListener("unhandledrejection",function(e){if(errs++>4)return;var r=e.reason;post({type:"error",message:"Unhandled promise rejection: "+String(r&&r.message||r)})});
window.addEventListener("load",function(){setTimeout(function(){var b=document.body;var txt=b?(b.innerText||"").trim().length:0;var els=b?b.querySelectorAll("canvas,svg,img,video,input,button,table,iframe").length:0;post({type:txt||els?"ready":"blank"})},1200)});
})();</script>`;

/** Put the bootstrap first, so it runs before any of the app's scripts. */
export function prepare(html: string, nonce: string): string {
  let doc = html.trim();
  // Models sometimes wrap the file in a Markdown code fence.
  const fenced = doc.match(/^```[a-z]*\s*\n([\s\S]*?)\n```\s*$/i);
  if (fenced) doc = fenced[1];
  const boot = bootstrap(nonce);
  if (/<head[^>]*>/i.test(doc)) return doc.replace(/<head[^>]*>/i, (m) => m + boot);
  if (/<html[^>]*>/i.test(doc)) return doc.replace(/<html[^>]*>/i, (m) => `${m}<head>${boot}</head>`);
  // A fragment: give it a proper document so it renders in standards mode.
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${boot}</head><body>${doc}</body></html>`;
}

type Status = { kind: "loading" } | { kind: "ready" } | { kind: "blank" } | { kind: "error"; messages: string[] };

export function HtmlPreview({ html, title }: { html: string; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [run, setRun] = useState(0);
  const nonce = useMemo(() => `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`, [html, run]); // eslint-disable-line react-hooks/exhaustive-deps
  const srcDoc = useMemo(() => prepare(html, nonce), [html, nonce]);
  const [status, setStatus] = useState<Status>({ kind: "loading" });

  useEffect(() => {
    setStatus({ kind: "loading" });
    const onMessage = (e: MessageEvent) => {
      // Only this frame, and only this load of it.
      if (e.source !== frame.current?.contentWindow) return;
      const d = e.data as { channel?: string; nonce?: string; type?: string; message?: string; line?: number };
      if (d?.channel !== CHANNEL || d.nonce !== nonce) return;
      if (d.type === "error") {
        const msg = `${String(d.message).slice(0, 300)}${d.line ? ` (line ${d.line})` : ""}`;
        setStatus((s) => ({ kind: "error", messages: s.kind === "error" ? [...s.messages, msg].slice(0, 5) : [msg] }));
      } else if (d.type === "ready") {
        setStatus((s) => (s.kind === "error" ? s : { kind: "ready" }));
      } else if (d.type === "blank") {
        setStatus((s) => (s.kind === "error" ? s : { kind: "blank" }));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [nonce]);

  return (
    <div className="flex h-full min-h-[60vh] flex-col gap-2">
      {(status.kind === "error" || status.kind === "blank") && (
        <div role="status" className="flex items-start gap-2.5 rounded-lg border border-saffron/30 bg-saffron-soft px-3 py-2.5 text-[12.5px]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-saffron" />
          <div className="min-w-0 flex-1">
            {status.kind === "error" ? (
              <>
                <p className="font-medium">This app hit an error while loading, so parts of it may not work.</p>
                <ul className="mt-1 space-y-0.5 font-mono text-[11.5px] text-muted-foreground">
                  {status.messages.map((m, i) => (
                    <li key={i} className="break-words">{m}</li>
                  ))}
                </ul>
                <p className="mt-1 text-muted-foreground">Ask Medha to fix it, and paste the error above into the chat.</p>
              </>
            ) : (
              <p>This app loaded but shows nothing. Ask Medha to rebuild it, or download it and open it in your browser.</p>
            )}
          </div>
          <Button variant="ghost" size="icon-sm" aria-label="Reload app" onClick={() => setRun((r) => r + 1)}>
            <RotateCw />
          </Button>
        </div>
      )}
      <iframe
        ref={frame}
        key={nonce}
        title={title}
        srcDoc={srcDoc}
        // Scripts, forms, print/alert, downloads and links that open in a new tab; never same-origin.
        sandbox="allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-downloads"
        allow="clipboard-write"
        referrerPolicy="no-referrer"
        className="w-full flex-1 rounded-lg border border-border bg-white"
      />
    </div>
  );
}
