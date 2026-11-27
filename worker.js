import { onRequest as handleContactRequest } from "./functions/api/contact.js";

export default {
  fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/contact" || pathname === "/api/contact/") {
      return handleContactRequest({ request, env });
    }

    return env.ASSETS.fetch(request);
  }
};
