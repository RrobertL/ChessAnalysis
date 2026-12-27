import { schedule } from "../coaching.js";
export default function coach(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST")
    return res.status(405).json({ error: "POST required" });
  if (!req.headers["content-type"]?.startsWith("application/json"))
    return res.status(415).json({ error: "JSON required" });
  try {
    return res.status(200).json(schedule(req.body));
  } catch {
    return res.status(400).json({ error: "Invalid coaching request" });
  }
}
