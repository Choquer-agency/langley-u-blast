import React, { useRef, useState } from "react";
import { DropdownMenu } from "radix-ui";
import { Check, CircleCheck, Sparkles, MessageCircle, ChevronDown } from "lucide-react";

type Status = "new" | "contacted" | "closed";
const options = [
  { value: "new" as const, label: "New", Icon: Sparkles },
  { value: "contacted" as const, label: "Contacted", Icon: MessageCircle },
  { value: "closed" as const, label: "Closed", Icon: CircleCheck },
];
export function StatusPicker({ value, onChange, disabled = false, name, id }: {
  value: Status; onChange: (status: Status) => Promise<void> | void;
  disabled?: boolean; name: string; id?: string;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const selected = options.find(option => option.value === value)!;
  return (
    <DropdownMenu.Root open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenu.Trigger asChild>
        <button ref={trigger} id={id} type="button" disabled={disabled}
          className={"status-badge status-trigger " + value}
          aria-label={"Change status for " + name + ": " + selected.label}
          onClick={event => event.stopPropagation()}>
          <selected.Icon size={13} />
          {selected.label}
          <ChevronDown size={12} />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal container={trigger.current?.closest("dialog") ?? undefined}>
        <DropdownMenu.Content className="status-menu" align="start" sideOffset={8} collisionPadding={12}
          onClick={event => event.stopPropagation()}>
          <DropdownMenu.Label className="status-menu-label">Set a status</DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={value} onValueChange={next => { if (next !== value) void onChange(next as Status); }}>
            {options.map(({ value: status, label, Icon }) => (
              <DropdownMenu.RadioItem key={status} value={status} className={"status-option " + status}>
                <Icon size={18} /><span>{label}</span>
                <DropdownMenu.ItemIndicator><Check size={16} /></DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
