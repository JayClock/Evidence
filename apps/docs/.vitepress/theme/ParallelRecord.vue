<script setup>
import { useData } from 'vitepress';
import { measure } from '../../scripts/parallel-record.mjs';
import record from './order-search.json';

const { lang } = useData();
const t = (zh, en) => (lang.value.startsWith('en') ? en : zh);
const issues = 'https://github.com/evidence-modeling/Evidence/issues/';
const repo = 'https://github.com/evidence-modeling/example-commodity-rfp';
const comment = (issue, event) => `${issues}${issue}#issuecomment-${event.id}`;
const labels = {
  product: t('产品', 'Product'),
  backend: t('后端', 'Backend'),
  frontend: t('前端', 'Frontend'),
  qa: t('验收', 'QA'),
};
const outputs = {
  product: t('双角色评审单', 'Two-role review checklist'),
  backend: t('主体隔离与游标分页', 'Scoped query and cursors'),
  frontend: t('筛选与返回原页', 'Search and return to page'),
  qa: t('独立 API 与页面检查', 'Independent API and UI checks'),
};
const {
  start,
  end,
  first,
  overlap,
  allFour,
  tracks,
  integrationWait,
  results,
} = measure(record);
const clock = (time) => new Date(time * 1000).toISOString().slice(11, 19);
const duration = (value) =>
  `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
const pos = (time) => ((time - start) / (end - start)) * 100 + '%';
const stats = [
  [t('至少两线重叠', 'Two or more active'), overlap],
  [t('四线同时进行', 'All four active'), allFour],
  [t('首次交付用时', 'First handoff'), first - start],
];
</script>

<template>
  <section
    class="record"
    :aria-label="t('O1 真实交付记录', 'O1 delivery evidence')"
  >
    <div class="source">
      <strong>{{ t('共同起点', 'Baseline') }}</strong>
      <a :href="`${repo}/tree/${record.base}`">{{ record.base.slice(0, 7) }}</a>
      <span>CLI {{ record.cli }}</span>
      <a :href="`${repo}/blob/${record.base}/.evidence/INDEX.md`"
        >{{ t('模型', 'Model') }} {{ record.model.slice(7, 15) }}</a
      >
    </div>
    <figure class="plot">
      <figcaption>
        {{ t('从公开领取到交付', 'From public kickoff to handoff') }} ·
        {{ record.lanes[0].events[0].at.slice(0, 10) }} UTC
      </figcaption>
      <div class="stats">
        <div v-for="[label, value] in stats" :key="label">
          <strong>{{ duration(value) }}</strong
          >{{ label }}
        </div>
      </div>
      <div class="axis">
        <span>{{ clock(start) }}</span
        ><span>{{ clock(end) }}</span>
      </div>
      <div v-for="lane in tracks" :key="lane.issue" class="track">
        <a :href="issues + lane.issue">{{ labels[lane.name] }}</a>
        <div class="rail">
          <a
            v-for="span in lane.intervals"
            :key="span.source"
            :class="[lane.name, { paused: span.paused }]"
            :style="{
              left: pos(span.start),
              right: `calc(100% - ${pos(span.end)})`,
            }"
            :href="`${issues}${lane.issue}#issuecomment-${span.source}`"
            :aria-label="`${labels[lane.name]} · ${span.paused ? t('等待', 'Waiting') : t('交付', 'Handoff')} ${clock(span.start)} – ${clock(span.end)}`"
          >
            <span>{{
              span.paused ? t('等待', 'Wait') : duration(span.end - span.start)
            }}</span>
          </a>
        </div>
      </div>
      <p>
        {{
          t(
            '时长为分:秒。点色条查交付，点下方时间查原始事件。只统计公开记录的工作区间，不代表持续操作或节省的工时。',
            'Durations are min:sec. Bars link to handoffs; timestamps link to original events. Recorded intervals are neither continuous labor nor time saved.',
          )
        }}
      </p>
    </figure>
    <ul class="evidence">
      <li v-for="lane in tracks" :key="lane.issue">
        <strong>{{ labels[lane.name] }} · {{ outputs[lane.name] }}</strong>
        <div class="links">
          <a :href="comment(lane.issue, lane.events[0])">{{
            clock(lane.start)
          }}</a>
          →
          <a :href="comment(lane.issue, lane.events.at(-1))">{{
            clock(lane.end)
          }}</a>
          <a :href="`${repo}/pull/${lane.pr}`">PR #{{ lane.pr }}</a>
          <a :href="`${repo}/commit/${lane.commit}`">{{
            lane.commit.slice(0, 7)
          }}</a>
        </div>
      </li>
    </ul>
    <p>
      <strong
        >{{ t('集成等待', 'Integration wait') }} ·
        {{ duration(integrationWait) }}</strong
      ><br />
      <a :href="comment(87, record.gate.blocked)"
        >{{ record.gate.blocked.at.slice(11, 19) }}
        {{ t('等待四份交付', 'Waiting for all four') }}</a
      >
      →
      <a :href="comment(87, record.gate.resumed)"
        >{{ record.gate.resumed.at.slice(11, 19) }}
        {{ t('开始集成验证', 'Ready to verify') }}</a
      >
    </p>
    <div class="runs" v-for="(attempt, index) in results" :key="attempt.run">
      <strong
        >{{
          t('本机第 ' + (index + 1) + ' 次', 'Local attempt ' + (index + 1))
        }}
        · O1 {{ attempt.passed }}/{{ attempt.expected }}</strong
      >
      <span v-if="attempt.missing.length">
        · {{ attempt.missing.length }}
        {{ t('项无执行证据', 'without execution evidence') }}</span
      >
      <div class="links">
        <a :href="`${repo}/commit/${attempt.commit}`">{{
          attempt.commit.slice(0, 7)
        }}</a>
        <a :href="`${repo}/pull/8#issuecomment-${attempt.comment}`"
          >{{ attempt.run }} · {{ t('报告摘录', 'Report excerpt') }}</a
        >
        <a v-if="attempt.ci" :href="`${repo}/actions/runs/${attempt.ci}`">{{
          t('同版 CI 与原始报告', 'Same-revision CI and artifacts')
        }}</a>
      </div>
      <details>
        <summary>{{ t('查看每项结果', 'Individual results') }}</summary>
        <ul>
          <li v-for="id in record.required" :key="id">
            {{ id }} ·
            {{
              attempt.missing.includes(id)
                ? t('无证据', 'No evidence')
                : attempt.checks.find((c) => c.id === id).passed
                  ? t('通过', 'Passed')
                  : t('未通过', 'Not passed')
            }}
          </li>
        </ul>
      </details>
    </div>
  </section>
