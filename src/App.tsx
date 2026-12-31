import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { I18nProvider } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import ShiftClock from "./pages/ShiftClock";

const NotFound = lazy(() => import("./pages/NotFound"));

const RouteFallback = () => {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-label={t("loading")} />
    </div>
  );
};

// The construction part (BuildTrack) is an application of its own now: public/_worker.js sends its old addresses to Jobsite Jedi.
const App = () => (
  <I18nProvider>
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<ShiftClock />} />
          <Route path="/join" element={<ShiftClock />} />
          <Route path="/clock" element={<ShiftClock />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </I18nProvider>
);

export default App;
