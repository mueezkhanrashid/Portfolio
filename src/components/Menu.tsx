import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { Check, ChevronDown, Link2, Printer, Share2, type LucideIcon } from "lucide-react";
import { copyText } from "../lib/clipboard";
import { openSafeExternal } from "../lib/security";
import { ease } from "./Primitives";

export interface MenuOption {
  id: string;
  label: string;
  hint?: string;
  icon?: LucideIcon;
}

const ITEM =
  "flex min-h-11 w-full items-center gap-3 rounded-[11px] px-3 py-2.5 text-left text-[14px] leading-none transition-colors outline-none";
const PANEL_W = 252;

interface MenuProps {
  options: MenuOption[];
  onSelect: (id: string) => void;
  activeId?: string;
  menuLabel: string;
  button: (state: { open: boolean }) => ReactNode;
  align?: "start" | "end";
  side?: "top" | "bottom";
  tone?: "light" | "dark";
  className?: string;
}

/**
 * A listbox-style menu button: opens on click, closes on select / Escape /
 * outside click, keeps Tab and the arrow keys working, and renders its panel
 * in a portal so panels inside dialogs and clipped sections are never cut off.
 */
export function DropdownMenu({
  options,
  onSelect,
  activeId,
  menuLabel,
  button,
  align = "end",
  side = "bottom",
  tone = "light",
  className = "",
}: MenuProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const entryPosition = useRef<"first" | "last" | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const target = activeId ? options.findIndex((option) => option.id === activeId) : -1;
    const raf = requestAnimationFrame(() => {
      const items = panelRef.current?.querySelectorAll<HTMLButtonElement>("[role='menuitem']");
      if (!items?.length) return;
      const index = entryPosition.current === "last" ? items.length - 1 : entryPosition.current === "first" ? 0 : target >= 0 ? target : 0;
      items[index]?.focus();
      entryPosition.current = null;
    });

    const onPointerDown = (event: PointerEvent) => {
      const node = event.target as Node | null;
      if (panelRef.current?.contains(node) || triggerRef.current?.contains(node)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Escape belongs to the menu while it is open, not to the dialog behind it.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, activeId, options]);

  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => setRect(triggerRef.current?.getBoundingClientRect() ?? null);
    measure();
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
    };
  }, [open]);

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(panelRef.current?.querySelectorAll<HTMLButtonElement>("[role='menuitem']") ?? []);
    if (!items.length) return;
    const at = Math.max(0, items.findIndex((item) => item === document.activeElement));
    const go = (next: number) => {
      event.preventDefault();
      items[(next + items.length) % items.length]?.focus();
    };
    if (event.key === "ArrowDown") go(at + 1);
    else if (event.key === "ArrowUp") go(at - 1);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(items.length - 1);
    else if (event.key === "Tab") setOpen(false);
  };

  const panel =
    open && rect
      ? (() => {
          const width = Math.min(PANEL_W, window.innerWidth - 24);
          const left =
            align === "end"
              ? Math.min(Math.max(12, rect.right - width), window.innerWidth - width - 12)
              : Math.min(Math.max(12, rect.left), window.innerWidth - width - 12);
          const below = window.innerHeight - rect.bottom - 16;
          const above = rect.top - 16;
          const estimatedHeight = options.length * 44 + 12;
          const useTop = side === "top"
            ? above >= Math.min(estimatedHeight, 220) || above > below
            : below < Math.min(estimatedHeight, 220) && above > below;
          const vertical =
            useTop
              ? { bottom: window.innerHeight - rect.top + 8 }
              : { top: rect.bottom + 8 };
          return createPortal(
            <motion.div
              ref={panelRef}
              id={menuId}
              data-menu-panel=""
              data-lenis-prevent
              role="menu"
              aria-label={menuLabel}
              onKeyDown={onKeyDown}
              initial={{ opacity: 0, y: useTop ? 6 : -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: side === "top" ? 4 : -4, scale: 0.98 }}
              transition={{ duration: 0.2, ease }}
              style={{ position: "fixed", left, width, maxHeight: Math.max(80, Math.min(400, useTop ? above : below)), ...vertical }}
              className={`fancy-scroll z-[120] overflow-y-auto rounded-[16px] border p-1.5 outline-none ${
                tone === "dark"
                  ? "border-white/12 bg-night text-cream shadow-[0_24px_60px_rgba(13,19,43,0.5)]"
                  : "border-ink/12 bg-cream text-ink shadow-[0_20px_50px_rgba(21,25,46,0.18)]"
              }`}
            >
              {options.map((option) => {
                const Icon = option.icon;
                const selected = option.id === activeId;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    aria-current={selected ? "true" : undefined}
                    onClick={() => {
                      onSelect(option.id);
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                    className={`${ITEM} ${
                      tone === "dark"
                        ? "text-cream/85 hover:bg-white/10 hover:text-cream focus-visible:bg-white/10 focus-visible:text-cream"
                        : "text-ink/80 hover:bg-ink hover:text-cream focus-visible:bg-ink focus-visible:text-cream"
                    }`}
                  >
                    {Icon && <Icon size={15} strokeWidth={1.9} className="shrink-0 opacity-70" />}
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                    {option.hint && (
                      <span className="shrink-0 font-mono text-[12px] opacity-55">{option.hint}</span>
                    )}
                    {selected && <Check size={15} className="shrink-0 text-coral" strokeWidth={2.4} />}
                  </button>
                );
              })}
            </motion.div>,
            document.body
          );
        })()
      : null;

  return (
    <span className={`relative inline-flex ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          entryPosition.current = event.key === "ArrowUp" ? "last" : "first";
          setOpen(true);
        }}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex"
      >
        {button({ open })}
      </button>
      {panel}
    </span>
  );
}

/* ------------------------------------------------------------------ share */

const PAGE_SHARE = "Mueez Rashid — software engineer & creative builder";

export function ShareMenu({ tone = "light", side = "bottom" }: { tone?: "light" | "dark"; side?: "top" | "bottom" }) {
  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const options = useMemo<MenuOption[]>(
    () => [
      ...(canShare ? [{ id: "system", label: "Share…", icon: Share2 }] : []),
      { id: "copy", label: copied === "done" ? "Link copied" : "Copy page link", icon: copied === "done" ? Check : Link2 },
      { id: "x", label: "Share on X", hint: "x.com" },
      { id: "linkedin", label: "Share on LinkedIn", hint: "linkedin.com" },
      { id: "whatsapp", label: "Share on WhatsApp", hint: "wa.me" },
      { id: "print", label: "Print this page", icon: Printer },
    ],
    [canShare, copied]
  );

  const choose = async (id: string) => {
    const url = window.location.href;
    const text = document.title || PAGE_SHARE;
    const open = (href: string) => openSafeExternal(href);

    if (id === "system") {
      navigator.share?.({ title: text, url }).catch(() => undefined);
      return;
    }
    if (id === "copy") {
      setCopied((await copyText(url)) ? "done" : "failed");
      window.setTimeout(() => setCopied("idle"), 2200);
      return;
    }
    if (id === "x") open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`);
    if (id === "linkedin") open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`);
    if (id === "whatsapp") open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`);
    if (id === "print") window.print();
  };

  const shell =
    tone === "dark"
      ? "border-cream/30 text-cream hover:bg-cream hover:text-ink"
      : "border-ink/30 text-ink hover:bg-ink hover:text-cream";

  return (
    <DropdownMenu
      menuLabel="Share this page"
      options={options}
      side={side}
      tone={tone}
      onSelect={(id) => void choose(id)}
      button={({ open }) => (
        <span
          className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[13px] font-semibold transition-colors ${shell} ${
            open ? "border-coral text-coral" : ""
          }`}
        >
          <Share2 size={15} strokeWidth={1.9} />
          {copied === "failed" ? "Copy failed" : copied === "done" ? "Copied" : "Share"}
          <ChevronDown
            size={13}
            className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </span>
      )}
    />
  );
}
