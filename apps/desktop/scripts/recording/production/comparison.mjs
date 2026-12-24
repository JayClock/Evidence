import {
  captionInset,
  colors,
  containsChinese,
  drawText,
  height,
  requiredLayout,
  width,
} from './callout.mjs';

const unsafe =
  /(?:-->|[<>\r\0]|\n\n|\b\w+:\/\/|localhost|127\.0\.0\.1|(?:\/|\\)(?:Users|home|private|tmp|var)(?:\/|\\)|[A-Za-z]:[\\/]|Bearer |api[_-]?key)/i;
const decimal = /^[+−-]?\d+(?:\.\d+)?$/u;
const types = new Map([
  ['desktop', ['desktop capture', '桌面实录']],
  ['simulation', ['offline simulation', '离线推演']],
  ['ledger', ['ledger recording', '台账记录']],
  ['http', ['service response capture', '服务实测']],
  ['ai', ['draft recording', '起草实录']],
]);

export function graphicText(value, field) {
  if (typeof value !== 'string' || !value.trim() || unsafe.test(value)) {
    throw new Error(`Unsafe or empty graphic ${field}`);
  }
  return value;
}

export function sourceKind(type, chinese) {
  return types.get(type)?.[chinese ? 1 : 0];
}

export function cardBackground(ctx) {
  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = colors.accent;
  ctx.fillRect(0, 0, width, 6);
}

export function cardLabel(chinese) {
  return chinese
    ? '后期图解 / POST-PRODUCTION GRAPHIC'
    : 'POST-PRODUCTION GRAPHIC';
}

function comparisonColumn(column, basis, side) {
  const { basisIndex, values } = column ?? {};
  if (
    !Number.isSafeInteger(basisIndex) ||
    basisIndex < 0 ||
    basisIndex >= basis.length
  ) {
    throw new Error(
      `${side} comparison column must reference a reviewed basis index`,
    );
  }
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error(`${side} comparison column must contain reviewed values`);
  }
  return {
    origin: basis[basisIndex],
    label: graphicText(column.label, `${side} column label`),
    sourceLabel: graphicText(column.sourceLabel, `${side} source label`),
    baseline: graphicText(column.baseline, `${side} baseline`),
    asOf: graphicText(column.asOf, `${side} cutoff`),
    paymentBasis: graphicText(column.paymentBasis, `${side} payment basis`),
    values: values.map((row) => {
      if (typeof row?.amount !== 'string' || !decimal.test(row.amount)) {
        throw new Error(
          `${side} comparison amount must be reviewed decimal text`,
        );
      }
      return {
        measure: graphicText(row.measure, `${side} measure`),
        unit: graphicText(row.unit, `${side} unit`),
        amount: row.amount.replace(/^-/, '−'),
      };
    }),
  };
}

function matchCase(left, right) {
  if (!left || !right) return left === right;
  return (
    Object.keys(left).length === Object.keys(right).length &&
    Object.entries(left).every(([key, value]) => right[key] === value)
  );
}

const mainX = 112;
const mainWidth = width - mainX * 2;
const measureWidth = 456;
const colWidth = (mainWidth - measureWidth) / 2;
const colInset = 20;
const valueX = [
  mainX + measureWidth + colInset,
  mainX + measureWidth + colWidth + colInset,
];

function comparisonLayout(ctx, { title, subtitle, left, right, chinese }) {
  const text = (value, available, size, field, extra = {}) =>
    requiredLayout(ctx, value, available, { size, ...extra }, field);
  const content = {
    marker: text(cardLabel(chinese), mainWidth, 25, 'Graphic label', {
      weight: 700,
    }),
    title: text(title, mainWidth, 54, 'Comparison title', {
      minSize: 44,
      weight: 700,
      maxLines: 2,
    }),
    subtitle:
      subtitle &&
      text(subtitle, mainWidth, 28, 'Comparison subtitle', { maxLines: 2 }),
    basis: text(
      chinese
        ? `基准版本：${left.baseline}  ·  截止时点：${left.asOf}  ·  支付口径：${left.paymentBasis}`
        : `Baseline: ${left.baseline}  ·  As of: ${left.asOf}  ·  Payment basis: ${left.paymentBasis}`,
      mainWidth,
      25,
      'Comparison basis',
      { maxLines: 2 },
    ),
    heads: [left, right].map(({ label }) =>
      text(label, colWidth - colInset * 2, 34, 'Comparison column label', {
        minSize: 28,
        maxLines: 2,
        weight: 700,
      }),
    ),
    rows: left.values.map((row, i) => {
      const label = text(
        row.measure,
        measureWidth - colInset * 2,
        29,
        'Comparison measure',
        { maxLines: 2 },
      );
      const cells = [row, right.values[i]].map(({ amount, unit }) => ({
        negative: amount.startsWith('−'),
        text: text(
          `${amount} ${unit}`,
          colWidth - colInset * 2,
          34,
          'Comparison amount and unit',
          { minSize: 26, weight: 700 },
        ),
      }));
      return {
        label,
        cells,
        height:
          Math.max(label.height, ...cells.map(({ text }) => text.height)) + 14,
      };
    }),
    sources: [left, right].map(({ origin, sourceLabel }) =>
      text(
        `${sourceKind(origin.type, chinese)} · ${sourceLabel}`,
        colWidth - colInset * 2,
        24,
        'Comparison source label',
        { maxLines: 2 },
      ),
    ),
  };
  content.headHeight =
    Math.max(...content.heads.map(({ height }) => height)) + 18;
  const rowsHeight = content.rows.reduce((sum, row) => sum + row.height, 0);
  const header =
    content.marker.height +
    content.title.height +
    (content.subtitle ? content.subtitle.height + 6 : 0) +
    content.basis.height +
    30;
  const footer = Math.max(...content.sources.map(({ height }) => height)) + 14;
  if (
    header + content.headHeight + rowsHeight + footer + 12 >
    height - captionInset * 2
  ) {
    throw new Error(
      'Comparison contents do not fit between the subtitle bands',
    );
  }
  return content;
}

