import { motion, useReducedMotion } from "framer-motion";
import { CaretDown, Eye, EyeSlash } from "@phosphor-icons/react";
import { useState } from "react";

export function StudioField({ label, htmlFor, children, hint }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={htmlFor}
          className="block text-[11px] font-medium text-[#5C5A55] dark:text-[#A6A29A]"
        >
          {label}
        </label>
      )}
      {children}
      {hint && (
        <p className="text-[11px] text-[#6E6B64] dark:text-[#8E8B84]">{hint}</p>
      )}
    </div>
  );
}

export function StudioInput({
  id,
  value,
  onChange,
  placeholder,
  type = "text",
  min,
  max,
  ariaLabel,
  className = "",
}) {
  return (
    <input
      id={id}
      type={type}
      value={value}
      min={min}
      max={max}
      aria-label={ariaLabel}
      onChange={onChange}
      placeholder={placeholder}
      className={`h-11 w-full rounded-[12px] border border-black/[0.08] bg-[#F4F2ED] px-3.5 text-[13px] text-[#141413] placeholder:text-[#6E6B64] transition-colors focus:border-[#D93829] focus:outline-none dark:border-[#363430] dark:bg-[#262522] dark:text-[#F4F2ED] dark:placeholder:text-[#8E8B84] dark:focus:border-[#D93829] ${className}`}
    />
  );
}

export function StudioSelect({
  id,
  value,
  onChange,
  options,
  ariaLabel,
}) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        aria-label={ariaLabel}
        onChange={onChange}
        className="h-11 w-full appearance-none rounded-[12px] border border-black/[0.08] bg-[#F4F2ED] pl-3.5 pr-9 text-[13px] text-[#141413] transition-colors focus:border-[#D93829] focus:outline-none dark:border-[#363430] dark:bg-[#262522] dark:text-[#F4F2ED] dark:focus:border-[#D93829]"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <CaretDown
        size={14}
        weight="bold"
        aria-hidden="true"
        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#5C5A55] dark:text-[#A6A29A]"
      />
    </div>
  );
}

export function SegmentedTabs({
  tabs,
  value,
  onChange,
  layoutId = "studio-segmented-pill",
  ariaLabel,
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="relative grid rounded-[12px] bg-[#F4F2ED] p-1 dark:bg-[#262522]"
      style={{
        gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`,
      }}
    >
      {tabs.map((tab) => {
        const active = value === tab.value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={tab.disabled}
            onClick={() => !tab.disabled && onChange(tab.value)}
            className={`relative min-h-[36px] rounded-[9px] px-2 text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93829] disabled:cursor-not-allowed disabled:opacity-40 ${
              active
                ? "text-[#141413] dark:text-[#F4F2ED]"
                : "text-[#5C5A55] hover:text-[#141413] dark:text-[#A6A29A] dark:hover:text-[#F4F2ED]"
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 450, damping: 34 }
                }
                className="absolute inset-0 rounded-[9px] bg-white shadow-sm dark:bg-[#1C1B19]"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function MetricReadout({ label, value, subtext, tone = "default" }) {
  const valueTone =
    tone === "savings"
      ? "text-[#2E8540] dark:text-[#34C759]"
      : tone === "signal"
      ? "text-[#D93829]"
      : "text-[#141413] dark:text-[#F4F2ED]";

  return (
    <div>
      <div className="text-[11px] text-[#5C5A55] dark:text-[#A6A29A]">
        {label}
      </div>
      <div
        className={`mt-0.5 font-mono text-[20px] font-medium tracking-tight tabular-nums ${valueTone}`}
      >
        {value}
      </div>
      {subtext && (
        <div className="mt-0.5 text-[11px] text-[#6E6B64] dark:text-[#8E8B84]">
          {subtext}
        </div>
      )}
    </div>
  );
}

export function StudioPrimaryButton({
  children,
  onClick,
  disabled = false,
  type = "button",
  variant = "primary", // "primary" | "secondary"
}) {
  if (variant === "secondary") {
    return (
      <button
        type={type}
        onClick={onClick}
        disabled={disabled}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[12px] border border-black/[0.08] bg-[#F4F2ED] px-4 py-2.5 text-[13px] font-medium text-[#141413] transition-colors hover:bg-[#EAE6DF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93829] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#363430] dark:bg-[#262522] dark:text-[#F4F2ED] dark:hover:bg-[#363430]"
      >
        {children}
      </button>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#141413] px-4 py-2.5 text-center text-[13px] font-medium text-white transition-colors hover:bg-[#2A2A28] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93829] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-white dark:text-[#141413] dark:hover:bg-[#EAE6DF]"
    >
      {children}
    </button>
  );
}

export function PasswordInput({ id, value, onChange, placeholder, ariaLabel }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        aria-label={ariaLabel}
        onChange={onChange}
        placeholder={placeholder}
        className="h-11 w-full rounded-[12px] border border-black/[0.08] bg-[#F4F2ED] pl-3.5 pr-14 text-[13px] text-[#141413] placeholder:text-[#6E6B64] transition-colors focus:border-[#D93829] focus:outline-none dark:border-[#363430] dark:bg-[#262522] dark:text-[#F4F2ED] dark:placeholder:text-[#8E8B84] dark:focus:border-[#D93829]"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute right-2 top-1/2 inline-flex h-8 -translate-y-1/2 items-center gap-1 rounded-[8px] px-2 text-[11px] font-medium text-[#5C5A55] hover:text-[#141413] dark:text-[#A6A29A] dark:hover:text-[#F4F2ED]"
      >
        {visible ? <EyeSlash size={13} /> : <Eye size={13} />}
        <span>{visible ? "Hide" : "Show"}</span>
      </button>
    </div>
  );
}
