export function interpret(raw: string) {
  const text = raw.trim();
  let data;
  if (text.startsWith("{")) {
    data = JSON.parse(text);
  } else if (
    /^https?:.*contribute\.html#/.test(text) ||
    text.startsWith("#v=")
  ) {
    if (text.length > 1800) throw Error();
    data = Object.fromEntries(
      new URLSearchParams(text.slice(text.indexOf("#") + 1)),
    );
    if (data.v !== "1") throw Error();
  } else
    return {
      title: text.split("\n")[0].replace(/^#+ /, "").slice(0, 80),
      details: text,
    };
  if (
    typeof data.title !== "string" ||
    !data.title.trim() ||
    data.title.length > 120 ||
    (data.v != null && ![1, "1"].includes(data.v)) ||
    (data.day != null &&
      data.day !== "" &&
      ![1, 2, 3, 4, "1", "2", "3", "4"].includes(data.day)) ||
    [data.details, data.sources].some((x) => x != null && typeof x !== "string")
  )
    throw Error();
  return {
    title: String(data.title),
    details: [data.day ? "Day " + data.day : "", data.details, data.sources]
      .filter(Boolean)
      .join("\n"),
  };
}
