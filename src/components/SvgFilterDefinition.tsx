import type { GradientStop, ImageAdjustments, PostProcessingEffects } from '../types';
import {
  calculateTableValues,
  calculateLinearAdjustments,
  clampPercent,
  GLOW_BASE_ALPHA,
  GLOW_BRIGHTEN_SLOPE,
  GLOW_BRIGHTEN_INTERCEPT,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_POST_PROCESSING,
} from '../utils/svgEngine';

interface SvgFilterDefinitionProps {
  filterId?: string;
  stops: GradientStop[];
  adjustments?: ImageAdjustments;
  postProcessing?: PostProcessingEffects;
}

export const SvgFilterDefinition = ({
  filterId = 'kq-moemap-filter',
  stops,
  adjustments = DEFAULT_ADJUSTMENTS,
  postProcessing = DEFAULT_POST_PROCESSING,
}: SvgFilterDefinitionProps) => {
  const { rTable, gTable, bTable } = calculateTableValues(stops, 64);
  const { slope, intercept } = calculateLinearAdjustments(adjustments.brightness, adjustments.contrast);
  const gamma = Number(adjustments.gamma.toFixed(4));

  const glowPct = clampPercent(postProcessing.glow);
  const glowOn = glowPct > 0;
  const glowAlpha = Number((GLOW_BASE_ALPHA * (glowPct / 100)).toFixed(4));
  const intensity = clampPercent(adjustments.intensity) / 100;
  const afterGlow = glowOn ? 'glowed' : 'colorMapped';
  const afterGlitch = postProcessing.enableGlitch ? 'glitched' : afterGlow;
  const glowMatrix = `${glowAlpha} 0 0 0 0 0 ${glowAlpha} 0 0 0 0 0 ${glowAlpha} 0 0 0 0 0 ${glowAlpha} 0`;

  return (
    <svg
      aria-hidden="true"
      style={{
        position: 'absolute',
        width: 0,
        height: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      <defs>
        {/* Core SVG Gradient Map Filter with Pre- & Post-Processing */}
        <filter
          id={filterId}
          colorInterpolationFilters="sRGB"
          {...(glowOn ? { x: '-40%', y: '-40%', width: '180%', height: '180%' } : {})}
        >
          {/* Step 0a: Linear adjustments (Brightness & Contrast) */}
          <feComponentTransfer in="SourceGraphic" result="linearAdjusted">
            <feFuncR type="linear" slope={slope} intercept={intercept} />
            <feFuncG type="linear" slope={slope} intercept={intercept} />
            <feFuncB type="linear" slope={slope} intercept={intercept} />
          </feComponentTransfer>

          {/* Step 0b: Gamma adjustment */}
          <feComponentTransfer in="linearAdjusted" result="adjustedImage">
            <feFuncR type="gamma" amplitude={1} exponent={gamma} offset={0} />
            <feFuncG type="gamma" amplitude={1} exponent={gamma} offset={0} />
            <feFuncB type="gamma" amplitude={1} exponent={gamma} offset={0} />
          </feComponentTransfer>

          {/* Step 1: Convert adjusted image luminance to an alpha map */}
          <feColorMatrix in="adjustedImage" type="luminanceToAlpha" result="lumAlpha" />

          {/* Route alpha luminance into RGB channels */}
          <feColorMatrix
            in="lumAlpha"
            type="matrix"
            values="0 0 0 1 0
                    0 0 0 1 0
                    0 0 0 1 0
                    0 0 0 0 1"
            result="lumRGB"
          />

          {/* Step 2: Component transfer mapping through dynamic RGB table values */}
          <feComponentTransfer in="lumRGB" result="colorMapped">
            <feFuncR type="table" tableValues={rTable} />
            <feFuncG type="table" tableValues={gTable} />
            <feFuncB type="table" tableValues={bTable} />
            <feFuncA type="table" tableValues="1 1" />
          </feComponentTransfer>

          {/* Step 3: Glow — brightened blur, screen-blended (Optional, glow > 0%) */}
          {glowOn && (
            <>
              <feComponentTransfer in="colorMapped" result="glowBrightened">
                <feFuncR type="linear" slope={GLOW_BRIGHTEN_SLOPE} intercept={GLOW_BRIGHTEN_INTERCEPT} />
                <feFuncG type="linear" slope={GLOW_BRIGHTEN_SLOPE} intercept={GLOW_BRIGHTEN_INTERCEPT} />
                <feFuncB type="linear" slope={GLOW_BRIGHTEN_SLOPE} intercept={GLOW_BRIGHTEN_INTERCEPT} />
              </feComponentTransfer>
              <feGaussianBlur
                in="glowBrightened"
                stdDeviation={postProcessing.glowRadius}
                result="glowBlurred"
              />
              <feColorMatrix
                in="glowBlurred"
                type="matrix"
                values={glowMatrix}
                result="glowScaled"
              />
              {/* Arithmetic screen-over emulation: feBlend mode="screen" renders
                  as a no-op in Chromium, while this composite matches its math
                  for the opaque colorMapped backdrop. */}
              <feComposite
                in="glowScaled"
                in2="colorMapped"
                operator="arithmetic"
                k1={-1}
                k2={1}
                k3={1}
                k4={0}
                result="glowed"
              />
            </>
          )}

          {/* Step 4: Tactical Glitch Displacement (Optional) */}
          {postProcessing.enableGlitch && (
            <>
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.01 0.05"
                numOctaves={1}
                result="noise"
              />
              <feDisplacementMap
                in={afterGlow}
                in2="noise"
                scale={postProcessing.glitchIntensity * 5}
                xChannelSelector="R"
                yChannelSelector="G"
                result="glitched"
              />
            </>
          )}

          {/* Step 5: Intensity blend over the adjusted original (Optional, < 100%) */}
          {intensity < 1 && (
            <feComposite
              in={afterGlitch}
              in2="adjustedImage"
              operator="arithmetic"
              k1={0}
              k2={Number(intensity.toFixed(4))}
              k3={Number((1 - intensity).toFixed(4))}
              k4={0}
              result="finalOutput"
            />
          )}
        </filter>
      </defs>
    </svg>
  );
};
