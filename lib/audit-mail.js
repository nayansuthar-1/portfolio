import tls from "node:tls";

function encodeLine(value) {
  return Buffer.from(value, "utf8").toString("base64");
}

export async function sendAuditMail(lead, config) {
  const socket = tls.connect({ host: config.host, port: Number(config.port || 465), servername: config.host });
  socket.setTimeout(15_000, () => socket.destroy(new Error("Mail server timed out")));
  let buffer = "";
  let pending;
  const replies = [];
  let failure;

  socket.on("data", (chunk) => {
    buffer += chunk.toString("utf8");
    while (buffer.includes("\n")) {
      const end = buffer.indexOf("\n");
      const line = buffer.slice(0, end + 1).trim();
      buffer = buffer.slice(end + 1);
      if (/^\d{3} /.test(line)) {
        const code = Number(line.slice(0, 3));
        if (pending) { const resolve = pending.resolve; pending = null; resolve(code); }
        else replies.push(code);
      }
    }
  });
  const fail = (error) => {
    failure = error;
    if (pending) { const reject = pending.reject; pending = null; reject(error); }
  };
  socket.on("error", fail);
  socket.on("close", () => fail(failure || new Error("Mail connection closed")));
  const reply = () => {
    if (replies.length) return Promise.resolve(replies.shift());
    if (failure) return Promise.reject(failure);
    return new Promise((resolve, reject) => { pending = { resolve, reject }; });
  };
  const command = async (line, expected) => {
    await new Promise((resolve, reject) => socket.write(`${line}\r\n`, (error) => error ? reject(error) : resolve()));
    const code = await reply();
    if (code !== expected) throw new Error(`Mail server returned ${code}`);
  };

  try {
    if (await reply() !== 220) throw new Error("Mail server unavailable");
    await command("EHLO portfolio.local", 250);
    await command("AUTH LOGIN", 334);
    await command(encodeLine(config.user), 334);
    await command(encodeLine(config.password), 235);
    await command(`MAIL FROM:<${config.from}>`, 250);
    await command(`RCPT TO:<${config.notify}>`, 250);
    await command("DATA", 354);
    const body = `New free website audit lead\r\n\r\nName: ${lead.name}\r\nEmail: ${lead.email}\r\nCompany: ${lead.company}\r\nWebsite: ${lead.website || "Not provided"}\r\nSubmitted: ${new Date().toISOString()}`;
    await command(`From: ${config.from}\r\nTo: ${config.notify}\r\nSubject: New website audit lead\r\nReply-To: ${lead.email}\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n${body.replace(/\r\n\./g, "\r\n..")}\r\n.`, 250);
    await command("QUIT", 221);
  } finally {
    socket.destroy();
  }
}
