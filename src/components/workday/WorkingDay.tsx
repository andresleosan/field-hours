import { ArrowDown, Crosshair } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import breakPhone from "@/assets/workday/break-phone.webp";
import breakWide from "@/assets/workday/break.webp";
import dawnPhone from "@/assets/workday/dawn-phone.webp";
import dawnWide from "@/assets/workday/dawn.webp";
import duskPhone from "@/assets/workday/dusk-phone.webp";
import duskWide from "@/assets/workday/dusk.webp";
import noonPhone from "@/assets/workday/noon-phone.webp";
import noonWide from "@/assets/workday/noon.webp";
import { locales, type Language, type Translations } from "@/lib/i18n.constants";
import { useI18n } from "@/lib/useI18n";
import "./workday.css";

// The front page: a day on site, from sunrise to the last light, written down on a time card. The way in is the card itself.

const at = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
const clockText = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(Math.floor(minutes % 60)).padStart(2, "0")}`;
const worked = (minutes: number) => `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;

/** An example week: when they clock in, stop, come back and clock out. */
const WEEK = [["07:30", "13:00", "13:30", "16:30"], ["07:28", "13:02", "13:31", "16:32"], ["07:34", "13:00", "13:30", "16:30"], ["07:31", "13:01", "13:30", "16:33"]];
const TODAY = WEEK.length - 1;
const hoursOf = ([start, stop, back, end]: string[]) => at(stop) - at(start) + at(end) - at(back);

/** What the clock says at each point of the scroll: it runs through the hours of work and slows down where something happens. */
const CLOCK: [number, number][] = [[0, at("07:22")], [0.1, at("07:31")], [0.27, at("09:40")], [0.46, at("12:48")], [0.54, at("13:01")], [0.7, at("13:30")], [0.88, at("16:33")], [1, at("16:41")]];
function clockAt(progress: number) {
  const next = Math.max(1, CLOCK.findIndex(([point]) => point >= progress));
  const [[from, start], [to, end]] = [CLOCK[next - 1], CLOCK[next]];
  return start + (end - start) * Math.min(1, Math.max(0, (progress - from) / (to - from)));
}

const SCENES: { until: number; wide: string; phone: string; title: keyof Translations; text: keyof Translations }[] = [
  { until: 0.26, wide: dawnWide, phone: dawnPhone, title: "dayInTitle", text: "dayInText" },
  { until: 0.49, wide: noonWide, phone: noonPhone, title: "daySiteTitle", text: "daySiteText" },
  { until: 0.71, wide: breakWide, phone: breakPhone, title: "dayBreakTitle", text: "dayBreakText" },
  { until: 1.01, wide: duskWide, phone: duskPhone, title: "dayOutTitle", text: "dayOutText" },
];

const Photo = ({ wide, phone, lazy, className }: { wide: string; phone: string; lazy?: boolean; className?: string }) => (
  <picture><source media="(max-aspect-ratio: 4/5)" srcSet={phone} /><img src={wide} alt="" loading={lazy ? "lazy" : undefined} className={`workday-photo ${className ?? ""}`} /></picture>
);

const Brand = () => {
  const { t } = useI18n();
  return <p className="flex items-center gap-3 text-sm font-semibold uppercase tracking-[0.16em]"><Crosshair className="h-5 w-5 text-brand" /> {t("appTitle")}</p>;
};

/** The Sunday that closes this week, as time cards say it. */
function weekEnding(lang: Language) {
  const sunday = new Date();
  sunday.setDate(sunday.getDate() + ((7 - sunday.getDay()) % 7));
  return sunday.toLocaleDateString(locales[lang], { day: "numeric", month: "short", year: "numeric" });
}

