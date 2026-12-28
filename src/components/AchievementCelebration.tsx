
import { useEffect, useRef } from "react";

import type { CSSProperties } from "react";

import {
  X,
  Flame,
  Zap,
  Trophy,
  CheckCircle2,
} from "lucide-react";

import type {
  CelebrationData,
} from "../types/achievement";

import "../styles/achievements.css";

interface CelebrationProps {
  celebration: CelebrationData;
  onClose: () => void;
}

const colors = [
  "#facc15",
  "#f472b6",
  "#60a5fa",
  "#34d399",
  "#a78bfa",
  "#fb923c",
];

export default function AchievementCelebration({
  celebration,
  onClose,
}: CelebrationProps) {

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const isSmall =
    celebration.effect === "sparkles";

  const isMilestone =
    celebration.achievements.length > 0;

  useEffect(() => {

    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };

  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="aura-celebration-dialog"
      aria-labelledby="celebration-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >

      <div className="aura-celebration-stage">

        {/* CONFETTI PARTICLES */}

        <div
          className="aura-celebration-particles"
          aria-hidden="true"
        >

          {Array.from({
            length: isSmall ? 20 : 100,
          }).map((_, index) => (

            <span
              key={index}
              className="aura-confetti"
              style={{
                "--particle-color":
                  colors[index % colors.length],

                "--particle-x":
                  `${(index * 137 % 700) - 350}px`,

                "--particle-y":
                  `${(index * 83 % 500) - 250}px`,

                "--particle-rotation":
                  `${index * 67}deg`,

                "--particle-delay":
                  `${index % 10 * 0.035}s`,
              } as CSSProperties}
            />

          ))}

        </div>

        {/* FLOATING AND BURSTING BALLOONS */}

        {!isSmall && (

          <div
            className="aura-balloon-container"
            aria-hidden="true"
          >

            {Array.from({
              length: 12,
            }).map((_, index) => (

              <div
                key={index}
                className="aura-balloon-flight"
                style={{
                  "--balloon-color":
                    colors[index % colors.length],

                  "--balloon-left":
                    `${index * 8.4}%`,

                  "--balloon-delay":
                    `${index % 5 * 0.15}s`,
                } as CSSProperties}
              >

                <div className="aura-balloon" />

                <div className="aura-balloon-burst">

                  {Array.from({
                    length: 8,
                  }).map((_, particle) => (

                    <i
                      key={particle}
                      style={{
                        "--burst-angle":
                          `${particle * 45}deg`,
                      } as CSSProperties}
                    />

                  ))}

                </div>

              </div>

            ))}

          </div>

        )}

        <button
          type="button"
          className="aura-celebration-close"
          onClick={onClose}
          aria-label="Close celebration"
        >
          <X size={22} />
        </button>

        {/* ACHIEVEMENT ICON */}

        <div
          className={
            `aura-reward-icon ${
              isMilestone ? "milestone" : ""
            }`
          }
        >
          {celebration.icon}
        </div>

        <span className="aura-reward-eyebrow">

          {isMilestone
            ? "ACHIEVEMENT UNLOCKED"
            : isSmall
              ? "GREAT WORK"
              : "DAILY TARGET COMPLETED"}

        </span>

        <h1 id="celebration-title">
          {celebration.title}
        </h1>

        <p className="aura-reward-message">
          {celebration.message}
        </p>

        {/* XP AND STREAK */}

        <div className="aura-reward-stats">

          <div>

            <Zap
              size={30}
              color="#facc15"
              fill="#facc15"
            />

            <strong>
              +{celebration.xpEarned} XP
            </strong>

            <span>Experience earned</span>

          </div>

          <div>

            <Flame
              size={35}
              color="#fb923c"
              fill="#f97316"
              className="aura-streak-flame"
            />

            <strong>
              {celebration.streak}{" "}
              {celebration.streak === 1
                ? "Day"
                : "Days"}
            </strong>

            <span>Current streak</span>

          </div>

        </div>

        {/* NEWLY UNLOCKED TROPHIES */}

        {celebration.achievements.map(
          (achievement) => (

            <div
              key={achievement.id}
              className="aura-new-achievement"
            >

              <span>
                {achievement.icon}
              </span>

              <div>

                <strong>
                  {achievement.title}
                </strong>

                <p>
                  {achievement.description}
                </p>

              </div>

              <Trophy
                size={22}
                color="#facc15"
              />

            </div>

          )
        )}

        <p className="aura-encouragement">

          {celebration.streak >= 7
            ? "Your consistency is paying off. Keep building your skills!"
            : "Every small achievement is a step towards your goals."}

        </p>

        <button
          type="button"
          className="aura-celebration-continue"
          onClick={onClose}
        >

          <CheckCircle2 size={20} />

          {isSmall
            ? "Continue Practising"
            : "Keep Going!"}

        </button>

      </div>

    </dialog>
  );
}
