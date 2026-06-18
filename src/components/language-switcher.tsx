import { useTranslation } from "react-i18next";
import { Button } from "./ui/button";

const languages = [
  { code: "en", label: "EN" },
  { code: "zh", label: "中文" },
];

export function LanguageSwitcher() {
  const { i18n } = useTranslation();

  return (
    <div style={{ display: "flex", gap: 2 }}>
      {languages.map((lang) => (
        <Button
          key={lang.code}
          type="button"
          variant={i18n.resolvedLanguage === lang.code ? "primary" : "ghost"}
          size="sm"
          onClick={() => i18n.changeLanguage(lang.code)}
        >
          {lang.label}
        </Button>
      ))}
    </div>
  );
}
