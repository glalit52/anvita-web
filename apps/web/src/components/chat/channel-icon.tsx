import { Globe, Mail } from "lucide-react";
import { AppLogo } from "@/components/brand/app-logo";
import type { Thread } from "@/lib/types";

/** Where a chat came from: web, email, or a connected chat app (Slack, WhatsApp, Teams). */
export function ChannelIcon({ channel, size = 18 }: { channel: Thread["channel"]; size?: number }) {
  if (channel === "web" || channel === "email") {
    const Icon = channel === "web" ? Globe : Mail;
    return (
      <span className="flex shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground" style={{ width: size, height: size }} aria-label={channel === "web" ? "Web chat" : "Email"}>
        <Icon style={{ width: size * 0.62, height: size * 0.62 }} />
      </span>
    );
  }
  return <AppLogo appId={channel} size={size} />;
}
