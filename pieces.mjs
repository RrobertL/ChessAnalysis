import { mkdirSync, writeFileSync } from "node:fs";
const base = "M23 89 Q22 78 29 75 Q50 71 71 75 Q78 78 77 89Z";
const paths = {
  K:
    "M45 34V24H35V15H45V7H55V15H65V24H55V34Z M18 42Q19 32 50 32T82 42Q80 55 68 75H32Q20 55 18 42Z " +
    base,
  B:
    "M33 75 Q18 45 45 21 Q37 13 50 12 Q63 13 55 21 L62 29 L54 44 Q52 51 58 48 L67 36 Q80 53 67 75Z " +
    base,
  Q:
    "M43 17a7 6 0 1 0 14 0a7 6 0 1 0 -14 0 M26 41Q32 30 39 30Q50 16 61 30Q68 30 74 41Z M33 75 Q32 60 17 37L29 42L39 33L50 39L61 33L71 42L83 37Q68 60 67 75Z " +
    base,
  R:
    "M34 38H66L71 76H29Z M28 37Q24 30 24 17H34V23H44V17H56V23H66V17H76Q76 30 72 37Q50 41 28 37Z " +
    base,
  P: "M45 54 C44 74 24 65 24 88H76C76 65 56 74 55 54Z M42 46A12 12 0 1 1 58 46Q66 47 65 55Q50 58 35 55Q34 47 42 46Z",
  N:
    "M25 77 Q26 68 36 61 Q49 54 51 44 L35 50 L25 56 Q18 57 16 47 L31 28 L40 22 L38 12 L52 19 Q78 24 78 46 L75 77Z M35 33l5 -3 M21 46l1 -2 " +
    base,
};
for (let [folder, light, dark] of [
  ["tempo", "#f5f4f1", "#514a46"],
  ["walnut", "#edc79b", "#77432e"],
  ["slate", "#e1ecff", "#2b415b"],
  ["honey", "#ffcc54", "#422914"],
]) {
  mkdirSync("public/" + folder, { recursive: true });
  for (let [p, d] of Object.entries(paths))
    for (let c of ["w", "b"]) {
      const color = c === "w" ? light : dark;
      writeFileSync(
        "public/" + folder + "/" + c + p + ".svg",
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="' +
          color +
          '" stroke="' +
          (c === "w" ? "#393436" : "#221e1d") +
          '" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round"><path d="' +
          d.split(" M").join('" /><path d="M') +
          '" /></g></svg>',
      );
    }
}
