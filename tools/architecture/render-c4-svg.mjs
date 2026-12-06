const COLOR_TOKENS = {
  primary: {
    stroke: '#38bdf8',
    fill: '#0f1d36',
    badge: '#0ea5e9',
    text: '#e0f2fe',
  },
  blue: {
    stroke: '#60a5fa',
    fill: '#0f172a',
    badge: '#3b82f6',
    text: '#eff6ff',
  },
  sky: {
    stroke: '#38bdf8',
    fill: '#0f172a',
    badge: '#0284c7',
    text: '#f0f9ff',
  },
  indigo: {
    stroke: '#818cf8',
    fill: '#131633',
    badge: '#6366f1',
    text: '#eef2ff',
  },
  secondary: {
    stroke: '#a78bfa',
    fill: '#191433',
    badge: '#7c3aed',
    text: '#f5f3ff',
  },
  green: {
    stroke: '#34d399',
    fill: '#0c231c',
    badge: '#10b981',
    text: '#ecfdf5',
  },
  amber: {
    stroke: '#fbbf24',
    fill: '#22190c',
    badge: '#d97706',
    text: '#fffbeb',
  },
  slate: {
    stroke: '#64748b',
    fill: '#111827',
    badge: '#475569',
    text: '#e2e8f0',
  },
  gray: {
    stroke: '#94a3b8',
    fill: '#0f172a',
    badge: '#64748b',
    text: '#e2e8f0',
  },
  muted: {
    stroke: '#64748b',
    fill: '#0f172a',
    badge: '#475569',
    text: '#cbd5e1',
  },
  red: {
    stroke: '#f87171',
    fill: '#261215',
    badge: '#dc2626',
    text: '#fef2f2',
  },
};

function textOf(value) {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    return value.txt ?? value.md ?? '';
  }
  return '';
}

function tokenFor(name) {
  return COLOR_TOKENS[name] ?? COLOR_TOKENS.blue;
}

function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function isWideChar(ch) {
  const code = ch.codePointAt(0) ?? 0;
  return (
    (code >= 0x4e00 && code <= 0x9fff) ||
    (code >= 0x3400 && code <= 0x4dbf) ||
    (code >= 0x3000 && code <= 0x303f) ||
    (code >= 0xff00 && code <= 0xffef)
  );
}

const CLOSING_PUNCT = new Set([
  '、',
  '，',
  '。',
  '；',
  '：',
  '）',
  '》',
  '」',
  ',',
  '.',
  ';',
  ':',
  ')',
]);

/** Estimate visual horizontal width in Latin-character units (CJK counts as ~1.85x). */
export function visualUnits(text) {
  let units = 0;
  for (const ch of String(text ?? '')) {
    if (isWideChar(ch)) units += 1.85;
    else if (ch >= 'A' && ch <= 'Z') units += 1.15;
    else units += 1.0;
  }
  return units;
}

function sliceToUnits(text, maxUnits) {
  let acc = 0;
  let out = '';
  for (const ch of text) {
    const w = visualUnits(ch);
    if (acc + w > maxUnits) break;
    out += ch;
    acc += w;
  }
  return out;
}

