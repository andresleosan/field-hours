import { translations, type Language, type Translations } from "./i18n.constants";
import { ApiClientError } from "./safeClient";
import { LocationError } from "./timeClock";

type ServerText = Record<Exclude<Language, "en">, string>;

/** The server answers in English: its texts, word for word, in the other languages. */
const serverTexts: Record<string, ServerText> = {
  // Session, sign-in and accounts
  "Sign in to continue.": {
    es: "Inicia sesión para continuar.",
    pt: "Entre para continuar.",
  },
  "Too many sign-in attempts. Try again later.": {
    es: "Demasiados intentos de inicio de sesión. Inténtalo más tarde.",
    pt: "Muitas tentativas de acesso. Tente novamente mais tarde.",
  },
  "Email or password is incorrect.": {
    es: "El correo o la contraseña no son correctos.",
    pt: "E-mail ou senha incorretos.",
  },
  "Password sign-in is temporarily unavailable.": {
    es: "El acceso con contraseña no está disponible por ahora.",
    pt: "O acesso com senha está temporariamente indisponível.",
  },
  "Enter a valid email address.": {
    es: "Escribe un correo electrónico válido.",
    pt: "Digite um e-mail válido.",
  },
  "Use a password between 12 and 128 characters.": {
    es: "Usa una contraseña de entre 12 y 128 caracteres.",
    pt: "Use uma senha de 12 a 128 caracteres.",
  },
  "The invitation is invalid or expired.": {
    es: "La invitación no es válida o ya venció.",
    pt: "O convite é inválido ou já expirou.",
  },
  "The invitation has already been used.": {
    es: "La invitación ya fue usada.",
    pt: "O convite já foi usado.",
  },
  "An account already uses this email.": {
    es: "Ya existe una cuenta con este correo.",
    pt: "Já existe uma conta com este e-mail.",
  },
  "The account could not be created.": {
    es: "No se pudo crear la cuenta.",
    pt: "Não foi possível criar a conta.",
  },
  "The team could not be loaded.": {
    es: "No se pudo cargar el equipo.",
    pt: "Não foi possível carregar a equipe.",
  },
  "You do not have access to this action.": {
    es: "No tienes permiso para esta acción.",
    pt: "Você não tem permissão para esta ação.",
  },
  "Discard or use an active invitation before creating another.": {
    es: "Usa una de las invitaciones activas, o espera a que venza, antes de crear otra.",
    pt: "Use um dos convites ativos, ou espere que ele expire, antes de criar outro.",
  },
  "Password reset is not configured yet.": {
    es: "El restablecimiento de contraseña todavía no está configurado.",
    pt: "A redefinição de senha ainda não está configurada.",
  },
  "Too many reset requests. Try again later.": {
    es: "Demasiadas solicitudes de restablecimiento. Inténtalo más tarde.",
    pt: "Muitas solicitações de redefinição. Tente novamente mais tarde.",
  },
  "The password reset link is invalid or expired.": {
    es: "El enlace de restablecimiento no es válido o ya venció.",
    pt: "O link de redefinição é inválido ou já expirou.",
  },
  "Reset token has an invalid length.": {
    es: "El enlace de restablecimiento no es válido o ya venció.",
    pt: "O link de redefinição é inválido ou já expirou.",
  },
  "The password reset request is no longer pending.": {
    es: "La solicitud de restablecimiento ya no está pendiente.",
    pt: "A solicitação de redefinição não está mais pendente.",
  },
  "The password reset request was already reviewed.": {
    es: "La solicitud de restablecimiento ya fue revisada.",
    pt: "A solicitação de redefinição já foi revisada.",
  },
  "This Google request is no longer pending.": {
    es: "Esta solicitud de Google ya no está pendiente.",
    pt: "Esta solicitação do Google não está mais pendente.",
  },
  "This Google account is already linked to a user. Reject this request.": {
    es: "Esta cuenta de Google ya está vinculada a un usuario. Rechaza esta solicitud.",
    pt: "Esta conta do Google já está vinculada a um usuário. Rejeite esta solicitação.",
  },
  "The requested account is not available.": {
    es: "La cuenta solicitada no está disponible.",
    pt: "A conta solicitada não está disponível.",
  },
  "An account with this email already exists. Reject this request and ask the person to sign in with that account.": {
    es: "Ya existe una cuenta con este correo. Rechaza esta solicitud y pide a la persona que entre con esa cuenta.",
    pt: "Já existe uma conta com este e-mail. Rejeite esta solicitação e peça à pessoa que entre com essa conta.",
  },
  // The reason that this app saves with a rejected request
  "Rejected by administrator": {
    es: "Rechazada por un administrador",
    pt: "Rejeitada por um administrador",
  },

  // The service itself
  "The service could not complete this request.": {
    es: "El servicio no pudo completar esta solicitud.",
    pt: "O serviço não conseguiu concluir esta solicitação.",
  },
  "The service returned an invalid response.": {
    es: "El servicio devolvió una respuesta no válida.",
    pt: "O serviço retornou uma resposta inválida.",
  },
  "The requested endpoint does not exist.": {
    es: "El servicio todavía no tiene esta función.",
    pt: "O serviço ainda não tem esta função.",
  },
  "This request origin is not allowed.": {
    es: "Esta dirección web no está autorizada para usar el servicio.",
    pt: "Este endereço web não está autorizado a usar o serviço.",
  },
  "The request body is too large.": {
    es: "El texto enviado es demasiado largo.",
    pt: "O texto enviado é longo demais.",
  },
  "Your session security token is missing. Sign in again.": {
    es: "Falta la clave de seguridad de tu sesión. Vuelve a iniciar sesión.",
    pt: "Falta a chave de segurança da sua sessão. Entre novamente.",
  },
  "The security token is missing or invalid.": {
    es: "La clave de seguridad de tu sesión falta o no es válida. Vuelve a iniciar sesión.",
    pt: "A chave de segurança da sua sessão falta ou não é válida. Entre novamente.",
  },

  // Shifts
  "Finish the current shift before starting another one.": {
    es: "Finaliza el turno actual antes de empezar otro.",
    pt: "Finalize o turno atual antes de começar outro.",
  },
  "Select the project where you will work before clocking in.": {
    es: "Selecciona el proyecto donde vas a trabajar antes de marcar la entrada.",
    pt: "Selecione o projeto onde você vai trabalhar antes de bater a entrada.",
  },
  "The selected project is not available.": {
    es: "El proyecto elegido no está disponible.",
    pt: "O projeto escolhido não está disponível.",
  },
  "The selected worker is not available.": {
    es: "El trabajador elegido no está disponible.",
    pt: "O funcionário escolhido não está disponível.",
  },
  "The location reading is invalid.": {
    es: "La lectura de ubicación no es válida.",
    pt: "A leitura de localização não é válida.",
  },
  "The shift state changed. Refresh and try again.": {
    es: "El estado del turno cambió. Actualiza e inténtalo de nuevo.",
    pt: "O estado do turno mudou. Atualize e tente novamente.",
  },
  "The selected times overlap another shift for this worker.": {
    es: "Las horas elegidas se cruzan con otro turno de este trabajador.",
    pt: "Os horários escolhidos coincidem com outro turno deste funcionário.",
  },
  "Clock-out time must be after clock-in time.": {
    es: "La salida debe ser posterior a la entrada.",
    pt: "A saída deve ser posterior à entrada.",
  },
  "Clock-in time cannot be in the future for a shift in progress.": {
    es: "La entrada de un turno en curso no puede estar en el futuro.",
    pt: "A entrada de um turno em andamento não pode estar no futuro.",
  },
  "Clock-in time must be before the break in progress.": {
    es: "La entrada debe ser anterior a la pausa en curso.",
    pt: "A entrada deve ser anterior à pausa em andamento.",
  },
  "Break must be whole minutes between zero and the shift duration. A clock-out time is required.": {
    es: "El descanso debe ser un número entero de minutos, entre cero y la duración del turno, y hace falta la hora de salida.",
    pt: "A pausa deve ser um número inteiro de minutos, entre zero e a duração do turno, e é preciso informar a hora de saída.",
  },
  "The shift could not be created. Refresh and try again.": {
    es: "No se pudo crear el turno. Actualiza e inténtalo de nuevo.",
    pt: "Não foi possível criar o turno. Atualize e tente novamente.",
  },
  "The specified shift was not found.": {
    es: "No se encontró ese turno.",
    pt: "Esse turno não foi encontrado.",
  },
  "The shift changed before the adjustment was saved.": {
    es: "El turno cambió antes de que se guardara el ajuste.",
    pt: "O turno mudou antes que o ajuste fosse salvo.",
  },

  // Projects
  "Project not found.": {
    es: "No se encontró el proyecto.",
    pt: "O projeto não foi encontrado.",
  },
  "Could not create project.": {
    es: "No se pudo crear el proyecto.",
    pt: "Não foi possível criar o projeto.",
  },
  "Too many projects created recently. Try again later.": {
    es: "Se crearon demasiados proyectos en poco tiempo. Inténtalo más tarde.",
    pt: "Muitos projetos foram criados em pouco tempo. Tente novamente mais tarde.",
  },

  // Employee details and Salary Advice
  "Employee number must start with a letter or digit and use only A-Z, 0-9, dot, underscore, slash or hyphen.": {
    es: "El número de empleado debe empezar con una letra o un número y usar solo A-Z, 0-9, punto, guion bajo, barra o guion.",
    pt: "O número do funcionário deve começar com uma letra ou um número e usar apenas A-Z, 0-9, ponto, sublinhado, barra ou hífen.",
  },
  "Tax Reference (ITIS), ITIS rate and Social Security Number are required.": {
    es: "La referencia fiscal (ITIS), el porcentaje de ITIS y el número de Social Security son obligatorios.",
    pt: "A referência fiscal (ITIS), a percentagem de ITIS e o número de Social Security são obrigatórios.",
  },
  "That employee number is already in use.": {
    es: "Ese número de empleado ya está en uso.",
    pt: "Esse número de funcionário já está em uso.",
  },
  "Employee details could not be saved for this organization.": {
    es: "No se pudieron guardar los datos del empleado en esta organización.",
    pt: "Não foi possível salvar os dados do funcionário nesta organização.",
  },
  "The payroll profile could not be loaded.": {
    es: "No se pudieron cargar los datos salariales.",
    pt: "Não foi possível carregar os dados salariais.",
  },
  "Payroll profile not found.": {
    es: "No se encontraron los datos salariales.",
    pt: "Os dados salariais não foram encontrados.",
  },
  "A complete payroll profile was not found.": {
    es: "Este empleado no tiene completos sus datos salariales.",
    pt: "Este funcionário não tem os dados salariais completos.",
  },
  "This worker has not saved their payroll details yet. Ask them to complete their profile first.": {
    es: "Este trabajador aún no ha guardado sus datos salariales. Pídele que complete su perfil primero.",
    pt: "Este funcionário ainda não salvou seus dados salariais. Peça que ele complete o perfil primeiro.",
  },
  "The worker payroll identity, hourly rate or ITIS is incomplete.": {
    es: "Faltan datos del trabajador: identidad salarial, tarifa por hora o ITIS.",
    pt: "Faltam dados do funcionário: identidade salarial, tarifa por hora ou ITIS.",
  },
  "Hourly rate must be between £0.01 and £10,000.": {
    es: "La tarifa por hora debe estar entre £0,01 y £10.000.",
    pt: "A tarifa por hora deve estar entre £0,01 e £10.000.",
  },
  "Hourly rate can have at most two decimal places.": {
    es: "La tarifa por hora puede tener dos decimales como máximo.",
    pt: "A tarifa por hora pode ter no máximo duas casas decimais.",
  },
  "ITIS rate must be a whole percentage from the employee's current notice.": {
    es: "El ITIS debe ser el porcentaje entero del aviso vigente del empleado.",
    pt: "O ITIS deve ser a percentagem inteira do aviso atual do funcionário.",
  },
  "Employee compensation could not be saved.": {
    es: "No se pudo guardar la tarifa del empleado.",
    pt: "Não foi possível salvar a tarifa do funcionário.",
  },
  "The employee compensation could not be loaded.": {
    es: "No se pudo cargar la tarifa del empleado.",
    pt: "Não foi possível carregar a tarifa do funcionário.",
  },
  "Payroll security is not configured yet.": {
    es: "La seguridad de los datos salariales todavía no está configurada.",
    pt: "A segurança dos dados salariais ainda não está configurada.",
  },
  "A payroll record could not be read.": {
    es: "No se pudo leer un registro salarial.",
    pt: "Não foi possível ler um registro salarial.",
  },
  "Too many payroll profile reveals. Try again later.": {
    es: "Abriste los datos de empleados demasiadas veces. Inténtalo más tarde.",
    pt: "Você abriu os dados de funcionários vezes demais. Tente novamente mais tarde.",
  },
  "The Salary Advice settings could not be loaded.": {
    es: "No se pudo cargar la configuración de Salary Advice.",
    pt: "Não foi possível carregar a configuração do Salary Advice.",
  },
  "Add the business identity before calculating a Salary Advice.": {
    es: "Agrega los datos del negocio antes de calcular un Salary Advice.",
    pt: "Adicione os dados da empresa antes de calcular um Salary Advice.",
  },
  "Assign an hourly rate to this worker before calculating a Salary Advice.": {
    es: "Asigna una tarifa por hora a este trabajador antes de calcular un Salary Advice.",
    pt: "Atribua uma tarifa por hora a este funcionário antes de calcular um Salary Advice.",
  },
  "Assign the employee's ITIS rate from the current notice before calculating a Salary Advice.": {
    es: "Asigna el ITIS del aviso vigente del empleado antes de calcular un Salary Advice.",
    pt: "Atribua o ITIS do aviso atual do funcionário antes de calcular um Salary Advice.",
  },
  "Pay date cannot be before the selected period starts.": {
    es: "La fecha de pago no puede ser anterior al inicio del periodo elegido.",
    pt: "A data de pagamento não pode ser anterior ao início do período escolhido.",
  },
  "Confirmed deductions exceed gross pay for this Salary Advice.": {
    es: "Las deducciones superan el pago bruto de este Salary Advice.",
    pt: "As deduções superam o pagamento bruto deste Salary Advice.",
  },
  "Too many Salary Advice preparations. Try again later.": {
    es: "Se prepararon demasiados Salary Advice seguidos. Inténtalo más tarde.",
    pt: "Muitos Salary Advice foram preparados em sequência. Tente novamente mais tarde.",
  },
};

