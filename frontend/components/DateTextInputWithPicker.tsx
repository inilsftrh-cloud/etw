"use client";

import { useRef } from "react";

type NativeDateInput = HTMLInputElement & {
  showPicker?: () => void;
};

type DateTextInputWithPickerProps = {
  value: string;
  onChange: (value: string) => void;
  inputClassName: string;
  placeholder?: string;
  containerClassName?: string;
  required?: boolean;
  disabled?: boolean;
  buttonLabel?: string;
};

function formatDateIso(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateFromInput(value: string) {
  const [year, month, day] = value.split(/[-/]/).map(Number);
  if (!year || !month || !day) {
    return null;
  }
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function formatDisplayDate(value: string) {
  const date = dateFromInput(value);
  return date
    ? `${date.getFullYear()}년 ${String(date.getMonth() + 1).padStart(2, "0")}월 ${String(
        date.getDate(),
      ).padStart(2, "0")}일`
    : value;
}

function normalizeDateInput(value: string) {
  const trimmed = value.trim();
  const compact = trimmed.replace(/\D/g, "");
  const normalized =
    compact.length === 8
      ? `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6, 8)}`
      : trimmed.replaceAll("/", "-");
  const date = dateFromInput(normalized);
  return date ? formatDateIso(date) : value;
}

function CalendarIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3.5" y="5.5" width="17" height="15" rx="2.5" />
      <path d="M7.5 3.5v4" />
      <path d="M16.5 3.5v4" />
      <path d="M3.5 9.5h17" />
      <path d="M8 13.5h3" />
    </svg>
  );
}

export function DateTextInputWithPicker({
  value,
  onChange,
  inputClassName,
  placeholder = "yyyy/mm/dd",
  containerClassName = "mt-1.5",
  required,
  disabled,
  buttonLabel = "달력 열기",
}: DateTextInputWithPickerProps) {
  const pickerRef = useRef<NativeDateInput | null>(null);
  const normalizedValue = normalizeDateInput(value);
  const pickerValue = dateFromInput(normalizedValue) ? normalizedValue : "";
  const resolvedPlaceholder =
    placeholder === "yyyy/mm/dd" ? "yyyy년 mm월 dd일" : placeholder;

  const openPicker = () => {
    const picker = pickerRef.current;
    if (!picker || disabled) {
      return;
    }
    try {
      if (typeof picker.showPicker === "function") {
        picker.showPicker();
        return;
      }
    } catch {
      // Fallback below keeps older browsers usable.
    }
    picker.focus();
    picker.click();
  };

  return (
    <div className={`relative ${containerClassName}`.trim()}>
      <button
        type="button"
        onClick={openPicker}
        disabled={disabled}
        aria-label={buttonLabel}
        title={buttonLabel}
        className="absolute inset-y-0 left-3 z-10 flex items-center text-slate-400 transition hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <CalendarIcon />
      </button>
      <input
        type="text"
        required={required}
        disabled={disabled}
        inputMode="numeric"
        lang="ko-KR"
        value={formatDisplayDate(value)}
        onChange={(event) => onChange(normalizeDateInput(event.target.value))}
        onBlur={(event) => onChange(normalizeDateInput(event.target.value))}
        placeholder={resolvedPlaceholder}
        className={`${inputClassName} pl-10`}
      />
      <input
        ref={pickerRef}
        type="date"
        lang="ko-KR"
        tabIndex={-1}
        aria-hidden="true"
        value={pickerValue}
        onChange={(event) => onChange(event.target.value)}
        className="absolute bottom-0 left-0 h-px w-px opacity-0"
      />
    </div>
  );
}
