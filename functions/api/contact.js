const messages = {
  en: {
    success: "Thanks for getting in touch. Andreas will follow up by email.",
    deliveryError: "Sorry, your message could not be sent. Please try again.",
    callSuccess: "Thanks. Andreas will email you to arrange a time.",
    callError: "Your call request could not be sent. Please try again.",
    invalidForm: "Please submit a valid form.",
    name: "Full name is required.",
    email: "A valid work email is required.",
    organisation: "Organisation is required.",
    message: "Please enter your message."
  },
  sv: {
    success: "Tack för att ni hörde av er. Andreas återkommer via e-post.",
    deliveryError: "Det gick inte att skicka meddelandet. Försök igen.",
    callSuccess: "Tack! Andreas återkommer via e-post för att boka en tid.",
    callError: "Det gick inte att skicka er bokningsförfrågan. Försök igen.",
    invalidForm: "Kontrollera uppgifterna i formuläret och försök igen.",
    name: "Ange fullständigt namn.",
    email: "Ange en giltig e-postadress på jobbet.",
    organisation: "Ange vilken organisation ni tillhör.",
    message: "Skriv ett meddelande."
  }
};

function jsonResponse(body, status, language) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", "Content-Language": language } });
}

function getField(formData, name, maxLength) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[character]));
}

export async function onRequest({ request, env }) {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
  }

  const language = request.headers.get("Accept-Language") === "sv" ? "sv" : "en";
  const copy = messages[language];
  let formData;
  try {
    formData = await request.formData();
  } catch {
    return jsonResponse({ ok: false, message: copy.invalidForm }, 400, language);
  }

  const callRequest = formData.get("intent") === "intro-call";
  const successMessage = callRequest ? copy.callSuccess : copy.success;
  const deliveryError = callRequest ? copy.callError : copy.deliveryError;

  if (getField(formData, "company", 120)) {
    return jsonResponse({ ok: true, message: successMessage }, 200, language);
  }

  const enquiry = {
    name: getField(formData, "name", 120),
    email: getField(formData, "email", 180),
    organisation: getField(formData, "organisation", 180),
    message: getField(formData, "message", 3000)
  };
  const errors = [];
  if (!enquiry.name) errors.push(copy.name);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(enquiry.email)) errors.push(copy.email);
  if (!callRequest) {
    if (!enquiry.organisation) errors.push(copy.organisation);
    if (!enquiry.message) errors.push(copy.message);
  }
  if (errors.length) return jsonResponse({ ok: false, message: errors.join(" ") }, 400, language);

  const recipient = env.CONTACT_TO_EMAIL?.trim() || "";
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL || !/^[^\s@<>,;]+@wardmark\.se$/i.test(recipient)) {
    console.error("Contact email delivery is not configured.");
    return jsonResponse({ ok: false, message: deliveryError }, 500, language);
  }

  const details = [
    ["Full name", enquiry.name],
    ["Work email", enquiry.email]
  ];
  if (!callRequest) {
    details.push(["Organisation", enquiry.organisation], ["Tell us a little about your business", enquiry.message]);
  }
  const subject = callRequest ? "Wardmark intro call request" : "Wardmark website enquiry";
  const heading = `New ${subject}`;
  const email = {
    from: env.RESEND_FROM_EMAIL,
    to: [recipient],
    reply_to: enquiry.email,
    subject,
    text: [heading, ...details.map(([label, value]) => `${label}: ${value}`)].join("\n\n"),
    html: `<h1>${heading}</h1><table cellpadding="8" cellspacing="0" border="0">${details.map(([label, value]) => `<tr><th align="left" valign="top">${label}</th><td>${escapeHtml(value).replace(/\n/g, "<br>")}</td></tr>`).join("")}</table>`
  };

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify(email)
    });
    if (!response.ok) throw new Error(`Email provider returned ${response.status}.`);
    return jsonResponse({ ok: true, message: successMessage }, 200, language);
  } catch {
    console.error("Contact email delivery failed.");
    return jsonResponse({ ok: false, message: deliveryError }, 502, language);
  }
}
