import { readdirSync } from 'node:fs';
import { defineConfig } from 'vitepress';

const repo = 'https://github.com/evidence-modeling/Evidence';
const base = process.env.DOCS_BASE || '/';
// Legacy recordings share three of the new stems. Only offer a player when
// the complete edition, including both tracks, is available in the build.
const media = new Set(
  readdirSync(new URL('../public/media/', import.meta.url)),
);
const films = [...media]
  .filter((file) => file.endsWith('.mp4'))
  .map((file) => file.slice(0, -4))
  .filter((id) =>
    ['.jpg', '.zh-CN.vtt', '.en.vtt'].every((ext) => media.has(id + ext)),
  );

export default defineConfig({
  vite: { define: { __EVIDENCE_FILMS__: JSON.stringify(films) } },
  title: 'Evidence',
  base,
  cleanUrls: true,
  lastUpdated: true,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${base}logo.svg` }],
  ],
  themeConfig: {
    logo: '/logo.svg',
    socialLinks: [{ icon: 'github', link: repo }],
    editLink: {
      pattern: `${repo}/edit/main/apps/docs/:path`,
      text: 'Edit this page on GitHub',
    },
    search: {
      provider: 'local',
      options: {
        locales: {
          root: {
            translations: {
              button: { buttonText: '搜索文档', buttonAriaLabel: '搜索文档' },
              modal: {
                noResultsText: '没有找到匹配内容',
                resetButtonTitle: '清除查询',
                backButtonTitle: '返回',
                displayDetails: '显示详情',
                footer: {
                  selectText: '选择',
                  navigateText: '切换',
                  closeText: '关闭',
                },
              },
            },
          },
          en: {
            translations: {
              button: { buttonText: 'Search', buttonAriaLabel: 'Search docs' },
              modal: {
                noResultsText: 'No matching results found',
                resetButtonTitle: 'Reset query',
                backButtonTitle: 'Back',
                displayDetails: 'Display details',
                footer: {
                  selectText: 'to select',
                  navigateText: 'to navigate',
                  closeText: 'to close',
                },
              },
            },
          },
        },
      },
    },
  },
  locales: {
    root: {
      label: '简体中文',
      lang: 'zh-CN',
      title: 'Evidence',
      description:
        'AI 原生业务建模与黑盒验收工作台：从履约模型到 OpenAPI 3.1 与 HTTP 验收。',
      themeConfig: {
        nav: [
          { text: '快速开始', link: '/guide/quickstart' },
          { text: '核心概念', link: '/concepts/ai-coding-paradigm' },
          { text: '架构原理', link: '/architecture/' },
          { text: '实践指南', link: '/how-to/ai-and-mcp' },
          { text: '并行研发', link: '/concepts/parallel-development' },
          { text: '参考手册', link: '/reference/cli' },
          { text: '案例与工作流', link: '/guide/examples' },
          { text: 'Releases', link: `${repo}/releases` },
        ],
        sidebar: [
          {
            text: '入门教程',
            items: [
              { text: '安装与环境准备', link: '/guide/installation' },
              { text: '五分钟快速体验', link: '/guide/quickstart' },
              { text: '十五分钟建立第一个模型', link: '/guide/first-model' },
              {
                text: '端到端实录：AI Coding 交付后端',
                link: '/guide/ai-coding-walkthrough',
              },
              { text: '案例与工作流', link: '/guide/examples' },
            ],
          },
          {
            text: '核心概念',
            items: [
              {
                text: '宏观确定性，微观灵活性',
                link: '/concepts/ai-coding-paradigm',
              },
              {
                text: '领域故事与履约建模法融合',
                link: '/concepts/domain-storytelling-and-fm',
              },
              {
                text: '履约建模法与 plays_role',
                link: '/concepts/fulfillment-101',
              },
              { text: '业务模式库', link: '/concepts/business-patterns' },
              {
                text: '统一语言、模型到 API 绑定',
                link: '/concepts/model-to-api-binding',
              },
              { text: '设计初衷与画布哲学', link: '/concepts/philosophy' },
              { text: '三道独立关卡', link: '/concepts/three-gates' },
              { text: '与其他方案的对比', link: '/concepts/comparisons' },
            ],
          },
          {
            text: '并行研发',
            items: [
              {
                text: '从同一版发布物到验收',
                link: '/concepts/parallel-development',
              },
              {
                text: '采购协同：并行研发实录',
                link: '/guide/parallel-record',
              },
              { text: '产品：交付读取需求', link: '/how-to/parallel-product' },
              { text: '后端：实现两种签约', link: '/how-to/parallel-backend' },
              { text: '前端：从回放到联调', link: '/how-to/parallel-frontend' },
              {
                text: '验收：核对预期与实测',
                link: '/how-to/parallel-acceptance',
              },
            ],
          },
          {
            text: '任务指南',
            items: [
              { text: '配置 AI 助手与 MCP', link: '/how-to/ai-and-mcp' },
              {
                text: '从原文、蓝图与对话渐进建模',
                link: '/how-to/ingestion-and-progressive-modeling',
              },
              {
                text: '锁定 CEL 派生与能力输出',
                link: '/how-to/cel-derivation',
              },
              {
                text: '播放故事与 What-If 推演',
                link: '/how-to/story-and-whatif',
              },
              {
                text: '用 Evidence 驱动 AI Coding',
                link: '/how-to/ai-coding-workflow',
              },
              { text: '接入 CI 契约与验收门禁', link: '/how-to/ci-gates' },
              {
                text: '采集 OTLP / Langfuse 轨迹',
                link: '/how-to/observability',
              },
              { text: '常见问题与排错', link: '/how-to/troubleshooting' },
              {
                text: '贡献者与扩展开发',
                link: '/how-to/contributing-and-extending',
              },
            ],
          },
          {
            text: '参考手册',
            items: [
              { text: 'CLI 命令与参数', link: '/reference/cli' },
              { text: 'DSL 与 JSON Schema', link: '/reference/dsl-schema' },
              {
                text: '桌面工作台快捷键',
                link: '/reference/desktop-shortcuts',
              },
              {
                text: '工作区目录与 Git 管理',
                link: '/reference/workspace-layout',
              },
              { text: 'MCP 工具清单与边界', link: '/reference/mcp-tools' },
              { text: '校验错误码与阶段门禁', link: '/reference/diagnostics' },
              {
                text: '当前交付协议与破坏性变更',
                link: '/reference/stability-and-versioning',
              },
            ],
          },
          {
            text: '核心库参考（SDK）',
            items: [
              {
                text: 'evidence-schema 契约库',
                link: '/libraries/evidence-schema',
              },
              {
                text: 'evidence-model-io 磁盘适配库',
                link: '/libraries/evidence-model-io',
              },
              {
                text: 'evidence-cel 表达式引擎库',
                link: '/libraries/evidence-cel',
              },
              {
                text: 'evidence-model-core 领域引擎库',
                link: '/libraries/evidence-model-core',
              },
              {
                text: 'evidence-fulfillment 履约推演库',
                link: '/libraries/evidence-fulfillment',
              },
              {
                text: 'evidence-model-session 模型会话库',
                link: '/libraries/evidence-model-session',
              },
              {
                text: 'evidence-api 交付与投影库',
                link: '/libraries/evidence-api',
              },
              {
                text: 'evidence-acceptance-compiler 验收编译器',
                link: '/libraries/evidence-acceptance-compiler',
              },
              {
                text: 'evidence-acceptance 黑盒验收库',
                link: '/libraries/evidence-acceptance',
              },
              {
                text: 'evidence-delivery-pipeline 工作区交付流水线',
                link: '/libraries/evidence-delivery-pipeline',
              },
              {
                text: 'evidence-mcp 桌面桥接库',
                link: '/libraries/evidence-mcp',
              },
            ],
          },
          {
            text: '架构与流水线（C4）',
            items: [
              { text: '系统架构总览（C4 Model）', link: '/architecture/' },
              {
                text: '模块一：Schema 契约与工作区 IO',
                link: '/architecture/schema-and-io',
              },
              {
                text: '模块二：模型构建、CEL 与静态门禁',
                link: '/architecture/model-and-derivation',
              },
              {
                text: '模块三：OpenAPI 3.1 与超媒体投影',
                link: '/architecture/api-projection',
              },
              {
                text: '模块四：用例编译与黑盒验收',
                link: '/architecture/acceptance-and-gates',
              },
              {
                text: 'Living C4：维护架构图',
                link: '/architecture/living-docs',
              },
              {
                text: 'Agent 驾驭架构与自进化闭环',
                link: '/architecture/agent-harness',
              },
            ],
          },
        ],
        editLink: {
          pattern: `${repo}/edit/main/apps/docs/:path`,
          text: '在 GitHub 上编辑此页',
        },
        lastUpdatedText: '最后更新于',
        sidebarMenuLabel: '目录',
        returnToTopLabel: '返回顶部',
        outlineTitle: '本页目录',
        docFooter: { prev: '上一页', next: '下一页' },
        footer: {
          message: '基于 MIT License 开源发布',
          copyright: 'Evidence Contributors',
        },
      },
    },
    en: {
      label: 'English',
      lang: 'en-US',
      link: '/en/',
      title: 'Evidence',
      description:
        'AI-native Fulfillment Modeling workbench from business obligations to OpenAPI 3.1 and HTTP acceptance.',
      themeConfig: {
        nav: [
          { text: 'Quickstart', link: '/en/guide/quickstart' },
          { text: 'Concepts', link: '/en/concepts/ai-coding-paradigm' },
          { text: 'Architecture', link: '/en/architecture/' },
          { text: 'How-To', link: '/en/how-to/ai-and-mcp' },
          {
            text: 'Parallel Development',
            link: '/en/concepts/parallel-development',
          },
          { text: 'Reference', link: '/en/reference/cli' },
          { text: 'Examples & Workflows', link: '/en/guide/examples' },
          { text: 'Releases', link: `${repo}/releases` },
        ],
        sidebar: [
          {
            text: 'Tutorials',
            items: [
              { text: 'Installation & Setup', link: '/en/guide/installation' },
              { text: '5-Minute Quickstart', link: '/en/guide/quickstart' },
              { text: 'Build Your First Model', link: '/en/guide/first-model' },
              {
                text: 'End-to-End AI Coding Walkthrough',
                link: '/en/guide/ai-coding-walkthrough',
              },
              { text: 'Examples & Workflows', link: '/en/guide/examples' },
            ],
          },
          {
            text: 'Core Concepts',
            items: [
              {
                text: 'Macro Determinism & Control Plane',
                link: '/en/concepts/ai-coding-paradigm',
              },
              {
                text: 'Storytelling & FM in Practice',
                link: '/en/concepts/domain-storytelling-and-fm',
              },
              {
                text: 'Fulfillment Modeling & plays_role',
                link: '/en/concepts/fulfillment-101',
              },
              {
                text: 'Business Patterns',
                link: '/en/concepts/business-patterns',
              },
              {
                text: 'Language, Model to RESTful API',
                link: '/en/concepts/model-to-api-binding',
              },
              {
                text: 'Why Evidence & Canvas Philosophy',
                link: '/en/concepts/philosophy',
              },
              {
                text: 'The Three Independent Gates',
                link: '/en/concepts/three-gates',
              },
              {
                text: 'Comparisons with Other Tools',
                link: '/en/concepts/comparisons',
              },
            ],
          },
          {
            text: 'Parallel Development',
            items: [
              {
                text: 'From Release to Acceptance',
                link: '/en/concepts/parallel-development',
              },
              {
                text: 'Procurement: Delivery Timeline',
                link: '/en/guide/parallel-record',
              },
              {
                text: 'Product: Read Requirements',
                link: '/en/how-to/parallel-product',
              },
              {
                text: 'Backend: Two Signing Paths',
                link: '/en/how-to/parallel-backend',
              },
              {
                text: 'Frontend: Replay to Integration',
                link: '/en/how-to/parallel-frontend',
              },
              {
                text: 'Acceptance: Expected vs. Actual',
                link: '/en/how-to/parallel-acceptance',
              },
            ],
          },
          {
            text: 'How-To Guides',
            items: [
              { text: 'Configure AI & MCP', link: '/en/how-to/ai-and-mcp' },
              {
                text: 'Text, Blueprints & Progressive Modeling',
                link: '/en/how-to/ingestion-and-progressive-modeling',
              },
              {
                text: 'Server-Side CEL & Capabilities',
                link: '/en/how-to/cel-derivation',
              },
              {
                text: 'Stories & What-If Simulation',
                link: '/en/how-to/story-and-whatif',
              },
              {
                text: 'Driving AI Coding with Evidence',
                link: '/en/how-to/ai-coding-workflow',
              },
              {
                text: 'CI Contract & Acceptance Gates',
                link: '/en/how-to/ci-gates',
              },
              {
                text: 'OTLP / Langfuse Observability',
                link: '/en/how-to/observability',
              },
              {
                text: 'Troubleshooting & FAQ',
                link: '/en/how-to/troubleshooting',
              },
              {
                text: 'Contributing & Extending',
                link: '/en/how-to/contributing-and-extending',
              },
            ],
          },
          {
            text: 'Reference',
            items: [
              { text: 'CLI Commands & Flags', link: '/en/reference/cli' },
              { text: 'DSL & JSON Schemas', link: '/en/reference/dsl-schema' },
              {
                text: 'Desktop Shortcuts & Controls',
                link: '/en/reference/desktop-shortcuts',
              },
              {
                text: 'Workspace Layout & Git',
                link: '/en/reference/workspace-layout',
              },
              {
                text: 'MCP Tools & Boundaries',
                link: '/en/reference/mcp-tools',
              },
              {
                text: 'Validation Codes & Stage Gates',
                link: '/en/reference/diagnostics',
              },
              {
                text: 'Delivery contracts & breaking changes',
                link: '/en/reference/stability-and-versioning',
              },
            ],
          },
          {
            text: 'Libraries (SDK)',
            items: [
              {
                text: 'evidence-schema',
                link: '/en/libraries/evidence-schema',
              },
              {
                text: 'evidence-model-io',
                link: '/en/libraries/evidence-model-io',
              },
              {
                text: 'evidence-cel',
                link: '/en/libraries/evidence-cel',
              },
              {
                text: 'evidence-model-core',
                link: '/en/libraries/evidence-model-core',
              },
              {
                text: 'evidence-fulfillment',
                link: '/en/libraries/evidence-fulfillment',
              },
              {
                text: 'evidence-model-session',
                link: '/en/libraries/evidence-model-session',
              },
              {
                text: 'evidence-api',
                link: '/en/libraries/evidence-api',
              },
              {
                text: 'evidence-acceptance-compiler',
                link: '/en/libraries/evidence-acceptance-compiler',
              },
              {
                text: 'evidence-acceptance',
                link: '/en/libraries/evidence-acceptance',
              },
              {
                text: 'evidence-delivery-pipeline',
                link: '/en/libraries/evidence-delivery-pipeline',
              },
              {
                text: 'evidence-mcp',
                link: '/en/libraries/evidence-mcp',
              },
            ],
          },
          {
            text: 'Architecture & Pipeline (C4)',
            items: [
              { text: 'System Overview (C4 Model)', link: '/en/architecture/' },
              {
                text: 'Module 1: Schema & Workspace IO',
                link: '/en/architecture/schema-and-io',
              },
              {
                text: 'Module 2: Model, CEL & Static Gates',
                link: '/en/architecture/model-and-derivation',
              },
              {
                text: 'Module 3: OpenAPI 3.1 Projection',
                link: '/en/architecture/api-projection',
              },
              {
                text: 'Module 4: Acceptance & Black-Box Gates',
                link: '/en/architecture/acceptance-and-gates',
              },
              {
                text: 'Living C4: Maintaining Architecture Diagrams',
                link: '/en/architecture/living-docs',
              },
              {
                text: 'Agent Harness & Self-Evolution Loop',
                link: '/en/architecture/agent-harness',
              },
            ],
          },
        ],
        editLink: {
          pattern: `${repo}/edit/main/apps/docs/:path`,
          text: 'Edit this page on GitHub',
        },
        lastUpdatedText: 'Last updated',
        outlineTitle: 'On this page',
        docFooter: { prev: 'Previous', next: 'Next' },
        footer: {
          message: 'Released under the MIT License.',
          copyright: 'Evidence Contributors',
        },
      },
    },
  },
});