/** Wrap mixed Latin/CJK text to fit a target visual width budget. */
export function wrapLines(text, maxUnitsPerLine, maxLines) {
  const normalized = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return [];

  // Tokenize keeping ASCII words intact while allowing CJK characters to break cleanly.
  const tokens = [];
  let asciiBuf = '';
  for (const ch of normalized) {
    if (ch === ' ') {
      if (asciiBuf) {
        tokens.push(asciiBuf);
        asciiBuf = '';
      }
      tokens.push(' ');
    } else if (CLOSING_PUNCT.has(ch)) {
      if (asciiBuf) {
        tokens.push(asciiBuf + ch);
        asciiBuf = '';
      } else if (tokens.length > 0 && tokens[tokens.length - 1] !== ' ') {
        tokens[tokens.length - 1] += ch;
      } else {
        tokens.push(ch);
      }
    } else if (isWideChar(ch)) {
      if (asciiBuf) {
        tokens.push(asciiBuf);
        asciiBuf = '';
      }
      tokens.push(ch);
    } else {
      asciiBuf += ch;
    }
  }
  if (asciiBuf) tokens.push(asciiBuf);

  const lines = [];
  let current = '';
  for (const token of tokens) {
    if (token === ' ' && !current) continue;
    const candidate = current + token;
    if (visualUnits(candidate) <= maxUnitsPerLine) {
      current = candidate;
      continue;
    }

    if (current.trim()) {
      lines.push(current.trimEnd());
    }
    if (lines.length >= maxLines) {
      const last = lines[lines.length - 1];
      lines[lines.length - 1] = last.endsWith('…')
        ? last
        : `${sliceToUnits(last, Math.max(2, maxUnitsPerLine - 2)).trimEnd()}…`;
      return lines;
    }

    const trimmed = token.trim();
    if (!trimmed) {
      current = '';
    } else if (visualUnits(trimmed) > maxUnitsPerLine) {
      current = `${sliceToUnits(trimmed, Math.max(2, maxUnitsPerLine - 2))}…`;
    } else {
      current = trimmed;
    }
  }

  if (current.trim()) {
    if (lines.length >= maxLines) {
      const last = lines[lines.length - 1];
      lines[lines.length - 1] = last.endsWith('…')
        ? last
        : `${sliceToUnits(last, Math.max(2, maxUnitsPerLine - 2)).trimEnd()}…`;
    } else {
      lines.push(current.trimEnd());
    }
  }

  return lines;
}

function edgePathFromPoints(points) {
  if (!Array.isArray(points) || points.length === 0) return '';
  if (points.length >= 4 && (points.length - 1) % 3 === 0) {
    let d = `M ${points[0][0]} ${points[0][1]}`;
    for (let i = 1; i + 2 < points.length; i += 3) {
      d += ` C ${points[i][0]} ${points[i][1]}, ${points[i + 1][0]} ${points[i + 1][1]}, ${points[i + 2][0]} ${points[i + 2][1]}`;
    }
    return d;
  }
  return `M ${points.map(([x, y]) => `${x} ${y}`).join(' L ')}`;
}

function localizeNotation(rawNotation, i18n) {
  if (!rawNotation) return '';
  return i18n?.notations?.[rawNotation] || rawNotation;
}

function localizeElement(node, modelElement, i18n) {
  const id = node.modelRef || node.id;
  const entry = i18n?.elements?.[id];
  const rawNotation = node.notation || node.kind || 'Component';
  return {
    notation: localizeNotation(rawNotation, i18n),
    title:
      entry?.title ||
      textOf(node.title) ||
      textOf(modelElement?.title) ||
      node.id,
    tech:
      entry?.technology ??
      (textOf(node.technology) || textOf(modelElement?.technology)),
    summary:
      entry?.summary ??
      (textOf(modelElement?.summary) || textOf(node.description)),
  };
}

