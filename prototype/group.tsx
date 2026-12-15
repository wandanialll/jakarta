import { Users } from "lucide-react";

export type GroupMember = {
  id: string;
  name: string;
  avatar: string;
  role: "owner" | "editor" | "member";
  me: boolean;
};

/** Shown to guests: the same four names as the sample wallet. */
export const SAMPLE_GROUP: GroupMember[] = [
  { id: "me", name: "You", avatar: "Y", role: "owner", me: true },
  { id: "s-aisyah", name: "Aisyah", avatar: "A", role: "editor", me: false },
  { id: "s-hakim", name: "Hakim", avatar: "H", role: "member", me: false },
  { id: "s-nur", name: "Nur", avatar: "N", role: "member", me: false },
];

const ROLE = { owner: "Trip owner", editor: "Editor", member: "Member" };

/** Who is going: names, initials and role. Nothing private. */
export function Group({
  group,
  manage,
}: {
  group: GroupMember[];
  manage?: () => void;
}) {
  return (
    <article>
      <div className="between section">
        <h2 className="label">Group · {group.length}</h2>
        {manage && (
          <button onClick={manage}>
            <Users size={16} />
            Manage
          </button>
        )}
      </div>
      {group.map((m) => (
        <div className="row person" key={m.id}>
          <span className="avatar lilac" aria-hidden>
            {m.avatar.slice(0, 2)}
          </span>
          <span className="grow">
            <b>
              {m.name}
              {m.me && m.name !== "You" && (
                <small className="you"> · you</small>
              )}
            </b>
            <small>{ROLE[m.role]}</small>
          </span>
        </div>
      ))}
    </article>
  );
}
