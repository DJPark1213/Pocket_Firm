import { useRef, useState, type PointerEvent } from "react";
import "./viewport.css";

export function useViewport(ko: boolean, labels = true) {
  const [view, set] = useState({ scale: 1, x: 0, y: 0 });
  const [hidden, hide] = useState(false);
  const moved = useRef(false);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const l = (en: string, kr: string) => (ko ? kr : en);
  function zoom(step: number, px = 0, py = 0) {
    set((v) => {
      const scale = Math.min(2, Math.max(0.75, v.scale + step * 0.25));
      const ratio = scale / v.scale;
      return { scale, x: px + (v.x - px) * ratio, y: py + (v.y - py) * ratio };
    });
  }
  function end(e: PointerEvent) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    host.current?.classList.remove("panning");
    e.stopPropagation();
  }
  const viewport = {
    ref: host,
    onWheel: (e: React.WheelEvent<HTMLDivElement>) => {
      if (!e.deltaY || e.ctrlKey || e.buttons) return;
      const r = e.currentTarget.getBoundingClientRect();
      zoom(
        -Math.sign(e.deltaY),
        (e.clientX - r.left) / r.width - 0.5,
        (e.clientY - r.top) / r.height - 0.5,
      );
    },
    onPointerDownCapture: (e: PointerEvent<HTMLDivElement>) => {
      moved.current = false;
      if (e.button === 0 && labels) {
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        return;
      }
      if (e.button !== 1) return;
      e.preventDefault();
      e.stopPropagation();
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.classList.add("panning");
    },
    onPointerMoveCapture: (e: PointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      e.stopPropagation();
      if (!e.buttons) {
        end(e);
        return;
      }
      if (!moved.current && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4)
        return;
      moved.current = true;
      if (!e.currentTarget.hasPointerCapture(e.pointerId))
        e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.classList.add("panning");
      const dx = (e.clientX - d.x) / e.currentTarget.clientWidth,
        dy = (e.clientY - d.y) / e.currentTarget.clientHeight;
      d.x = e.clientX;
      d.y = e.clientY;
      set((v) => ({
        ...v,
        x: Math.max(-v.scale / 2, Math.min(v.scale / 2, v.x + dx)),
        y: Math.max(-v.scale / 2, Math.min(v.scale / 2, v.y + dy)),
      }));
    },
    onPointerUpCapture: end,
    onPointerCancel: end,
    onLostPointerCapture: end,
    onClickCapture: (e: React.MouseEvent) => {
      if (moved.current && e.detail) {
        e.preventDefault();
        e.stopPropagation();
        moved.current = false;
      }
    },
    onAuxClick: (e: React.MouseEvent) => {
      if (e.button === 1) e.preventDefault();
    },
  };
  const style = {
    transform:
      "translate(" +
      view.x * 100 +
      "cqw," +
      view.y * 100 +
      "cqh) scale(" +
      view.scale +
      ")",
  };
  const eye = l(
    hidden ? "Show labels" : "Hide labels",
    hidden ? "이름표 표시" : "이름표 숨기기",
  );
  const controls = (
    <div className="viewTools">
      <button
        data-tip={l("Zoom out", "축소")}
        aria-label={l("Zoom out", "축소")}
        disabled={view.scale <= 0.75}
        onClick={() => zoom(-1)}
      >
        −
      </button>
      <button
        className="fitView"
        data-tip={l(
          "Reset view · Wheel to zoom · Middle-drag to pan",
          "화면 초기화 · 휠로 확대/축소 · 가운데 버튼으로 이동",
        )}
        aria-label={l("Reset view", "화면 초기화")}
        onClick={() => set({ scale: 1, x: 0, y: 0 })}
      >
        {view.scale * 100}%
      </button>
      <button
        data-tip={l("Zoom in", "확대")}
        aria-label={l("Zoom in", "확대")}
        disabled={view.scale >= 2}
        onClick={() => zoom(1)}
      >
        +
      </button>
      <button
        aria-label={l("Recenter", "중앙 정렬")}
        data-tip={l("Recenter", "중앙 정렬")}
        onClick={() => set((v) => ({ ...v, x: 0, y: 0 }))}
      >
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <circle cx="12" cy="12" r="7.5" />
          <circle cx="12" cy="12" r="2" />
          <path d="M12 1v5m0 12v5M1 12h5m12 0h5" />
        </svg>
      </button>
      {labels && (
        <button data-tip={eye} aria-label={eye} onClick={() => hide(!hidden)}>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
            <circle cx="12" cy="12" r="3.4" />
            {hidden && <path d="M3 3L21 21" />}
          </svg>
        </button>
      )}
    </div>
  );
  return { viewport, style, hidden, controls };
}