/** How the messages about one field end; they begin with its name. */
const fieldTexts: Record<string, ServerText> = {
  " has an invalid length.": {
    es: "falta o no tiene el largo permitido.",
    pt: "falta ou não tem o tamanho permitido.",
  },
  " contains unsupported control characters.": {
    es: "escríbelo en una sola línea, sin tabulaciones.",
    pt: "escreva em uma única linha, sem tabulações.",
  },
  " must be a valid date and time.": {
    es: "la fecha o la hora no es válida.",
    pt: "a data ou a hora não é válida.",
  },
};

/** The names that the server gives to the fields that a person fills in, with their labels on screen. */
const fields: Record<string, keyof Translations> = {
  "Name": "fullName",
  "Project name": "projectName",
  "Project description": "projectDescription",
  "Description": "workDescription",
  "Adjustment reason": "adjustReason",
  "Clock-in time": "clockInTime",
  "Clock-out time": "clockOutTime",
  "Legal name": "legalName",
  "Address": "homeAddress",
  "Employee number": "employeeNumber",
  "Tax Reference (ITIS)": "taxReference",
  "Social Security Number": "socialSecurityNumber",
  "Business name": "businessName",
  "Business address": "businessAddress",
  "Pay date": "payDate",
};

/** A text of the server in the chosen language, with British spelling; one that is not known here stays as it comes. */
export function serverText(message: string, lang: Language): string {
  if (lang === "en") return message.replace("organization", "organisation");
  if (message in serverTexts) return serverTexts[message][lang];
  for (const [ending, text] of Object.entries(fieldTexts)) {
    const field = message.endsWith(ending) && fields[message.slice(0, -ending.length)];
    if (field) return `${translations[lang][field].replace(" *", "")}: ${text[lang]}`;
  }
  return message.replace(
    /^Jersey payroll rules are configured for (\d+) and (\d+) only\.$/,
    lang === "es"
      ? "Las reglas de nómina de Jersey solo están configuradas para $1 y $2."
      : "As regras de folha de pagamento de Jersey só estão configuradas para $1 e $2.",
  );
}

/** What went wrong, in the chosen language. */
export function messageFrom(error: unknown, fallback: string, lang: Language): string {
  if (error instanceof ApiClientError) return serverText(error.message, lang);
  if (error instanceof LocationError) return translations[lang][error.key];
  // Without a connection, fetch fails with a TypeError.
  if (error instanceof TypeError) return `${fallback} ${translations[lang].checkConnection}`;
  return fallback;
}
