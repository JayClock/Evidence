<script>
import { useData, withBase } from 'vitepress';

export default {
  props: {
    scene: { type: String, required: true },
    title: { type: String, required: true },
    selectable: Boolean,
  },
  setup() {
    const { lang } = useData();
    return { lang, withBase, films: __EVIDENCE_FILMS__ };
  },
  data: () => ({ expanded: false }),
  methods: {
    selectDefaultTrack({ currentTarget }) {
      // WebKit can leave both tracks disabled even with the default attribute.
      const tracks = Array.from(currentTarget.textTracks);
      if (tracks.some((track) => track.mode === 'showing')) return;
      const selected = tracks.find(
        (track) => track.language === (this.english ? 'en' : 'zh-CN'),
      );
      if (selected) selected.mode = 'showing';
    },
  },
  computed: {
    english() {
      return this.lang.startsWith('en');
    },
    ready() {
      return this.films.includes(this.scene);
    },
    stem() {
      return this.withBase('/media/' + this.scene);
    },
  },
};
</script>

<template>
  <figure class="film" :id="scene">
    <figcaption>
      <strong :id="scene + '-title'">{{ title }}</strong>
      <div class="outcome"><slot /></div>
    </figcaption>
    <component
      :is="selectable ? 'details' : 'div'"
      v-if="ready"
      @toggle="expanded = $event.target.open"
    >
      <summary
        v-if="selectable"
        :id="scene + '-control'"
        :aria-labelledby="scene + '-control ' + scene + '-title'"
      >
        {{
          expanded
            ? english
              ? 'Close player'
              : '收起播放器'
            : english
              ? 'Watch video'
              : '观看演示'
        }}
        <span>{{
          english ? 'Chinese UI · English subtitles' : '中文界面 · 中英字幕'
        }}</span>
      </summary>
      <video
        v-if="!selectable || expanded"
        controls
        playsinline
        preload="none"
        loading="lazy"
        @loadedmetadata.once="selectDefaultTrack"
        width="1440"
        height="900"
        :aria-labelledby="scene + '-title'"
        :poster="stem + '.jpg'"
        :src="stem + '.mp4'"
      >
        <track
          kind="subtitles"
          srclang="zh-CN"
          label="简体中文"
          :src="stem + '.zh-CN.vtt'"
          :default="!english"
        />
        <track
          kind="subtitles"
          srclang="en"
          label="English"
          :src="stem + '.en.vtt'"
          :default="english"
        />
        <a :href="stem + '.mp4'">{{ title }} (MP4)</a>
      </video>
    </component>
  </figure>
</template>

<style scoped>
.film {
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
  background: var(--vp-c-bg-soft);
  margin: 1.25rem auto;
  max-width: 960px;
  scroll-margin-block-start: 6rem;
}
figcaption {
  padding: 1rem 1.25rem;
  line-height: 1.6;
}
.outcome {
  margin-top: 0.375rem;
  font-size: 0.9375rem;
  color: var(--vp-c-text-2);
}
.outcome :deep(p) {
  margin: 0;
}
.film details {
  margin: 0;
}
video {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 8 / 5;
  background: #0f172a;
  border-radius: 0 0 13px 13px;
}
video:fullscreen {
  height: 100%;
  border-radius: 0;
  object-fit: contain;
}
summary {
  padding: 0.875rem 1.25rem;
  cursor: pointer;
  color: var(--vp-c-brand-2);
  font-size: 0.875rem;
  font-weight: 600;
  border-top: 1px solid var(--vp-c-divider);
}
summary:hover {
  text-decoration: underline;
}
summary span {
  display: inline-block;
  margin-inline-start: 0.5rem;
  color: var(--vp-c-text-2);
  font-size: 0.8125rem;
  font-weight: 400;
}
summary:focus-visible,
video:focus-visible {
  outline: 3px solid var(--vp-c-brand-2);
  outline-offset: 2px;
}
</style>
