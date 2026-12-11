"use client";
import { Check, Info, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

type ToastKind = "success" | "info";

interface ToastOptions {
  description?: string;
  duration?: number;
}

interface ToastItem extends ToastOptions {
  id: number;
  kind: ToastKind;
  title: string;
}

interface InlineErrorItem {
  id: number;
  message: string;
  target: HTMLElement;
  location: "field" | "actions" | "section" | "page";
}

interface InlineErrorOptions {
  field?: HTMLElement;
  /** 비동기 처리 중 버튼이 비활성화되어 포커스를 잃는 경우, 클릭한 요소를 미리 넘긴다. */
  anchor?: Element | null;
  page?: boolean;
}

const emptyToasts: readonly ToastItem[] = [];
const listeners = new Set<() => void>();
let toasts: readonly ToastItem[] = emptyToasts;
let inlineError: InlineErrorItem | null = null;
let nextId = 0;

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function show(kind: ToastKind, title: string, options: ToastOptions = {}) {
  const duplicate = toasts.find(
    (item) =>
      item.kind === kind &&
      item.title === title &&
      item.description === options.description,
  );
  if (duplicate) return duplicate.id;

  const id = ++nextId;
  toasts = [...toasts, { id, kind, title, ...options }].slice(-3);
  emit();
  return id;
}

function showInlineError(message: string, options: InlineErrorOptions = {}) {
  if (typeof document === "undefined") return -1;

  const activeElement = options.anchor ?? document.activeElement;
  const field = options.field ?? null;
  const dialog = activeElement instanceof HTMLElement
    ? activeElement.closest<HTMLElement>("[role='dialog']")
    : null;
  const currentDialog = dialog ?? document.querySelector<HTMLElement>("[role='dialog']");
  const actionsContainer = activeElement instanceof HTMLElement
    ? activeElement.closest<HTMLElement>("[data-inline-error-actions]")
    : null;
  const footer = actionsContainer ?? currentDialog?.querySelector<HTMLElement>("[data-inline-error-actions]");
  const pageContext = activeElement instanceof HTMLElement
    ? activeElement.closest<HTMLElement>("form, section")
    : null;
  const main = document.querySelector<HTMLElement>("main");
  const fieldParent = field?.parentElement;
  const fieldTarget = fieldParent?.tagName === "LABEL"
    ? fieldParent.parentElement ?? fieldParent
    : fieldParent;
  const target = fieldTarget ?? (options.page ? main : null) ?? footer ?? currentDialog ?? pageContext ?? main ?? document.body;
  const location = field
    ? "field"
    : !options.page && (footer || currentDialog)
      ? "actions"
      : !options.page && pageContext
        ? "section"
        : "page";

  inlineError = { id: ++nextId, message, target, location };
  emit();
  return inlineError.id;
}

function clearInlineError() {
  if (!inlineError) return;
  inlineError = null;
  emit();
}

export const toast = {
  success: (title: string, options?: ToastOptions) => {
    // 성공했다면 직전 실패 메시지는 더 이상 유효하지 않다.
    clearInlineError();
    return show("success", title, options);
  },
  inlineError: showInlineError,
  info: (title: string, options?: ToastOptions) => show("info", title, options),
  dismiss: (id: number) => {
    toasts = toasts.filter((item) => item.id !== id);
    emit();
  },
  clear: () => {
    toasts = emptyToasts;
    inlineError = null;
    emit();
  },
};

const icons = { success: Check, info: Info };

function ToastCard({ item }: { item: ToastItem }) {
  const [paused, setPaused] = useState(false);
  const Icon = icons[item.kind];

  useEffect(() => {
    if (paused || item.duration === Infinity) return;
    const timer = window.setTimeout(
      () => toast.dismiss(item.id),
      item.duration ?? 5000,
    );
    return () => window.clearTimeout(timer);
  }, [paused, item.duration, item.id, item.kind]);

  return (
    <div
      role="status"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setPaused(false);
        }
      }}
      className="border-border bg-card text-card-foreground pointer-events-auto flex items-center gap-3 rounded-[var(--radius)] border px-4 py-3 shadow-lg"
    >
      <span className="bg-muted text-foreground flex size-8 shrink-0 items-center justify-center rounded-md">
        <Icon aria-hidden="true" className="size-5" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="whitespace-pre-line break-words text-sm font-semibold leading-5">
          {item.title}
        </p>
        {item.description && (
          <p className="text-muted-foreground mt-0.5 break-words text-[13px] leading-5">
            {item.description}
          </p>
        )}
      </div>
      <button
        type="button"
        aria-label="알림 닫기"
        onClick={() => toast.dismiss(item.id)}
        className="text-foreground hover:bg-muted focus-visible:bg-muted flex size-8 shrink-0 items-center justify-center rounded-md focus:outline-none"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

export function Toast() {
  const items = useSyncExternalStore(
    subscribe,
    () => toasts,
    () => emptyToasts,
  );
  const currentInlineError = useSyncExternalStore(
    subscribe,
    () => inlineError,
    () => null,
  );

  useEffect(() => {
    const clearEditedFieldError = (event: Event) => {
      const editedElement = event.target;
      if (!inlineError || !(editedElement instanceof Node)) return;
      // 필드 오류는 해당 필드, 다이얼로그 하단 오류는 같은 다이얼로그 안의 입력이 바뀌면 지운다.
      const scope = inlineError.location === "field"
        ? inlineError.target
        : inlineError.location === "actions"
          ? inlineError.target.closest("[role='dialog']")
          : null;
      if (scope?.contains(editedElement)) {
        clearInlineError();
      }
    };

    document.addEventListener("input", clearEditedFieldError, true);
    document.addEventListener("change", clearEditedFieldError, true);
    return () => {
      document.removeEventListener("input", clearEditedFieldError, true);
      document.removeEventListener("change", clearEditedFieldError, true);
    };
  }, []);

  return (
    <>
      <div className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col gap-2 sm:inset-x-auto sm:bottom-auto sm:right-6 sm:top-6 sm:w-[min(24rem,calc(100vw-3rem))]">
        {items.map((item) => (
          <ToastCard key={item.id} item={item} />
        ))}
      </div>
      {currentInlineError && createPortal(
        <p
          role="alert"
          className={currentInlineError.location === "actions"
            ? "text-destructive order-first basis-full text-sm"
            : currentInlineError.location === "field"
              ? "text-destructive mt-1 text-sm"
              : currentInlineError.location === "section"
                ? "text-destructive mt-2 text-sm"
              : "text-destructive mt-4 px-4 text-sm sm:px-6 md:px-8"}
        >
          {currentInlineError.message}
        </p>,
        currentInlineError.target,
      )}
    </>
  );
}
