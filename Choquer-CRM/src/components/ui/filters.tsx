import { requestId } from "../../../shared/ids.mjs";
import React, { useRef, useState } from "react";
import { Popover, DropdownMenu } from "radix-ui";
import {
  ArrowLeft,
  ArrowUpDown,
  CalendarDays,
  Check,
  ChevronDown,
  Circle,
  Globe,
  ListFilter,
  Plus,
  UserRound,
  X,
} from "lucide-react";

export type LeadFilter = {
  id: string;
  type: "status" | "received" | "salesPerson" | "event";
  operator: "is" | "is_not" | "before" | "after";
  value: string[];
};
type Option = { value: string; label: string };
type Props = {
  filters: LeadFilter[];
  setFilters: React.Dispatch<React.SetStateAction<LeadFilter[]>>;
  salesPeople: string[];
  eventNames: string[];
  sort: "name" | "newest";
  setSort: (value: "name" | "newest") => void;
};
const fields = [
  { type: "status", label: "Status", icon: Circle },
  { type: "received", label: "Received", icon: CalendarDays },
  { type: "salesPerson", label: "Sales Person", icon: UserRound },
  { type: "event", label: "Event", icon: CalendarDays },
] as const;
const sortOptions = [
  { value: "name", label: "Sort by name", icon: ArrowUpDown },
  { value: "newest", label: "Sort by newest first", icon: CalendarDays },
] as const;
const statusOptions: Option[] = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "closed", label: "Closed" },
];
const definition = (type: LeadFilter["type"]) =>
  fields.find((field) => field.type === type)!;
const optionsFor = (type: LeadFilter["type"], people: string[], events: string[]): Option[] =>
  type === "status"
    ? statusOptions
    : type === "event" ? events.map(name => ({ value: name, label: name })) : [
        { value: "", label: "Unassigned" },
        ...people.map((name) => ({ value: name, label: name })),
      ];
