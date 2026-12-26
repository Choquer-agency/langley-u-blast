import React, { useState } from "react";
import { avatarIdFor } from "../shared/avatars.mjs";
const files = import.meta.glob("../assets/avatars/avatar-*.jpg", {
  eager: true,
  query: "?url",
  import: "default",
});
const portraits = Object.fromEntries(
  Object.entries(files).map(([file, url]) => [
    Number(file.match(/avatar-(\d+)\.jpg$/)[1]),
    url,
  ]),
);
export function portraitFor(lead) {
  return portraits[avatarIdFor(lead)];
}
export default function LeadAvatar({ lead, large = false }) {
  const [failed, setFailed] = useState(false);
  const fallback = lead.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  return (
    <span
      className={"avatar avatar-character" + (large ? " large" : "")}
      aria-hidden="true"
    >
      {failed ? (
        fallback
      ) : (
        <img
          src={portraitFor(lead)}
          alt=""
          loading={large ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}
