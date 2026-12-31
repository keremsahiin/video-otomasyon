import React from "react";
import { Composition } from "remotion";
import { Short, sceneFrames, type ShortProps } from "./Short";

export const Root: React.FC = () => (
  <Composition
    id="Kisa" component={Short} width={1080} height={1920} fps={30} durationInFrames={300}
    defaultProps={{ scenes: [], hook: "", accent: "#FFD23F", channel: "", music: null, musicVolume: 0.12 } as ShortProps}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.max(30, props.scenes.reduce((n, s) => n + sceneFrames(s), 0)) })}
  />
);
