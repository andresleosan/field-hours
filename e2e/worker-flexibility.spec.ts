import { expect, test } from "@playwright/test";
import { expectCsrfOnWrites, expectNoExternalRequests, installWorkerApi } from "./support/mockApi";

test.use({ viewport: { width: 390, height: 844 } });

test("worker creates a project, takes multiple breaks and completes two shifts without a photo", async ({ context, page }) => {
  const api = await installWorkerApi(context);

  await page.goto("/");
  await expect(page.getByText("My shift", { exact: true }).first()).toBeVisible();

  await page.getByRole("button", { name: "Add Project" }).click();
  const dialog = page.getByRole("dialog", { name: "New Project" });
  await dialog.locator("input").fill("Worker Site");
  await dialog.locator("textarea").fill("Project created from the worker mobile flow");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toContainText("Project created and selected");
  const projectCall = api.calls.find((call) => call.path === "/api/worker/projects");
  expect(projectCall?.body).toEqual({
    name: "Worker Site",
    description: "Project created from the worker mobile flow",
  });

  await page.getByRole("button", { name: "Clock in" }).click();
  await expect(page.getByText("Working", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Start break" }).click();
  await expect(page.getByText("On break", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "End break" }).click();
  await expect(page.getByText("Working", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Start break" }).click();
  await page.getByRole("button", { name: "End break" }).click();

  await page.getByRole("button", { name: "Finish shift" }).click();
  await page.getByRole("button", { name: "Confirm finish" }).click();
  await expect(page.getByRole("button", { name: "Clock in" })).toBeVisible();
  await page.getByRole("button", { name: "History & Reports", exact: true }).filter({ visible: true }).click();
  await expect(page.getByText(/Break: 0h 35m/)).toBeVisible();

  await page.getByRole("button", { name: "Live Today", exact: true }).filter({ visible: true }).click();
  await page.getByRole("button", { name: "Clock in" }).click();
  await page.getByRole("button", { name: "Finish shift" }).click();
  await page.getByRole("button", { name: "Confirm finish" }).click();
  await expect(page.getByRole("button", { name: "Clock in" })).toBeVisible();
  await page.getByRole("button", { name: "Hours overview", exact: true }).filter({ visible: true }).click();
  await expect(page.getByText("1h 25m", { exact: true }).first()).toBeVisible();

  const shiftCalls = api.calls.filter((call) => call.path === "/api/shift/action");
  expect(shiftCalls.map((call) => (call.body as { action: string }).action)).toEqual([
    "clock_in",
    "start_break",
    "end_break",
    "start_break",
    "end_break",
    "clock_out",
    "clock_in",
    "clock_out",
  ]);
  expect(shiftCalls.every((call) => !("photo" in (call.body as Record<string, unknown>)))).toBe(true);
  expect(shiftCalls.every((call) => typeof (call.body as { location?: unknown }).location === "object")).toBe(true);
  expect(api.completedShiftCount()).toBe(2);
  expectCsrfOnWrites(api.calls);
  expectNoExternalRequests(api);

  const hasPageOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(hasPageOverflow).toBe(false);
});

test("worked today keeps the finished shifts of the day and adds the open one", async ({ context, page }) => {
  // The mocked shifts run from 09:00 to 09:15 and from 09:25 to 09:40.
  await page.clock.setFixedTime(new Date("2026-08-25T11:30:00.000Z"));
  // Write down every figure that the screen shows, to notice one that only flashes.
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { __workedToday: seen });
    new MutationObserver(() => {
      const label = [...document.querySelectorAll("p")].find((item) => item.textContent === "Worked today");
      const figure = label?.nextElementSibling?.textContent;
      if (figure && figure !== seen.at(-1)) seen.push(figure);
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  const seen = () => page.evaluate(() => (window as typeof window & { __workedToday: string[] }).__workedToday);
  await installWorkerApi(context);
  // The history always answers later than the shift.
  await page.route("**/api/worker/shifts/history", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.fallback();
  });
  const finishShift = async () => {
    await page.getByRole("button", { name: "Finish shift" }).click();
    await page.getByRole("button", { name: "Confirm finish" }).click();
    await expect(page.getByRole("button", { name: "Clock in" })).toBeEnabled();
  };

  await page.goto("/");
  await page.getByRole("button", { name: "Clock in" }).click();
  await expect.poll(seen).toEqual(["0h 00m", "2h 30m"]);
  await finishShift();
  await expect.poll(seen).toEqual(["0h 00m", "2h 30m", "0h 15m"]);

  await page.getByRole("button", { name: "Clock in" }).click();
  await expect.poll(seen).toEqual(["0h 00m", "2h 30m", "0h 15m", "2h 20m"]);
  await page.getByRole("button", { name: "History & Reports", exact: true }).filter({ visible: true }).click();
  await page.getByRole("button", { name: /Working\s*2h 20m/ }).click();
  await finishShift();
  await expect.poll(seen).toEqual(["0h 00m", "2h 30m", "0h 15m", "2h 20m", "0h 30m"]);

  await page.reload();
  await expect.poll(seen).toEqual(["0h 30m"]);
});

test("client fails closed when the CSRF cookie is missing", async ({ context, page }) => {
  const api = await installWorkerApi(context);
  await context.clearCookies();

  await page.goto("/");
  await page.getByRole("button", { name: "Add Project" }).click();
  const dialog = page.getByRole("dialog", { name: "New Project" });
  await dialog.locator("input").fill("Blocked Project");
  await dialog.locator("textarea").fill("This write must never reach the API");
  await dialog.getByRole("button", { name: "Save" }).click();

  await expect(dialog.getByText("Your session security token is missing. Sign in again.")).toBeVisible();
  expect(api.calls.filter((call) => call.method === "POST")).toEqual([]);
  expectNoExternalRequests(api);
});

test("worker can finish an open shift recovered from the previous work date", async ({ context, page }) => {
  const api = await installWorkerApi(context, { overnightOpenShift: true });

  await page.goto("/");
  await expect(page.getByText("Working", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Finish shift" }).click();
  await page.getByRole("button", { name: "Confirm finish" }).click();

  await expect(page.getByRole("button", { name: "Clock in" })).toBeVisible();
  const shiftCalls = api.calls.filter((call) => call.path === "/api/shift/action");
  expect(shiftCalls.map((call) => (call.body as { action: string }).action)).toEqual(["clock_out"]);
  expect(api.completedShiftCount()).toBe(1);
  expectCsrfOnWrites(api.calls);
  expectNoExternalRequests(api);
});

test("lost clock-out response is queued and retried with the same action", async ({ context, page }) => {
  const api = await installWorkerApi(context, { failFirstClockOutNetwork: true });

  await page.goto("/");
  await page.getByRole("button", { name: "Clock in" }).click();
  await expect(page.getByText("Working", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Finish shift" }).click();
  await page.getByRole("button", { name: "Confirm finish" }).click();

  await expect(page.getByText(/1 action\(s\) synced with the server/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Clock in" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("fh_offline_action_queue"))).toBeNull();

  const clockOutCalls = api.calls.filter((call) => (
    call.path === "/api/shift/action"
    && (call.body as { action?: string }).action === "clock_out"
  ));
  expect(clockOutCalls).toHaveLength(2);
  expect((clockOutCalls[0].body as { idempotencyKey: string }).idempotencyKey)
    .toBe((clockOutCalls[1].body as { idempotencyKey: string }).idempotencyKey);
  expect(api.completedShiftCount()).toBe(1);
  expectCsrfOnWrites(api.calls);
  expectNoExternalRequests(api);
});

test("a queued action the server refuses is dropped and reported instead of blocking the queue", async ({ context, page }) => {
  const api = await installWorkerApi(context, { failFirstClockOutNetwork: true, rejectRetriedClockOut: true });

  await page.goto("/");
  await page.getByRole("button", { name: "Clock in" }).click();
  await expect(page.getByText("Working", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Finish shift" }).click();
  await page.getByRole("button", { name: "Confirm finish" }).click();

  await expect(page.getByText(/An offline action was not accepted by the server/)).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("fh_offline_action_queue"))).toBeNull();
  expectNoExternalRequests(api);
});

test("messages, also those of the server, are in the chosen language and leave when it changes", async ({ context, page }) => {
  await installWorkerApi(context, { language: "es", failFirstClockOutNetwork: true, rejectRetriedClockOut: true });

  await page.goto("/");
  await expect(page).toHaveTitle("Field Hours — Control de horas en obra");
  await page.getByRole("button", { name: "Marcar Entrada" }).click();
  await expect(page.getByText("Guardado con una nueva verificación GPS y confirmado por el servidor.")).toBeVisible();
  await page.getByRole("button", { name: "Finalizar Jornada" }).click();
  await page.getByRole("button", { name: "Confirmar Salida" }).click();
  await expect(page.getByRole("status")).toContainText(
    "El servidor no aceptó una acción hecha sin conexión: El estado del turno cambió. Actualiza e inténtalo de nuevo.",
  );

  await page.getByRole("button", { name: /menú de cuenta/ }).click();
  await page.getByRole("button", { name: "PT", exact: true }).filter({ visible: true }).click();
  await expect(page.getByText("Trabalhado hoje", { exact: true })).toBeVisible();
  await expect(page.getByRole("status")).toHaveCount(0);
});

test("worker sees an administrator adjustment notice and the updated payroll labels", async ({ context, page }) => {
  const api = await installWorkerApi(context, { adjustedHistory: true });

  await page.goto("/");
  await page.getByRole("button", { name: "History & Reports", exact: true }).filter({ visible: true }).click();
  await expect(page.getByText("Hours modified by an administrator", { exact: true })).toBeVisible();
  await expect(page.getByText(/Worker forgot to clock out at the end of the shift\./)).toBeVisible();
  await page.getByRole("button", { name: "Hours overview", exact: true }).filter({ visible: true }).click();
  await expect(page.getByLabel(/Tax Reference \(ITIS\)/)).toBeVisible();
  await expect(page.getByLabel(/Social Security Number/)).toHaveCount(1);
  await expect(page.getByLabel("Social Reference", { exact: true })).toHaveCount(0);
  expectNoExternalRequests(api);
});

test("worker sees the mandatory description for an admin-created workday with readable contrast", async ({ context, page }) => {
  const api = await installWorkerApi(context, { adminCreatedHistory: true });

  await page.goto("/");
  await page.getByRole("button", { name: "History & Reports", exact: true }).filter({ visible: true }).click();
  const heading = page.getByText("Workday added by an administrator", { exact: true });
  await expect(heading).toBeVisible();
  await expect(page.getByText(/Approved paper timesheet for site work\./)).toBeVisible();

  const notice = heading.locator("..");
  const contrast = await notice.evaluate((element) => {
    const textStyle = getComputedStyle(element).color;
    const backgroundStyle = getComputedStyle(element).backgroundColor;
    const parse = (value: string) => (value.match(/[\d.]+/g) ?? []).map(Number);
    const text = parse(textStyle);
    const rawBackground = parse(backgroundStyle);
    let ancestor = element.parentElement;
    let parentStyle = "rgb(255, 255, 255)";
    while (ancestor) {
      const candidate = getComputedStyle(ancestor).backgroundColor;
      const parsed = parse(candidate);
      if ((parsed[3] ?? 1) === 1) {
        parentStyle = candidate;
        break;
      }
      ancestor = ancestor.parentElement;
    }
    const parentBackground = parse(parentStyle);
    const alpha = rawBackground[3] ?? 1;
    const background = rawBackground.slice(0, 3).map((channel, index) => (
      channel * alpha + (parentBackground[index] ?? 255) * (1 - alpha)
    ));
    const luminance = (rgb: number[]) => {
      const linear = rgb.slice(0, 3).map((channel) => {
        const value = channel / 255;
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    };
    const lighter = Math.max(luminance(text), luminance(background));
    const darker = Math.min(luminance(text), luminance(background));
    return {
      ratio: (lighter + 0.05) / (darker + 0.05),
      textStyle,
      backgroundStyle,
      parentStyle,
    };
  });
  expect(contrast.ratio, JSON.stringify(contrast)).toBeGreaterThanOrEqual(4.5);
  expectNoExternalRequests(api);
});