function cleanEdgeLabel(raw) {
  return textOf(raw)
    .replace(/-\r?\n\s*/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function localizeEdgeLabel(raw, i18n) {
  const cleaned = cleanEdgeLabel(raw);
  if (!cleaned) return '';
  return i18n?.edgeLabels?.[cleaned] || cleaned;
}

function buildHeader(title, description, width, padX) {
  const titleText = textOf(title);
  const descText = textOf(description);
  const lines = [
    `<text x="${padX}" y="38" fill="#f8fafc" font-size="24" font-weight="700">${escapeXml(titleText)}</text>`,
  ];
  if (descText) {
    lines.push(
      `<text x="${padX}" y="66" fill="#94a3b8" font-size="15">${escapeXml(descText)}</text>`,
    );
  }
  lines.push(
    `<line x1="${padX}" y1="84" x2="${width - padX}" y2="84" stroke="#1e293b" stroke-width="1.5"/>`,
  );
  return lines.join('\n  ');
}

function renderCompoundNode(node, modelElement, i18n, offsetX, offsetY) {
  const x = node.x + offsetX;
  const y = node.y + offsetY;
  const palette = tokenFor(node.color);
  const loc = localizeElement(node, modelElement, i18n);
  const badgeText = escapeXml(loc.notation.toUpperCase());
  const badgeW = Math.max(92, Math.round(visualUnits(loc.notation) * 7.2 + 24));
  const titleText = escapeXml(loc.title);
  return [
    `<g class="c4-group" data-id="${escapeXml(node.id)}">`,
    `  <rect x="${x}" y="${y}" width="${node.width}" height="${node.height}" rx="14" fill="#0f172a" fill-opacity="0.72" stroke="${palette.stroke}" stroke-opacity="0.55" stroke-width="2" stroke-dasharray="8 5"/>`,
    `  <rect x="${x + 14}" y="${y + 12}" width="${badgeW}" height="22" rx="6" fill="#1e293b" stroke="${palette.stroke}" stroke-opacity="0.45"/>`,
    `  <text x="${x + 14 + badgeW / 2}" y="${y + 27}" text-anchor="middle" fill="${palette.stroke}" font-size="11" font-weight="700" letter-spacing="0.05em">${badgeText}</text>`,
    `  <text x="${x + 26 + badgeW}" y="${y + 28}" fill="#e2e8f0" font-size="16" font-weight="700">${titleText}</text>`,
    `</g>`,
  ].join('\n  ');
}

function renderLeafNode(node, modelElement, i18n, offsetX, offsetY) {
  const x = node.x + offsetX;
  const y = node.y + offsetY;
  const w = node.width;
  const h = node.height;
  const palette = tokenFor(node.color);
  const { notation, title, tech, summary } = localizeElement(
    node,
    modelElement,
    i18n,
  );
  const kindLabel = notation.toUpperCase();
  const isStorage = node.shape === 'storage';
  const isPerson = node.shape === 'person';

  const parts = [`<g class="c4-node" data-id="${escapeXml(node.id)}">`];

  if (isStorage) {
    const ry = 14;
    parts.push(
      `  <path d="M ${x} ${y + ry} A ${w / 2} ${ry} 0 0 1 ${x + w} ${y + ry} L ${x + w} ${y + h - ry} A ${w / 2} ${ry} 0 0 1 ${x} ${y + h - ry} Z" fill="${palette.fill}" stroke="${palette.stroke}" stroke-width="2"/>`,
      `  <ellipse cx="${x + w / 2}" cy="${y + ry}" rx="${w / 2}" ry="${ry}" fill="#172554" fill-opacity="0.55" stroke="${palette.stroke}" stroke-width="1.5"/>`,
    );
  } else {
    parts.push(
      `  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${isPerson ? 20 : 12}" fill="${palette.fill}" stroke="${palette.stroke}" stroke-width="2"/>`,
    );
  }

  const topOffset = isStorage ? 44 : 24;
  const badgeW = Math.min(
    w - 28,
    Math.max(76, Math.round(visualUnits(kindLabel) * 7.2 + 22)),
  );
  parts.push(
    `  <rect x="${x + 14}" y="${y + topOffset - 14}" width="${badgeW}" height="20" rx="6" fill="${palette.badge}" fill-opacity="0.22" stroke="${palette.stroke}" stroke-opacity="0.5"/>`,
    `  <text x="${x + 14 + badgeW / 2}" y="${y + topOffset}" text-anchor="middle" fill="${palette.stroke}" font-size="10.5" font-weight="700" letter-spacing="0.05em">${escapeXml(kindLabel)}</text>`,
  );

  if (isPerson) {
    const cx = x + w - 28;
    const cy = y + topOffset - 4;
    parts.push(
      `  <circle cx="${cx}" cy="${cy - 4}" r="6" fill="none" stroke="${palette.stroke}" stroke-width="1.8"/>`,
      `  <path d="M ${cx - 10} ${cy + 10} C ${cx - 10} ${cy + 3}, ${cx + 10} ${cy + 3}, ${cx + 10} ${cy + 10}" fill="none" stroke="${palette.stroke}" stroke-width="1.8"/>`,
    );
  }

  const compactCard = w < 280;
  const titleFontSize = compactCard
    ? visualUnits(title) > 19
      ? 16
      : 17.5
    : 20.5;
  const titleMaxUnits = Math.max(
    18,
    Math.floor((w - 24) / (titleFontSize * 0.56)),
  );
  const detailMaxUnits = Math.max(24, Math.floor((w - 26) / 6.9));
  const titleLines = wrapLines(title, titleMaxUnits, 2);
  let cursorY = y + topOffset + (compactCard ? 28 : 32);
  for (const line of titleLines) {
    parts.push(
      `  <text x="${x + w / 2}" y="${cursorY}" text-anchor="middle" fill="#f8fafc" font-size="${titleFontSize}" font-weight="700">${escapeXml(line)}</text>`,
    );
    cursorY += compactCard ? 21 : 25;
  }

  if (tech) {
    const techLines = wrapLines(`[${tech}]`, detailMaxUnits, 1);
    parts.push(
      `  <text x="${x + w / 2}" y="${cursorY + 2}" text-anchor="middle" fill="${palette.stroke}" font-size="${compactCard ? 11.5 : 13}" font-weight="600">${escapeXml(techLines[0])}</text>`,
    );
    cursorY += compactCard ? 18 : 21;
  }

  if (summary && !compactCard) {
    const remainingLines =
      cursorY < y + h - 54 ? 3 : cursorY < y + h - 34 ? 2 : 1;
    const sumLines = wrapLines(summary, detailMaxUnits, remainingLines);
    for (const line of sumLines) {
      if (cursorY > y + h - 10) break;
      parts.push(
        `  <text x="${x + w / 2}" y="${cursorY + 4}" text-anchor="middle" fill="#94a3b8" font-size="12.5">${escapeXml(line)}</text>`,
      );
      cursorY += 17;
    }
  }

  parts.push('</g>');
  return parts.join('\n  ');
}

function renderElementEdge(edge, i18n, offsetX, offsetY) {
  const shifted = (edge.points || []).map(([px, py]) => [
    px + offsetX,
    py + offsetY,
  ]);
  const d = edgePathFromPoints(shifted);
  const palette = tokenFor(edge.color || 'gray');
  const isDashed = edge.line === 'dashed' || edge.line === 'dotted';
  const dashAttr =
    edge.line === 'dotted'
      ? ' stroke-dasharray="3 5"'
      : isDashed
        ? ' stroke-dasharray="7 5"'
        : '';
  const markerId =
    edge.color && COLOR_TOKENS[edge.color]
      ? `arrow-${edge.color}`
      : 'arrow-gray';

  const parts = [
    `<g class="c4-edge" data-id="${escapeXml(edge.id)}">`,
    `  <path d="${d}" fill="none" stroke="${palette.stroke}" stroke-opacity="0.82" stroke-width="2.2"${dashAttr} marker-end="url(#${markerId})"/>`,
  ];

  const rawLabel = localizeEdgeLabel(edge.label, i18n);
  const rawTech = textOf(edge.technology).trim();
  const labelText = rawLabel || (rawTech ? `[${rawTech}]` : '');

  if (labelText && edge.labelBBox) {
    const lines = wrapLines(labelText, 32, 2);
    const maxUnits = Math.max(...lines.map((l) => visualUnits(l)));
    const pillW = Math.max(108, Math.min(310, Math.round(maxUnits * 7.4 + 24)));
    const pillH = lines.length * 18 + 12;
    const cx = edge.labelBBox.x + edge.labelBBox.width / 2 + offsetX;
    const cy = edge.labelBBox.y + edge.labelBBox.height / 2 + offsetY;
    const rx = cx - pillW / 2;
    const ry = cy - pillH / 2;

    parts.push(
      `  <rect x="${rx}" y="${ry}" width="${pillW}" height="${pillH}" rx="6" fill="#0b1220" fill-opacity="0.94" stroke="#334155" stroke-width="1"/>`,
    );
    lines.forEach((line, idx) => {
      parts.push(
        `  <text x="${cx}" y="${ry + 18 + idx * 18}" text-anchor="middle" fill="#e2e8f0" font-size="12.5" font-weight="500">${escapeXml(line)}</text>`,
      );
    });
  }

  parts.push('</g>');
  return parts.join('\n  ');
}

function renderSequenceView(view, modelElements, i18n) {
  const seq = view.sequenceLayout;
  const headerH = 96;
  const padX = 36;
  const padBottom = 36;

  const sortedActors = [...seq.actors].sort((a, b) => a.x - b.x);
  const colWidth = 256;
  const colGap = 32;
  const actorHeight = 132;
  const packedActorMap = new Map();
  sortedActors.forEach((actor, idx) => {
    const x = idx * (colWidth + colGap);
    packedActorMap.set(actor.id, {
      ...actor,
      x,
      width: colWidth,
      height: actorHeight,
    });
  });

  const maxStepY = Math.max(
    actorHeight + 120,
    ...seq.actors.flatMap((a) =>
      (a.ports || []).map((p) => p.cy + (p.height || 40) / 2),
    ),
  );
  const footerY = maxStepY + 54;
  const rawW =
    sortedActors.length * colWidth +
    Math.max(0, sortedActors.length - 1) * colGap +
    220;
  const rawH = footerY + 64;
  const width = rawW + padX * 2;
  const height = rawH + headerH + padBottom;
  const offsetX = padX;
  const offsetY = headerH;

  const nodeById = new Map((view.nodes || []).map((n) => [n.id, n]));
  const portById = new Map();
  for (const actor of sortedActors) {
    const packed = packedActorMap.get(actor.id);
    for (const port of actor.ports || []) {
      portById.set(port.id, { actor: packed, port });
    }
  }

  const layers = [];

  for (const actor of sortedActors) {
    const packed = packedActorMap.get(actor.id);
    const centerX = packed.x + packed.width / 2 + offsetX;
    const topY = packed.y + packed.height + offsetY;
    const bottomY = footerY + offsetY;
    layers.push(
      `<line x1="${centerX}" y1="${topY}" x2="${centerX}" y2="${bottomY}" stroke="#334155" stroke-width="2" stroke-dasharray="6 6"/>`,
    );
  }

  for (const actor of sortedActors) {
    const packed = packedActorMap.get(actor.id);
    const node = nodeById.get(actor.id) || {
      id: actor.id,
      title:
        textOf(modelElements[actor.id]?.title) || actor.id.split('.').pop(),
      kind: modelElements[actor.id]?.kind || 'component',
      notation: modelElements[actor.id]?.notation || 'Component',
      color: modelElements[actor.id]?.style?.color || 'blue',
      shape: modelElements[actor.id]?.style?.shape || 'rectangle',
      technology: textOf(modelElements[actor.id]?.technology),
    };
    layers.push(
      renderLeafNode(
        {
          ...node,
          x: packed.x,
          y: packed.y,
          width: packed.width,
          height: packed.height,
        },
        modelElements[actor.id],
        i18n,
        offsetX,
        offsetY,
      ),
    );

    const loc = localizeElement(node, modelElements[actor.id], i18n);
    const palette = tokenFor(node.color);
    const footerFont = visualUnits(loc.title) > 20 ? 14.5 : 16;
    layers.push(
      `<rect x="${packed.x + offsetX}" y="${footerY + offsetY}" width="${packed.width}" height="60" rx="10" fill="${palette.fill}" stroke="${palette.stroke}" stroke-opacity="0.7" stroke-width="1.5"/>`,
      `<text x="${packed.x + packed.width / 2 + offsetX}" y="${footerY + offsetY + 36}" text-anchor="middle" fill="#e2e8f0" font-size="${footerFont}" font-weight="700">${escapeXml(loc.title)}</text>`,
    );
  }

  for (const actor of sortedActors) {
    const packed = packedActorMap.get(actor.id);
    const centerOffset = packed.width / 2;
    for (const port of actor.ports || []) {
      const px = packed.x + centerOffset - 6 + offsetX;
      const py = port.cy - port.height / 2 + offsetY;
      layers.push(
        `<rect x="${px}" y="${py}" width="12" height="${port.height}" rx="4" fill="#1e293b" stroke="#38bdf8" stroke-opacity="0.65" stroke-width="1.5"/>`,
      );
    }
  }

  const edgeById = new Map((view.edges || []).map((e) => [e.id, e]));
  seq.steps.forEach((step, index) => {
    const edge = edgeById.get(step.id);
    const src = portById.get(step.sourceHandle);
    const tgt = portById.get(step.targetHandle);
    if (!edge || !src || !tgt) return;

    const palette = tokenFor(
      edge.color || (edge.dir === 'back' ? 'green' : 'sky'),
    );
    const isReturn = edge.dir === 'back';
    const markerId =
      edge.color && COLOR_TOKENS[edge.color]
        ? `arrow-${edge.color}`
        : isReturn
          ? 'arrow-green'
          : 'arrow-sky';
    const dashAttr = isReturn ? ' stroke-dasharray="7 5"' : '';

    const sx = src.actor.x + src.actor.width / 2 + offsetX;
    const sy = src.port.cy + offsetY;
    const tx = tgt.actor.x + tgt.actor.width / 2 + offsetX;
    const ty = tgt.port.cy + offsetY;
    const stepNum = index + 1;
    const label = `${stepNum}. ${localizeEdgeLabel(edge.label, i18n)}`;

    if (src.actor.id === tgt.actor.id) {
      const loopX = sx + 74;
      const midY = (sy + ty) / 2;
      layers.push(
        `<path d="M ${sx + 6} ${sy} L ${loopX} ${sy} L ${loopX} ${ty} L ${tx + 6} ${ty}" fill="none" stroke="${palette.stroke}" stroke-width="2.5"${dashAttr} marker-end="url(#${markerId})"/>`,
      );
      const lines = wrapLines(label, 34, 2);
      const maxUnits = Math.max(...lines.map((l) => visualUnits(l)));
      const pillW = Math.min(
        340,
        Math.max(160, Math.round(maxUnits * 8.4 + 26)),
      );
      const pillH = lines.length * 19 + 10;
      layers.push(
        `<rect x="${loopX + 10}" y="${midY - pillH / 2}" width="${pillW}" height="${pillH}" rx="7" fill="#0b1220" fill-opacity="0.96" stroke="${palette.stroke}" stroke-opacity="0.55"/>`,
      );
      lines.forEach((line, lIdx) => {
        layers.push(
          `<text x="${loopX + 20}" y="${midY - pillH / 2 + 19 + lIdx * 19}" fill="#f1f5f9" font-size="14" font-weight="600">${escapeXml(line)}</text>`,
        );
      });
    } else {
      const dir = tx >= sx ? 1 : -1;
      const x1 = sx + dir * 7;
      const x2 = tx - dir * 10;
      layers.push(
        `<line x1="${x1}" y1="${sy}" x2="${x2}" y2="${ty}" stroke="${palette.stroke}" stroke-width="2.6"${dashAttr} marker-end="url(#${markerId})"/>`,
      );
      const midX = (x1 + x2) / 2;
      const midY = (sy + ty) / 2;
      const lines = wrapLines(label, 38, 2);
      const maxUnits = Math.max(...lines.map((l) => visualUnits(l)));
      const pillW = Math.max(
        170,
        Math.min(400, Math.round(maxUnits * 8.4 + 28)),
      );
      const pillH = lines.length * 19 + 12;
      layers.push(
        `<rect x="${midX - pillW / 2}" y="${midY - pillH - 6}" width="${pillW}" height="${pillH}" rx="7" fill="#0b1220" fill-opacity="0.96" stroke="#334155" stroke-width="1.2"/>`,
      );
      lines.forEach((line, lIdx) => {
        layers.push(
          `<text x="${midX}" y="${midY - pillH + 14 + lIdx * 19}" text-anchor="middle" fill="#f1f5f9" font-size="14.5" font-weight="600">${escapeXml(line)}</text>`,
        );
      });
    }
  });

  const viewLoc = i18n?.views?.[view.id];
  const viewTitle = viewLoc?.title || textOf(view.title) || view.id;
  const viewDesc = viewLoc?.description ?? textOf(view.description);

  const markers = Object.entries(COLOR_TOKENS)
    .map(
      ([key, val]) =>
        `<marker id="arrow-${key}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="${val.stroke}"/></marker>`,
    )
    .join('\n    ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escapeXml(viewTitle)}">
  <title>${escapeXml(viewTitle)}</title>
  <defs>
    ${markers}
    <style>
      text { font-family: system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif; }
    </style>
  </defs>
  <rect width="${width}" height="${height}" rx="16" fill="#0b1220"/>
  ${buildHeader(viewTitle, viewDesc, width, padX)}
  ${layers.join('\n  ')}
</svg>\n`;
}

/** Render a layouted LikeC4 view JSON object into a deterministic standalone SVG. */
export function renderViewSvg(view, modelElements = {}, i18n = null) {
  if (
    view._type === 'dynamic' &&
    view.variant === 'sequence' &&
    view.sequenceLayout
  ) {
    return renderSequenceView(view, modelElements, i18n);
  }

  const padX = 44;
  const headerH = 104;
  const padBottom = 40;
  const rawW = view.bounds?.width || 1000;
  const rawH = view.bounds?.height || 600;
  const width = rawW + padX * 2;
  const height = rawH + headerH + padBottom;
  const offsetX = padX;
  const offsetY = headerH;

  const nodes = [...(view.nodes || [])].sort(
    (a, b) => (a.level ?? 0) - (b.level ?? 0),
  );
  const compounds = nodes.filter(
    (n) => Array.isArray(n.children) && n.children.length > 0,
  );
  const leaves = nodes.filter(
    (n) => !Array.isArray(n.children) || n.children.length === 0,
  );

  const markers = Object.entries(COLOR_TOKENS)
    .map(
      ([key, val]) =>
        `<marker id="arrow-${key}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="${val.stroke}"/></marker>`,
    )
    .join('\n    ');

  const compoundSvg = compounds
    .map((n) =>
      renderCompoundNode(
        n,
        modelElements[n.modelRef || n.id],
        i18n,
        offsetX,
        offsetY,
      ),
    )
    .join('\n  ');
  const leafSvg = leaves
    .map((n) =>
      renderLeafNode(
        n,
        modelElements[n.modelRef || n.id],
        i18n,
        offsetX,
        offsetY,
      ),
    )
    .join('\n  ');
  const edgeSvg = (view.edges || [])
    .map((e) => renderElementEdge(e, i18n, offsetX, offsetY))
    .join('\n  ');

  const viewLoc = i18n?.views?.[view.id];
  const viewTitle = viewLoc?.title || textOf(view.title) || view.id;
  const viewDesc = viewLoc?.description ?? textOf(view.description);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escapeXml(viewTitle)}">
  <title>${escapeXml(viewTitle)}</title>
  <defs>
    ${markers}
    <style>
      text { font-family: system-ui, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif; }
    </style>
  </defs>
  <rect width="${width}" height="${height}" rx="16" fill="#0b1220"/>
  ${buildHeader(viewTitle, viewDesc, width, padX)}
  ${compoundSvg}
  ${leafSvg}
  ${edgeSvg}
</svg>\n`;
}