function ValueIcon({
  type,
  value,
}: {
  type: LeadFilter["type"];
  value: string;
}) {
  if (type === "status")
    return <span className={"filter-status-dot " + value} aria-hidden="true" />;
  if (type === "event") return <CalendarDays size={14} />;
  return value === "Website" ? <Globe size={14} /> : <UserRound size={14} />;
}
function Options({
  children,
  multiple = false,
}: {
  children: React.ReactNode;
  multiple?: boolean;
}) {
  return (
    <div
      className="filter-option-list"
      role="listbox"
      aria-multiselectable={multiple}
      onKeyDown={(event) => {
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key))
          return;
        event.preventDefault();
        const options = Array.from(
          event.currentTarget.querySelectorAll<HTMLButtonElement>(
            '[role="option"]',
          ),
        );
        const at = options.indexOf(document.activeElement as HTMLButtonElement);
        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? options.length - 1
              : (at + (event.key === "ArrowDown" ? 1 : -1) + options.length) %
                options.length;
        options[next]?.focus();
      }}
    >
      {children}
    </div>
  );
}
function ValuePicker({
  filter,
  people,
  events,
  onChange,
}: {
  filter: LeadFilter;
  people: string[];
  events: string[];
  onChange: (values: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const name = definition(filter.type).label;
  const options = optionsFor(filter.type, people, events);
  const selected = options.filter((option) =>
    filter.value.includes(option.value),
  );
  const text =
    filter.type === "received"
      ? filter.value[0] || "Choose date"
      : selected.length === 1
        ? selected[0].label
        : selected.length
          ? `${selected.length} selected`
          : "Any";
  const visible = options;
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
      }}
    >
      <Popover.Trigger asChild>
        <button
          className="filter-segment filter-value"
          aria-label={`Change ${name} values`}
        >
          <span>{text}</span>
          <ChevronDown size={11} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="filter-popover"
          align="start"
          sideOffset={7}
          collisionPadding={16}
        >
          {filter.type === "received" ? (
            <div className="filter-date-picker">
              <label htmlFor={"filter-date-" + filter.id}>Received date</label>
              <input
                id={"filter-date-" + filter.id}
                type="date"
                value={filter.value[0] || ""}
                onChange={(e) =>
                  onChange(e.target.value ? [e.target.value] : [])
                }
              />
              <button className="primary" onClick={() => setOpen(false)}>
                Done
              </button>
            </div>
          ) : (
            <>
              <Options multiple>
                {visible.map((option) => (
                  <button
                    className="filter-option"
                    key={option.value}
                    role="option"
                    aria-selected={filter.value.includes(option.value)}
                    onClick={() =>
                      onChange(
                        filter.value.includes(option.value)
                          ? filter.value.filter((v) => v !== option.value)
                          : [...filter.value, option.value],
                      )
                    }
                  >
                    <ValueIcon type={filter.type} value={option.value} />
                    <span>{option.label}</span>
                    <span
                      className={
                        "filter-checkbox " +
                        (filter.value.includes(option.value) ? "checked" : "")
                      }
                    >
                      {filter.value.includes(option.value) && (
                        <Check size={11} />
                      )}
                    </span>
                  </button>
                ))}
                {!visible.length && (
                  <p className="filter-no-results">No results found.</p>
                )}
              </Options>
              <div className="filter-popover-footer">
                <button onClick={() => onChange([])}>Clear selection</button>
                <button onClick={() => setOpen(false)}>Done</button>
              </div>
            </>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
export default function LeadFilters({
  filters,
  setFilters,
  salesPeople,
  eventNames,
  sort,
  setSort,
}: Props) {
  const [open, setOpen] = useState(false),
    [selectedField, setSelectedField] = useState<LeadFilter["type"] | null>(
      null,
    );
  const trigger = useRef<HTMLButtonElement>(null);
  const update = (id: string, patch: Partial<LeadFilter>) =>
    setFilters((previous) =>
      previous.map((filter) =>
        filter.id === id ? { ...filter, ...patch } : filter,
      ),
    );
  function add(type: LeadFilter["type"], value: string) {
    setFilters((previous) => [
      ...previous,
      { id: requestId(), type, operator: "is", value: [value] },
    ]);
    setOpen(false);
    setSelectedField(null);
  }
  return (
    <div className="filters-toolbar" role="group" aria-label="Lead filters">
      {filters.length > 0 && (
        <div className="filter-chip-list">
          {filters.map((filter) => {
            const field = definition(filter.type),
              Icon = field.icon;
            return (
              <div className="filter-chip" key={filter.id}>
                <span className="filter-segment filter-field">
                  <Icon size={13} />
                  {field.label}
                </span>
                <DropdownMenu.Root>
                  <DropdownMenu.Trigger asChild>
                    <button
                      className="filter-segment filter-operator"
                      aria-label={`Change ${field.label} operator`}
                    >
                      {filter.operator === "is"
                        ? filter.value.length > 1
                          ? "is any of"
                          : "is"
                        : filter.operator === "is_not"
                          ? filter.value.length > 1
                            ? "is none of"
                            : "is not"
                          : filter.operator}
                      <ChevronDown size={10} />
                    </button>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content
                      className="filter-popover filter-operator-menu"
                      sideOffset={7}
                      collisionPadding={16}
                    >
                      {(
                        [
                          "is",
                          "is_not",
                          ...(filter.type === "received"
                            ? ["before", "after"]
                            : []),
                        ] as LeadFilter["operator"][]
                      ).map((operator) => (
                        <DropdownMenu.Item
                          className="filter-option"
                          key={operator}
                          onSelect={() => update(filter.id, { operator })}
                        >
                          {operator === "is_not" ? "is not" : operator}
                          <span className="filter-choice-check">
                            {filter.operator === operator && (
                              <Check size={13} />
                            )}
                          </span>
                        </DropdownMenu.Item>
                      ))}
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
                <ValuePicker
                  filter={filter}
                  people={salesPeople}
                  events={eventNames}
                  onChange={(value) => update(filter.id, { value })}
                />
                <button
                  className="filter-remove"
                  aria-label={`Remove ${field.label} filter`}
                  onClick={() => {
                    setFilters((previous) =>
                      previous.filter((f) => f.id !== filter.id),
                    );
                    trigger.current?.focus();
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            );
          })}
          <button className="filters-clear" onClick={() => setFilters([])}>
            Clear all
          </button>
        </div>
      )}
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setSelectedField(null);
        }}
      >
        <Popover.Trigger asChild>
          <button
            ref={trigger}
            className={"filter-add" + (filters.length ? " filter-add-more" : "")}
            aria-label="Filter and sort leads"
          >
            {filters.length ? <Plus size={15} /> : <><ListFilter size={15} /><span>Filter</span></>}
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            className="filter-popover"
            align="end"
            side="bottom"
            sideOffset={8}
            collisionPadding={16}
          >
            {selectedField && (
              <button
                className="filter-back"
                onClick={() => {
                  setSelectedField(null);
                }}
              >
                <ArrowLeft size={13} />
                {definition(selectedField).label}
              </button>
            )}
            <Options>
              {selectedField
                ? optionsFor(selectedField, salesPeople, eventNames)
                    .map((option) => (
                      <button
                        className="filter-option"
                        role="option"
                        aria-selected={false}
                        key={option.value}
                        onClick={() => add(selectedField, option.value)}
                      >
                        <ValueIcon type={selectedField} value={option.value} />
                        {option.label}
                      </button>
                    ))
                : fields
                    .map((field) => (
                      <button
                        className="filter-option"
                        role="option"
                        aria-selected={false}
                        key={field.type}
                        onClick={() => {
                          if (field.type === "received") {
                            const now = new Date();
                            const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
                            add("received", today);
                          } else {
                            setSelectedField(field.type);
                          }
                        }}
                      >
                        <field.icon size={14} />
                        {field.label}
                        <ChevronDown
                          size={11}
                          className="filter-category-arrow"
                        />
                      </button>
                    ))}
              {!selectedField &&
                sortOptions.length > 0 && (
                  <>
                    <div className="filter-menu-divider" role="presentation" />
                    <p className="filter-section-label">Sort</p>
                    {sortOptions
                      .map((option) => (
                        <button
                          className="filter-option"
                          key={option.value}
                          role="option"
                          aria-selected={sort === option.value}
                          onClick={() => {
                            setSort(option.value);
                            setOpen(false);
                            setSelectedField(null);
                          }}
                        >
                          <option.icon size={14} />
                          {option.label}
                          <span className="filter-choice-check">
                            {sort === option.value && <Check size={13} />}
                          </span>
                        </button>
                      ))}
                  </>
                )}
            </Options>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
