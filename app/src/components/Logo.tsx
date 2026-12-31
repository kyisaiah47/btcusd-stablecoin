/**
 * BTCUSD mark: one ribbon that draws a B with an S running through it.
 * The same paths are in assets/logo.svg.
 */

import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { COLORS } from '../constants';

interface Props {
  height?: number;
  color?: string;
}

export function Logo({ height = 32, color = COLORS.ink }: Props) {
  return (
    <Svg height={height} width={(height * 396) / 424} viewBox="188.5 58 396 424">
      <Path
        fill={color}
        d="M226 58 H440 C500 58 544 96 544 148 C544 191 514 219 468 223 L304 236 C272 238 254 248 254 265 C254 281 266 291 287 298 L428 343 C450 350 460 362 460 378 C460 392 454 400 446 406 C441 409 436 408 430 405 L268 349 C222 334 189 306 189 263 C189 219 224 191 276 187 L436 175 C460 173 473 163 473 145 C473 125 458 113 434 113 H295 V170 C269 172 247 177 226 185 Z"
      />
      <Path
        fill={color}
        d="M226 359 C245 361 267 366 295 376 V431 H400 C468 431 513 402 513 355 C513 322 490 301 452 295 C420 290 388 283 356 272 C340 266 338 250 356 248 L440 240 C526 236 584 285 584 358 C584 432 528 482 440 482 H226 Z"
      />
    </Svg>
  );
}
