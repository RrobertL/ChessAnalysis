import {
  createHash,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

const hash = (s) => createHash("sha256").update(s).digest("hex");
export const emailOf = (value) => {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 &&
    /^[a-z0-9_%+-]+(?:\.[a-z0-9_%+-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(
      email,
    )
    ? email
    : null;
};
export class AuthError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
const invalid = () =>
  new AuthError(
    "This code is invalid or expired. Check the latest email or request another code.",
  );
const limited = () =>
  new AuthError("Too many requests. Please try again later.", 429);
const offline = () =>
  new AuthError(
    "Email delivery isn’t configured yet. Existing users can still sign in with a password.",
    503,
  );
export function mailReady() {
  return !!(
    process.env.RESEND_API_KEY?.trim() && emailOf(process.env.EMAIL_FROM)
  );
}
async function deliver(email, code, purpose) {
  if (!mailReady()) throw offline();
  const action = {
    signup: "create your account",
    login: "sign in",
    link: "link this email",
  }[purpose];
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.RESEND_API_KEY.trim(),
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(6500),
    body: JSON.stringify({
      from: "Chesstempo <" + emailOf(process.env.EMAIL_FROM) + ">",
      to: [email],
      subject: "Your Chesstempo verification code",
      text:
        "Use " +
        code +
        " to " +
        action +
        " on Chesstempo. This code expires in 10 minutes. Never share it. If you didn’t request it, ignore this message.",
    }),
  });
  if (response.ok) return;
  // Provider error messages can include the account owner's private address.
  const { status } = response;
  const detail = await response.json().catch(() => null);
  const message = typeof detail?.message === "string" ? detail.message : "";
  const reject = (reason, notice) => {
    console.warn("Verification delivery", status, reason);
    throw new AuthError(notice, 503);
  };
  if (
    status === 403 &&
    /only send testing emails|testing emails to your own|only send emails to your own/i.test(
      message,
    )
  )
    reject(
      "test_recipient",
      "This site uses Resend’s test sender. Only the email address registered with Resend can receive codes until the site owner verifies a sending domain.",
    );
  if (status === 401 || /api key|unauthorized/i.test(message))
    reject(
      "credentials",
      "Email delivery is unavailable. The site owner needs to check the Resend API key and its sending permissions.",
    );
  if (/domain|sender|from.*address/i.test(message))
    reject(
      "sender",
      "The site owner needs to check the sender address and verify its domain in Resend.",
    );
  if (status === 429)
    reject(
      "limit",
      "The email service has reached its sending limit. Try again later.",
    );
  reject(
    "provider",
    "The email service declined this request. Please try again later.",
  );
}

// Both stores enforce create-only writes and compare-and-swap on updates.
export function emailAuth({ read, write, send = deliver, now = Date.now }) {
  const same = (s, digest) =>
    typeof s === "string" &&
    digest &&
    timingSafeEqual(Buffer.from(hash(s), "hex"), Buffer.from(digest, "hex"));
  async function throttle(key, max, window) {
    const path = "limits/" + hash(key) + ".json",
      old = await read(path);
    const data =
      old?.data.until > now() ? old.data : { until: now() + window, n: 0 };
    if (data.n >= max) throw limited();
    await write(path, { ...data, n: data.n + 1 }, old?.etag);
  }
  async function run(route, input, ip, user, lookup) {
    const email = emailOf(input.email),
      purpose = route === "register" ? "signup" : input.purpose;
    if (!email || !["signup", "login", "link"].includes(purpose))
      throw new AuthError("Enter a valid email address.");
    if (purpose === "link" && (!user || user.email || user.uid !== input.uid))
      throw new AuthError("Please sign in again.", 401);
    const bind = purpose === "link" ? user.uid : "";
    const path = "codes/" + hash(email + "|" + purpose + "|" + bind) + ".json";
    if (route === "send-code") {
      if (send === deliver && !mailReady()) throw offline();
      await throttle("ip:" + ip, 15, 3600000);
      const old = await read(path);
      if (old?.data.sent > now() - 60000)
        throw new AuthError(
          "Wait a minute before requesting another code.",
          429,
        );
      await throttle("email:" + email, 5, 3600000);
      const account = await lookup(email);
      const allowed = purpose === "login" ? !!account : !account;
      const code = String(randomInt(100000, 1000000));
      const nonce = randomBytes(24).toString("hex");
      await write(
        path,
        {
          nonce,
          sent: now(),
          expires: now() + 600000,
          tries: 5,
          digest: hash(
            nonce + (allowed ? code : randomBytes(32).toString("hex")),
          ),
          uid: account?.uid,
        },
        old?.etag,
      );
      if (allowed)
        try {
          await send(email, code, purpose);
        } catch (e) {
          if (e instanceof AuthError) throw e;
          console.warn(
            "Verification delivery",
            e?.name === "TimeoutError" ? "timeout" : "network",
          );
          throw new AuthError(
            "Email could not be delivered. Please try again later.",
            503,
          );
        }
      return {};
    }
    const old = await read(path),
      data = old?.data;
    if (!data || data.expires <= now()) throw invalid();
    if (route === "register") {
      if (!same(input.ticket, data.ticket))
        throw new AuthError("Verify your email first.", 403);
      await write(path, { sent: data.sent, expires: 0 }, old.etag);
      return { email };
    }
    if (!data.tries || !data.digest || !/^\d{6}$/.test(String(input.code)))
      throw invalid();
    if (!same(data.nonce + input.code, data.digest)) {
      await write(path, { ...data, tries: data.tries - 1 }, old.etag);
      throw invalid();
    }
    const ticket = randomBytes(32).toString("hex");
    await write(
      path,
      purpose === "signup"
        ? { sent: data.sent, expires: now() + 600000, ticket: hash(ticket) }
        : { sent: data.sent, expires: 0 },
      old.etag,
    );
    if (purpose === "signup") return { ticket };
    const account = await lookup(email);
    if (purpose === "login") {
      if (!account || account.uid !== data.uid) throw invalid();
      return { user: account };
    }
    if (account) throw invalid();
    return { link: email };
  }
  return run;
}
