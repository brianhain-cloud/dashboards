"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { syncBuffer } from "@/app/actions";
import { Icon } from "./icons";

export function SyncMenu({ initial }: { initial: string }) {
  const [label, setLabel] = useState(initial);
  const [pending, setPending] = useState(false);
  const router = useRouter();
  return (
    <details className="drop">
      <summary className="icon-hit" aria-label="More">
        <Icon name="more" />
      </summary>
      <div className="drop-menu">
        <button
          type="button"
          disabled={pending}
          onClick={async () => {
            setPending(true);
            const result = await syncBuffer();
            setLabel(result.message);
            setPending(false);
            router.refresh();
          }}
        >
          {pending ? "Syncing…" : "Sync from Buffer"}
        </button>
        <span className="fine">{label}</span>
      </div>
    </details>
  );
}
