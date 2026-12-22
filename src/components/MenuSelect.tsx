import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";

export interface MenuSelectOption {
  value: string;
  label: string;
  meta?: string;
}

interface MenuSelectProps {
  value: string;
  options: MenuSelectOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  searchable?: boolean;
  dot?: "blue" | "red";
  variant?: "default" | "inline";
  testId?: string;
  align?: "left" | "right";
}

export function MenuSelect({
  value,
  options,
  onChange,
  ariaLabel,
  searchable = false,
  dot,
  variant = "default",
  testId,
  align = "left",
}: MenuSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => options.find((o) => o.value === value) ?? options[0],
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.meta && o.meta.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    if (searchable) {
      requestAnimationFrame(() => searchRef.current?.focus());
    }
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, searchable]);

  return (
    <div className="menu-select" ref={rootRef}>
      <button
        type="button"
        className={
          "menu-select-trigger" +
          (variant === "inline" ? " inline" : "") +
          (open ? " open" : "")
        }
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        data-testid={testId}
        onClick={() => setOpen((v) => !v)}
      >
        {dot && <span className={"side-dot " + dot} aria-hidden="true" />}
        <span className="menu-select-label">{selected?.label ?? value}</span>
        <ChevronDown size={14} className="menu-select-chevron" aria-hidden="true" />
      </button>

      {open && (
        <div
          className={"menu-select-popover" + (align === "right" ? " align-right" : "")}
          role="listbox"
          aria-label={ariaLabel}
        >
          {searchable && options.length > 7 && (
            <div className="menu-select-search">
              <Search size={13} className="menu-select-search-icon" />
              <input
                ref={searchRef}
                type="text"
                className="menu-select-search-input"
                placeholder="Filter..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={"Filter " + ariaLabel}
              />
            </div>
          )}
          <div className="menu-select-list">
            {filtered.length === 0 ? (
              <div className="menu-select-empty">No matches</div>
            ) : (
              filtered.map((opt) => {
                const isActive = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    className={"menu-select-item" + (isActive ? " active" : "")}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                  >
                    <span className="menu-select-item-text">
                      <span>{opt.label}</span>
                      {opt.meta && <span className="menu-select-item-meta">{opt.meta}</span>}
                    </span>
                    {isActive && <Check size={14} className="menu-select-check" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