function drawComparison(ctx, content) {
  cardBackground(ctx);
  let y = captionInset + 12;
  drawText(ctx, content.marker, mainX, y, colors.accent);
  y += content.marker.height + 6;
  drawText(ctx, content.title, mainX, y);
  y += content.title.height + 6;
  if (content.subtitle) {
    drawText(ctx, content.subtitle, mainX, y, colors.secondary);
    y += content.subtitle.height + 6;
  }
  drawText(ctx, content.basis, mainX, y, colors.secondary);
  y += content.basis.height + 18;
  ctx.fillStyle = colors.panel;
  ctx.fillRect(mainX, y, mainWidth, content.headHeight);
  for (let i = 0; i < 2; i++) {
    const head = content.heads[i];
    drawText(ctx, head, valueX[i], y + (content.headHeight - head.height) / 2);
  }
  y += content.headHeight;
  for (const row of content.rows) {
    ctx.fillStyle = colors.rule;
    ctx.fillRect(mainX, y, mainWidth, 1);
    drawText(
      ctx,
      row.label,
      mainX + colInset,
      y + (row.height - row.label.height) / 2,
      colors.secondary,
    );
    for (let i = 0; i < 2; i++) {
      const { text, negative } = row.cells[i];
      drawText(
        ctx,
        text,
        valueX[i],
        y + (row.height - text.height) / 2,
        negative ? colors.accent : colors.text,
      );
    }
    y += row.height;
  }
  ctx.fillStyle = colors.rule;
  ctx.fillRect(mainX, y, mainWidth, 1);
  for (let i = 0; i < 2; i++) {
    drawText(ctx, content.sources[i], valueX[i], y + 14, colors.secondary);
  }
}

export function planComparison({ title, subtitle, columns }, basis) {
  if (!Array.isArray(columns) || columns.length !== 2) {
    throw new Error('Comparison requires exactly two reviewed columns');
  }
  const left = comparisonColumn(columns[0], basis, 'Left');
  const right = comparisonColumn(columns[1], basis, 'Right');
  for (const field of ['baseline', 'asOf', 'paymentBasis']) {
    if (left[field] !== right[field])
      throw new Error(`Comparison columns differ in ${field}`);
  }
  if (!matchCase(left.origin.case, right.origin.case)) {
    throw new Error(
      'Comparison columns have different reviewed case provenance',
    );
  }
  if (left.values.length !== right.values.length) {
    throw new Error('Comparison columns must describe identical measures');
  }
  for (const [i, { measure, unit }] of left.values.entries()) {
    if (measure !== right.values[i].measure || unit !== right.values[i].unit) {
      throw new Error(`Comparison measure or unit differs in row ${i + 1}`);
    }
  }
  const chinese =
    [
      title,
      subtitle ?? '',
      left.label,
      right.label,
      left.sourceLabel,
      right.sourceLabel,
      left.baseline,
      left.asOf,
      left.paymentBasis,
    ].some(containsChinese) ||
    left.values.some(
      ({ measure, unit }) => containsChinese(measure) || containsChinese(unit),
    );
  const checked = { title, subtitle, left, right, chinese };
  const cache = new WeakMap();
  return (ctx) => {
    if (!cache.has(ctx)) cache.set(ctx, comparisonLayout(ctx, checked));
    drawComparison(ctx, cache.get(ctx));
  };
}
