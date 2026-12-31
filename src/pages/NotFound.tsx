import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/useI18n";

const NotFound = () => {
  const { t } = useI18n();
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background p-4">
      <div className="blueprint-grid pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="reveal relative max-w-md text-center">
        <p className="label-eyebrow font-mono">404</p>
        <h1 className="mt-4 text-5xl font-extrabold tracking-tight">{t("pageNotFound")}</h1>
        <p className="mt-4 text-muted-foreground">
          <span className="font-mono text-sm">{location.pathname}</span> {t("pageNotFoundDetail")}
        </p>
        <Button asChild className="mt-8">
          <Link to="/">{t("backToStart")}</Link>
        </Button>
      </div>
    </div>
  );
};

export default NotFound;
