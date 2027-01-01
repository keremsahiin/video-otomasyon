import React from "react";
import { Composition } from "remotion";
import { Ground, Short, type ShortProps } from "./Short";

export const Root: React.FC = () => (
  <>
    <Composition
      id="Kisa" component={Short} width={1080} height={1920} fps={30} durationInFrames={300}
      defaultProps={{ scenes: [], hook: "", accent: "#FFD23F", theme: "enerjik", seed: 0, channel: "", palette: null, source: "" } as ShortProps}
      calculateMetadata={({ props }) => ({ durationInFrames: Math.max(30, ...props.scenes.map((s) => s.from + s.frames)) })}
    />
    <Composition id="Zemin" component={Ground} width={1080} height={1920} fps={30} durationInFrames={1} defaultProps={{ src: "" }} />
  </>
);
