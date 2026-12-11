const RECIPIENT = "psasucatas@gmail.com";
const SENDER = "noreply@home.sucatauniao.com.br";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/confirm") {
      if (request.method !== "POST") {
        return json({ success: false, message: "Método não permitido." }, 405);
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return json({ success: false, message: "Dados inválidos." }, 400);
      }

      // Campo-isca antirobô: bots costumam preenchê-lo; pessoas não o veem.
      if (body?.honey) return json({ success: true });

      const name = typeof body?.name === "string" ? body.name.trim() : "";
      const attendance = body?.attendance;
      const companions = Array.isArray(body?.companions) ? body.companions : [];

      if (!name || name.length > 100 || !["yes", "no"].includes(attendance)) {
        return json({ success: false, message: "Confira os dados da confirmação." }, 400);
      }
      if (companions.length > 6 || companions.some((item) =>
        typeof item !== "string" || !item.trim() || item.trim().length > 100
      )) {
        return json({ success: false, message: "A lista de acompanhantes é inválida." }, 400);
      }
      if (attendance === "no" && companions.length > 0) {
        return json({ success: false, message: "Quem não participará não deve informar acompanhantes." }, 400);
      }

      const cleanCompanions = companions.map((item) => item.trim());
      const date = new Date();
      const dateText = new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short", timeStyle: "medium", timeZone: "America/Sao_Paulo"
      }).format(date);
      const attendanceText = attendance === "yes" ? "Sim, estará presente" : "Não poderá participar";
      const companionsText = cleanCompanions.length
        ? cleanCompanions.map((item, index) => `${index + 1}. ${item}`).join("\n")
        : "Nenhum";

      const html = `
        <div style="font-family:Arial,sans-serif;color:#222;line-height:1.6">
          <h2>Nova confirmação | Confraternização Sucata União</h2>
          <p><strong>Nome:</strong> ${escapeHtml(name)}</p>
          <p><strong>Presença:</strong> ${escapeHtml(attendanceText)}</p>
          <p><strong>Quantidade de acompanhantes:</strong> ${cleanCompanions.length}</p>
          <p><strong>Acompanhantes:</strong><br>${cleanCompanions.length ? cleanCompanions.map(escapeHtml).join("<br>") : "Nenhum"}</p>
          <p><strong>Recebida em:</strong> ${escapeHtml(dateText)}</p>
          <hr><small>Formulário de confirmação da Confraternização Sucata União.</small>
        </div>`;

      const text = [
        "Nova confirmação | Confraternização Sucata União",
        "",
        `Nome: ${name}`,
        `Presença: ${attendanceText}`,
        `Quantidade de acompanhantes: ${cleanCompanions.length}`,
        "Acompanhantes:",
        companionsText,
        `Recebida em: ${dateText}`
      ].join("\n");

      try {
        const result = await env.EMAIL.send({
          to: RECIPIENT,
          from: SENDER,
          subject: `Confirmação de presença | ${name}`,
          text,
          html
        });
        return json({ success: true, messageId: result.messageId });
      } catch (error) {
        console.error("Falha no envio de e-mail:", error?.code || error?.message || error);
        return json({ success: false, message: "Não foi possível encaminhar a confirmação. Tente novamente." }, 502);
      }
    }

    return env.ASSETS.fetch(request);
  }
};
