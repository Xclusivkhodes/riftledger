import { useState } from "react";
import { Champion } from "../types/domain";

interface ChampionAvatarProps {
  champion: Champion;
  size?: number;
}

export function ChampionAvatar({ champion, size = 36 }: ChampionAvatarProps) {
  const [failed, setFailed] = useState(false);
  const initials = champion.name
    .split(/[\s']+/)
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className="champ-avatar"
      style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.34)) }}
      title={champion.name + " — " + champion.title}
    >
      {!failed ? (
        <img
          src={champion.iconUrl}
          alt={champion.name}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}
