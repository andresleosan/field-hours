import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const esbuild = await import(pathToFileURL(require.resolve("esbuild", { paths: [dirname(require.resolve("lovable-tagger"))] })).href);
const out = await esbuild.build({
  stdin: {
    contents: 'export * from "./serverTexts"; export { ApiClientError } from "./safeClient"; export { LocationError } from "./timeClock"; export { translations } from "./i18n.constants";',
    resolveDir: fileURLToPath(new URL(".", import.meta.url)),
  },
  bundle: true, format: "esm", platform: "neutral", write: false,
});
const { ApiClientError, LocationError, messageFrom, serverText, translations } = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString("base64")}`);

const serverFolder = new URL("../../cloudflare/src/", import.meta.url);
const server = readdirSync(serverFolder)
  .filter((name) => name.endsWith(".ts"))
  .map((name) => readFileSync(new URL(name, serverFolder), "utf8"))
  .join("\n");
const literal = '"(?:[^"\\\\]|\\\\.)*"';
const all = (pattern, source) => [...source.matchAll(new RegExp(pattern, "g"))].map((match) => match[1]);

// new ApiError(status, "CODE", message): the message is a fixed text, a template or a variable.
const messages = all(`new ApiError\\(\\s*\\d+,\\s*"\\w+",\\s*(${literal}|\`[^\`]*\`|[\\w.]+)`, server);
const fixed = [
  ...messages.filter((message) => message.startsWith('"')),
  ...all(`\\bmessage: (${literal})`, server), // The rate limits, thrown as policy.message.
  ...all(`\\berror: (${literal})`, server), // The answer to an unexpected failure.
  ...all(`new ApiClientError\\((${literal})`, readFileSync(new URL("./safeClient.ts", import.meta.url), "utf8")),
].map((message) => JSON.parse(message));

const neverShown = [
  // Returning from Google: the app only gets ?google=error.
  "Google returned an invalid identity response.",
  "Google could not verify the sign-in right now.",
  "Google returned no verification keys.",
  "Google identity could not be verified.",
  "The Google account email must be verified.",
  "Google could not complete the sign-in.",
  "Google returned no identity token.",
  "Sign in again before linking Google.",
  "This Google account is already linked to another user.",
  "This account is not available.",
  "Use the same email as your Field Hours account.",
  "The team is not configured yet.",
  // Leaving for Google: the browser opens that address outside the app.
  "Google sign-in is not configured yet.",
  "The Google sign-in mode is invalid.",
  "Too many Google sign-in attempts. Try again later.",
  // Requests that the app does not make.
  "The request path is invalid.",
  "A JSON body is required.",
  "The request body is not valid JSON.",
  "The JSON body must be an object.",
  "The shift action is invalid.",
  "The idempotency key is invalid.",
  "Action time must be a valid date and time.",
  "A fresh location is required.",
  "Period type must be weekly or monthly.",
  "A weekly period must start on Monday.",
  "A monthly period must start on the first day of the month.",
  "Choose approve or reject.",
  "Only workers can submit payroll details.",
  "Worker Social Security cannot exceed gross pay for this Salary Advice.",
  // The hours summary says that it is not available, without the reason.
  "The organization timezone is invalid.",
];

test("every fixed message of the server that a person can read is in Spanish and Portuguese", () => {
  assert.equal(messages.length, server.split("new ApiError(").length - 1, "a new ApiError( was not understood");
  assert.deepEqual([...new Set(messages.filter((message) => /^\w/.test(message)))], ["policy.message"]);
  assert.deepEqual(neverShown.filter((message) => !fixed.includes(message)), [], "no longer in the server");
  const missing = [...new Set(fixed)]
    .filter((message) => !neverShown.includes(message))
    .flatMap((message) => ["es", "pt"].filter((lang) => serverText(message, lang) === message).map((lang) => `${lang}: ${message}`));
  assert.deepEqual(missing, []);
});

test("messages with a field or with years name them in the chosen language", () => {
  assert.equal(serverText("Legal name has an invalid length.", "es"), "Nombre legal: falta o no tiene el largo permitido.");
  assert.equal(serverText("Project name has an invalid length.", "pt"), "Nome da Obra / Projeto: falta ou não tem o tamanho permitido.");
  assert.equal(serverText("Adjustment reason contains unsupported control characters.", "es"), "Motivo del Ajuste: escríbelo en una sola línea, sin tabulaciones.");
  assert.equal(serverText("Clock-in time must be a valid date and time.", "pt"), "Horário de Entrada: a data ou a hora não é válida.");
  assert.equal(serverText("Jersey payroll rules are configured for 2026 and 2027 only.", "es"), "Las reglas de nómina de Jersey solo están configuradas para 2026 y 2027.");
});

test("English is British", () => {
  const american = /(organi|authori|recogni|synchroni|customi|summari|categori|initiali|finali|minimi|analy)z|\b(labor|color|favorite|center|meters?|canceled|license|job ?site|workday|vacation|zip code)\b/i;
  const read = [...Object.values(translations.en), ...fixed.filter((message) => !neverShown.includes(message)).map((message) => serverText(message, "en"))];
  assert.deepEqual(read.filter((text) => american.test(text)), []);
});

test("English and unknown messages are shown as they come", () => {
  assert.equal(serverText("Sign in to continue.", "en"), "Sign in to continue.");
  assert.equal(serverText("Something new.", "es"), "Something new.");
  assert.equal(serverText("Idempotency key has an invalid length.", "pt"), "Idempotency key has an invalid length.");
});

test("an error is explained in the chosen language, never with the browser's own text", () => {
  assert.equal(messageFrom(new ApiClientError("Sign in to continue.", 401, "AUTH_REQUIRED"), "Falló.", "es"), "Inicia sesión para continuar.");
  assert.equal(messageFrom(new LocationError("locationDenied"), "Falhou.", "pt"), "Para registrar esta ação, permita o acesso à sua localização.");
  assert.equal(messageFrom(new TypeError("Failed to fetch"), "No pudimos cargar tu turno.", "es"), "No pudimos cargar tu turno. Revisa tu conexión e inténtalo de nuevo.");
  assert.equal(messageFrom(new SyntaxError("Unexpected end of JSON input"), "Falhou.", "pt"), "Falhou.");
});