</template>

<style scoped>
.record {
  font-variant-numeric: tabular-nums;
  --label: 5rem;
}
.source,
.links,
.axis {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.25rem 0.8rem;
  font-size: 0.875rem;
}
.plot {
  margin: 1rem 0;
  padding: 1rem;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
}
figcaption {
  font-size: 0.875rem;
  font-weight: 600;
}
.stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
  margin: 1.25rem 0;
}
.stats div,
.plot p,
.axis {
  font-size: 0.8rem;
  line-height: 1.5;
  color: var(--vp-c-text-2);
}
.stats strong {
  display: block;
  font-size: clamp(1.25rem, 4vw, 1.75rem);
  color: var(--vp-c-text-1);
}
.axis {
  justify-content: space-between;
  margin-left: var(--label);
}
.track {
  display: grid;
  grid-template-columns: var(--label) minmax(0, 1fr);
  align-items: center;
  margin-block: 0.65rem;
  font-size: 0.875rem;
}
.rail {
  position: relative;
  height: 2rem;
  border-radius: 5px;
  background: var(--vp-c-default-soft);
}
.rail a {
  position: absolute;
  inset-block: 0;
  display: grid;
  place-items: center;
  color: white;
  text-decoration: none;
  font-weight: 600;
  border-radius: 5px;
}
.rail a:hover,
.rail a:focus-visible {
  outline: 2px solid var(--vp-c-text-1);
  outline-offset: 2px;
}
.rail span {
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
}
.product {
  background: #6551a6;
}
.backend {
  background: #1064a0;
}
.frontend {
  background: #087464;
}
.qa {
  background: #98521f;
}
.rail .paused {
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  border: 1px dashed currentColor;
}
.plot p {
  margin-bottom: 0;
}
.evidence {
  list-style: none;
  padding: 0;
}
.evidence li,
.runs {
  padding: 0.7rem 0;
  border-bottom: 1px solid var(--vp-c-divider);
}
summary {
  cursor: pointer;
  font-size: 0.875rem;
}
@media (max-width: 480px) {
  .plot {
    padding: 0.75rem;
  }
  .record {
    --label: 4.5rem;
  }
  .links {
    gap: 0.15rem 0.5rem;
  }
}
</style>
