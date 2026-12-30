import { useEffect, useRef } from "react";
import "./tooltip.css";

// One shared top-layer tooltip, including controls inside scrolling sidebars.
export function Tooltip() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tip = ref.current!;
    let anchor: HTMLElement | null = null;
    let timer = 0;
    const observer = new MutationObserver(() => {
      if (!anchor?.isConnected || anchor.dataset.tip !== tip.textContent)
        hide();
    });
    function hide() {
      clearTimeout(timer);
      observer.disconnect();
      if (anchor) {
        const ids = anchor
          .getAttribute("aria-describedby")
          ?.split(/\s+/)
          .filter((id) => id !== tip.id);
        if (ids?.length) anchor.setAttribute("aria-describedby", ids.join(" "));
        else anchor.removeAttribute("aria-describedby");
      }
      if (tip.matches(":popover-open")) tip.hidePopover();
      anchor = null;
    }
    function enter(e: PointerEvent | FocusEvent) {
      if (e instanceof PointerEvent && (e.buttons || e.pointerType === "touch"))
        return;
      if (
        e.type === "focusin" &&
        e.target instanceof Element &&
        !e.target.matches(":focus-visible")
      )
        return;
      const el =
        e.target instanceof Element
          ? e.target.closest<HTMLElement>("[data-tip]")
          : null;
      if (el === anchor) return;
      hide();
      if (!el?.dataset.tip) return;
      anchor = el;
      timer = window.setTimeout(
        () => {
          if (!el.isConnected || !el.dataset.tip) return hide();
          tip.textContent = el.dataset.tip;
          tip.showPopover();
          const box = el.getBoundingClientRect();
          const center = box.left + box.width / 2;
          const width = tip.offsetWidth,
            height = tip.offsetHeight;
          const x = Math.max(
            8,
            Math.min(center - width / 2, innerWidth - width - 8),
          );
          const below =
            box.top < height + 18 && innerHeight - box.bottom > box.top;
          const y = below ? box.bottom + 10 : box.top - height - 10;
          tip.style.left = x + "px";
          tip.style.top =
            Math.max(8, Math.min(y, innerHeight - height - 8)) + "px";
          tip.style.setProperty(
            "--arrow",
            Math.min(width - 12, Math.max(12, center - x)) + "px",
          );
          tip.classList.toggle("below", below);
          el.setAttribute(
            "aria-describedby",
            [el.getAttribute("aria-describedby"), tip.id]
              .filter(Boolean)
              .join(" "),
          );
          observer.observe(document.body, { childList: true, subtree: true });
          observer.observe(el, {
            attributes: true,
            attributeFilter: ["data-tip"],
          });
        },
        e.type === "focusin" ? 0 : 320,
      );
    }
    function leave(e: PointerEvent | FocusEvent) {
      if (
        anchor &&
        !(e.relatedTarget instanceof Node && anchor.contains(e.relatedTarget))
      )
        hide();
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (tip.matches(":popover-open")) {
        e.stopPropagation();
        e.preventDefault();
      }
      hide();
    };
    const listeners = new AbortController();
    const opts = { capture: true, signal: listeners.signal };
    document.addEventListener("pointerover", enter, opts);
    document.addEventListener("pointerout", leave, opts);
    document.addEventListener("focusin", enter, opts);
    document.addEventListener("focusout", leave, opts);
    document.addEventListener("pointerdown", hide, opts);
    document.addEventListener("keydown", escape, opts);
    document.addEventListener("scroll", hide, opts);
    window.addEventListener("resize", hide, opts);
    window.addEventListener("blur", hide, opts);
    return () => {
      listeners.abort();
      hide();
    };
  }, []);
  return <div id="office-tip" ref={ref} role="tooltip" popover="manual" />;
}
