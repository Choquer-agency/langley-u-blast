import React, { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Search, Send, X } from "lucide-react";
import { Input } from "./input";
export interface Action {
  id: string;
  label: string;
  icon: React.ReactNode;
  description?: string;
}
type Props = {
  actions: Action[];
  query: string;
  onQueryChange: (value: string) => void;
  onSelect: (action: Action) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
};
export function ActionSearchBar({
  actions,
  query,
  onQueryChange,
  onSelect,
  inputRef,
}: Props) {
  const [focused, setFocused] = useState(false),
    [dismissed, setDismissed] = useState(false),
    [activeIndex, setActiveIndex] = useState(-1);
  const root = useRef<HTMLDivElement>(null),
    listId = useId(),
    reduced = useReducedMotion();
  const results = actions.slice(0, 3),
    open = focused && !dismissed && query.trim().length > 0;
  const resultKey = results.map((result) => result.id).join("|");
  useEffect(() => setActiveIndex(-1), [resultKey]);
  const active =
    activeIndex >= 0 && activeIndex < results.length ? activeIndex : -1;
  useEffect(() => {
    setActiveIndex(-1);
    setDismissed(false);
  }, [query]);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setDismissed(true);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        setFocused(true);
        setDismissed(false);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [inputRef]);
  function select(action: Action) {
    setDismissed(true);
    setActiveIndex(-1);
    onSelect(action);
  }
  return (
    <div ref={root} className="global-search action-search">
      <div className="search-input-shell">
        <Input
          ref={inputRef}
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onFocus={() => {
            setFocused(true);
          }}
          onBlur={() => setFocused(false)}
          onPointerDown={() => setDismissed(false)}
          placeholder="Search leads"
          aria-label="Search leads"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={
            open && active >= 0 ? `${listId}-${results[active].id}` : undefined
          }
          autoComplete="off"
          spellCheck={false}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              setDismissed(true);
              setActiveIndex(-1);
            } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setDismissed(false);
              setActiveIndex((old) =>
                !results.length
                  ? -1
                  : old < 0
                    ? event.key === "ArrowDown"
                      ? 0
                      : results.length - 1
                    : (old +
                        (event.key === "ArrowDown" ? 1 : -1) +
                        results.length) %
                      results.length,
              );
            } else if (event.key === "Enter" && open && results.length) {
              event.preventDefault();
              select(results[active >= 0 ? active : 0]);
            }
          }}
        />
        {query && (
          <button
            className="search-clear"
            aria-label="Clear search"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onQueryChange("");
              inputRef.current?.focus();
            }}
          >
            <X size={13} />
          </button>
        )}
        <span className="search-trailing-icon" aria-hidden="true">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={query ? "send" : "search"}
              initial={{ y: reduced ? 0 : -8, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: reduced ? 0 : 8, opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.12 }}
            >
              {query ? <Send size={15} /> : <Search size={16} />}
            </motion.span>
          </AnimatePresence>
        </span>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            className="search-suggestions"
            initial={{ opacity: 0, y: reduced ? 0 : -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduced ? 0 : -3 }}
            transition={{ duration: reduced ? 0 : 0.12 }}
          >
            <div className="search-suggestions-heading">
              Closest matches
              <span>
                {results.length ? `${results.length} shown` : "0 results"}
              </span>
            </div>
            <ul id={listId} role="listbox" aria-label="Matching leads">
              {results.map((action, index) => (
                <li
                  key={action.id}
                  id={`${listId}-${action.id}`}
                  role="option"
                  aria-selected={active === index}
                >
                  <button
                    tabIndex={-1}
                    className={
                      "search-result " + (active === index ? "is-active" : "")
                    }
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => select(action)}
                  >
                    {action.icon}
                    <span className="search-result-copy">
                      <strong>{action.label}</strong>
                      <span title={action.description}>
                        {action.description}
                      </span>
                    </span>
                    <ArrowUpRight size={14} className="search-result-arrow" />
                  </button>
                </li>
              ))}
            </ul>
            {!results.length && (
              <p className="search-no-results">
                No matching leads. Try a name, email or number.
              </p>
            )}
            <div className="search-suggestions-footer">
              <span>↑↓ navigate · ↵ open</span>
              <span>Esc close</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
