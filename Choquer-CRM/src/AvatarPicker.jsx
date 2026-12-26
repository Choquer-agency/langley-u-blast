import React, { useRef, useState } from "react";
import { Popover } from "radix-ui";
import { Check, X } from "lucide-react";
import LeadAvatar, { portraitFor } from "./LeadAvatar.jsx";
import { avatarIdFor } from "../shared/avatars.mjs";
import { avatarGroups } from "../shared/avatar-options.mjs";

export default function AvatarPicker({ lead, disabled, onChange }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const trigger = useRef();
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button type="button" ref={trigger} className="avatar-picker-trigger" disabled={disabled}
          aria-label={"Change avatar for " + lead.name} title="Change avatar">
          <LeadAvatar key={lead.avatarId} lead={lead} large />
        </button>
      </Popover.Trigger>
      <Popover.Portal container={trigger.current?.closest("dialog")}>
        <Popover.Content className="avatar-picker" sideOffset={10} align="center" collisionPadding={16}>
          <header>
            <strong>Choose an avatar</strong>
            <Popover.Close className="icon-btn" aria-label="Close avatar picker"><X size={18} /></Popover.Close>
          </header>
          <div className="avatar-picker-scroll">
            {Object.entries(avatarGroups).map(([group, ids]) => (
              <section key={group} aria-label={group === "male" ? "Male avatars" : "Female avatars"}>
                <h4>{group === "male" ? "Male" : "Female"}</h4>
                <div className="avatar-choice-grid">
                  {ids.map((id, index) => (
                    <button key={id} type="button" disabled={disabled} className="avatar-choice"
                      aria-label={group + " avatar " + (index + 1)} aria-pressed={avatarIdFor(lead) === id}
                      onClick={async () => {
                        setError("");
                        if (avatarIdFor(lead) === id) { setOpen(false); return; }
                        try { await onChange(id); setOpen(false); }
                        catch (error) { setError(error.message); }
                      }}>
                      <img src={portraitFor({ avatarId: id })} alt="" loading="lazy" />
                      {avatarIdFor(lead) === id && <span className="avatar-choice-check"><Check size={12} /></span>}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
          {error && <p role="alert" className="form-error">{error}</p>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
