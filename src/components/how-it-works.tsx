import { useState } from "react";
import { useTranslation } from "react-i18next";

const steps = [
  { key: "step1", icon: "01" },
  { key: "step2", icon: "02" },
  { key: "step3", icon: "03" },
  { key: "step4", icon: "04" },
] as const;

export function HowItWorks() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <div
      style={{
        background: "var(--tt-bg-raised)",
        border: "1px solid var(--tt-border)",
        borderRadius: "var(--tt-radius-lg)",
        overflow: "hidden",
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          padding: "14px 20px",
          background: "transparent",
          border: "none",
          cursor: "pointer",
          color: "var(--tt-text-primary)",
          fontFamily: "var(--tt-font-display)",
          fontSize: 14,
          fontWeight: 600,
          gap: 8,
        }}
      >
        <span>{t("how.title")}</span>
        <span
          style={{
            fontFamily: "var(--tt-font-mono)",
            fontSize: 12,
            color: "var(--tt-text-tertiary)",
            transition: "transform 0.2s",
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
          }}
        >
          ▾
        </span>
      </button>

      {open && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            borderTop: "1px solid var(--tt-border)",
          }}
        >
          {steps.map((step, i) => (
            <StepCard key={step.key} step={step} index={i} length={steps.length} />
          ))}
        </div>
      )}
    </div>
  );
}

function StepCard({
  step,
  index,
  length,
}: {
  step: (typeof steps)[number];
  index: number;
  length: number;
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      style={{
        display: "flex",
        gap: 16,
        padding: "18px 20px",
        borderBottom: index < length - 1 ? "1px solid var(--tt-border)" : "none",
      }}
    >
      {/* Step number */}
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: "50%",
          background: "var(--tt-signal-dim)",
          border: "1px solid var(--tt-border-accent)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "var(--tt-font-mono)",
          fontSize: 12,
          fontWeight: 600,
          color: "var(--tt-signal)",
          flexShrink: 0,
          marginTop: 2,
        }}
      >
        {step.icon}
      </div>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <h4
          style={{
            margin: 0,
            fontFamily: "var(--tt-font-sans)",
            fontSize: 14,
            fontWeight: 600,
            color: "var(--tt-text-primary)",
            lineHeight: 1.4,
          }}
        >
          {t(`how.${step.key}.title`)}
        </h4>
        <p
          style={{
            margin: "6px 0 0",
            fontSize: 13,
            color: "var(--tt-text-secondary)",
            lineHeight: 1.6,
          }}
        >
          {t(`how.${step.key}.desc`)}
        </p>

        {expanded && (
          <p
            style={{
              margin: "8px 0 0",
              fontSize: 12,
              color: "var(--tt-text-tertiary)",
              lineHeight: 1.6,
              padding: "10px 12px",
              background: "var(--tt-bg-elevated)",
              borderRadius: "var(--tt-radius)",
              border: "1px solid var(--tt-border)",
            }}
          >
            {t(`how.${step.key}.detail`)}
          </p>
        )}

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          style={{
            marginTop: 8,
            padding: 0,
            background: "none",
            border: "none",
            cursor: "pointer",
            fontFamily: "var(--tt-font-mono)",
            fontSize: 11,
            color: "var(--tt-signal)",
            letterSpacing: "0.03em",
            textTransform: "uppercase",
          }}
        >
          {expanded ? t("how.less") : t("how.more")}
        </button>
      </div>
    </div>
  );
}
