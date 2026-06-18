import { useTranslation } from "react-i18next";
import { useMemo } from "react";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

export interface RawJsonPanelProps {
  value: unknown;
  title?: string;
  downloadFilename?: string;
  onCopy?: (json: string) => void;
}

export function RawJsonPanel({
  value,
  title,
  downloadFilename = "tradetrace-evidence.json",
  onCopy,
}: RawJsonPanelProps) {
  const { t } = useTranslation();
  const json = useMemo(() => JSON.stringify(value ?? {}, null, 2), [value]);
  const downloadHref = useMemo(
    () => `data:application/json;charset=utf-8,${encodeURIComponent(json)}`,
    [json],
  );

  return (
    <Card className="tt-json-card">
      <CardHeader>
        <CardTitle>{title ?? t("json.title")}</CardTitle>
        <CardDescription>{t("json.desc")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="tt-json-toolbar">
          <Button type="button" size="sm" onClick={() => onCopy?.(json)} disabled={!onCopy}>
            {t("json.copy")}
          </Button>
          <a
            className="tt-button tt-button--ghost tt-button--sm"
            href={downloadHref}
            download={downloadFilename}
          >
            {t("json.download")}
          </a>
        </div>
        <pre className="tt-json-panel" tabIndex={0}>
          <code>{json}</code>
        </pre>
      </CardContent>
    </Card>
  );
}