export function WorkingDay({ language, children }: { language: ReactNode; children: ReactNode }) {
  const { lang, t } = useI18n();
  return (
    <main className="workday">
      <section className="workday-hero">
        <Photo wide={dawnWide} phone={dawnPhone} />
        <header className="workday-bar"><Brand />{language}</header>
        <div className="workday-words">
          <p className="workday-headline">{t("loginHeadline")}</p>
          <p className="mt-4 hidden max-w-md text-lg leading-snug sm:block">{t("loginDetail")}</p>
          <a href="#day" className="workday-see">{t("daySee")} <ArrowDown className="h-5 w-5" /></a>
        </div>
        <div className="timecard timecard-in">
          <div className="timecard-head"><span>{t("cardTitle")}</span><span>{t("cardWeek")} <b>{weekEnding(lang)}</b></span></div>
          <div className="p-5 pb-7 sm:px-8">{children}</div>
        </div>
      </section>
      <Day />
      <section className="workday-office">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-[1fr_1.35fr] lg:gap-20 lg:px-10 lg:py-28">
          <h2 className="workday-title">{t("officeTitle")}</h2>
          <ul className="divide-y divide-foreground/20 border-y border-foreground/20 text-xl leading-snug lg:text-2xl">
            {(["officeTeam", "officeFix", "officeExcel", "officePay"] as const).map((line) => <li key={line} className="py-5">{t(line)}</li>)}
          </ul>
        </div>
        <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 pb-10 lg:px-10"><Brand /><p className="max-w-md text-sm text-muted-foreground">{t("locationFooterNotice")}</p></footer>
      </section>
    </main>
  );
}

/** The day passes with the scroll: the clock runs, the light changes and the card gets stamped. */
function Day() {
  const { lang, t } = useI18n();
  const track = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const box = track.current!.getBoundingClientRect();
      setProgress(Math.min(1, Math.max(0, -box.top / (box.height - window.innerHeight))));
    };
    const later = () => { frame ||= requestAnimationFrame(read); };
    read();
    window.addEventListener("scroll", later, { passive: true });
    window.addEventListener("resize", later);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", later); window.removeEventListener("resize", later); };
  }, []);

  const now = clockAt(progress), scene = SCENES.findIndex(({ until }) => progress < until);
  const monday = new Date(2027, 0, 4);
  const dayName = (index: number) => new Date(monday.getTime() + index * 864e5).toLocaleDateString(locales[lang], { weekday: "short" }).replace(".", "");
  const stamped = (row: number, clock: string) => row < TODAY || at(clock) <= now;
  const over = at(WEEK[TODAY][3]) <= now;
  return (
    <section ref={track} id="day" className="workday-track">
      <div className="workday-stage">
        {SCENES.map(({ wide, phone, title }, i) => <Photo key={title} wide={wide} phone={phone} lazy className={i <= scene ? "is-on" : ""} />)}
        <div className="workday-stage-inner">
          <div className="workday-story">
            <p className="workday-clock" aria-hidden="true">{clockText(now)}</p>
            <div className="grid">
              {SCENES.map(({ title, text }, i) => (
                <div key={title} className={`workday-scene ${i === scene ? "is-on" : ""}`}><h2 className="workday-title">{t(title)}</h2><p className="mt-3 max-w-md text-lg leading-snug">{t(text)}</p></div>
              ))}
            </div>
          </div>
          <div className="timecard" aria-hidden="true">
            <div className="timecard-head"><span>{t("cardTitle")}</span><span>{t("cardExample")}</span></div>
            <table>
              <thead><tr>{["", t("cardIn"), t("cardStop"), t("cardBack"), t("cardOut"), t("cardHours")].map((name, i) => <th key={i}>{name}</th>)}</tr></thead>
              <tbody>
                {WEEK.map((row, i) => (
                  <tr key={i} className={i === TODAY ? "today" : ""}>
                    <th>{dayName(i)}</th>
                    {row.map((clock, n) => <td key={n}>{stamped(i, clock) && <span className="stamp" style={{ "--tilt": `${((i * 7 + n * 5) % 5) - 2}deg` } as CSSProperties}>{clock}</span>}</td>)}
                    <td className="sum">{(i < TODAY || over) && worked(hoursOf(row))}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><th colSpan={5}>{t("cardTotal")}</th><td className="sum">{worked(WEEK.reduce((sum, row, i) => sum + (i < TODAY || over ? hoursOf(row) : 0), 0))}</td></tr></tfoot>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
