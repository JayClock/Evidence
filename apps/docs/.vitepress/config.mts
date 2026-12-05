import { defineConfig } from 'vitepress';

const repo = 'https://github.com/JayClock/Evidence';
const base = process.env.DOCS_BASE || '/';

export default defineConfig({
  title: 'Evidence Framework',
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
      title: 'Evidence Framework',
      description:
        'AI 原生业务建模与黑盒验收工作台：从履约模型到 OpenAPI 3.1 与 HTTP 验收。',
      themeConfig: {
        nav: [
          { text: '快速开始', link: '/guide/quickstart' },
          { text: '核心概念', link: '/concepts/fulfillment-101' },
          { text: '实践指南', link: '/how-to/ai-and-mcp' },
          { text: '参考手册', link: '/reference/cli' },
          { text: '分级案例', link: '/guide/examples' },
          { text: 'Releases', link: `${repo}/releases` },
        ],
        sidebar: [
          {
            text: '入门教程',
            items: [
              { text: '安装与环境准备', link: '/guide/installation' },
              { text: '五分钟快速体验', link: '/guide/quickstart' },
              { text: '十五分钟建立第一个模型', link: '/guide/first-model' },
              { text: '七个分级案例导览', link: '/guide/examples' },
            ],
          },
          {
            text: '核心概念',
            items: [
              {
                text: '领域故事与履约建模法融合',
                link: '/concepts/domain-storytelling-and-fm',
              },
              {
                text: '履约建模法与 plays_role',
                link: '/concepts/fulfillment-101',
              },
              { text: '设计初衷与画布哲学', link: '/concepts/philosophy' },
              { text: '三道独立关卡', link: '/concepts/three-gates' },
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
              { text: '接入 CI 契约与验收门禁', link: '/how-to/ci-gates' },
              {
                text: '采集 OTLP / Langfuse 轨迹',
                link: '/how-to/observability',
              },
              { text: '常见问题与排错', link: '/how-to/troubleshooting' },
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
          copyright: 'Evidence Framework Contributors',
        },
      },
    },
    en: {
      label: 'English',
      lang: 'en-US',
      link: '/en/',
      title: 'Evidence Framework',
      description:
        'AI-native Fulfillment Modeling workbench from business obligations to OpenAPI 3.1 and HTTP acceptance.',
      themeConfig: {
        nav: [
          { text: 'Quickstart', link: '/en/guide/quickstart' },
          { text: 'Concepts', link: '/en/concepts/fulfillment-101' },
          { text: 'How-To', link: '/en/how-to/ai-and-mcp' },
          { text: 'Reference', link: '/en/reference/cli' },
          { text: 'Examples', link: '/en/guide/examples' },
          { text: 'Releases', link: `${repo}/releases` },
        ],
        sidebar: [
          {
            text: 'Tutorials',
            items: [
              { text: 'Installation & Setup', link: '/en/guide/installation' },
              { text: '5-Minute Quickstart', link: '/en/guide/quickstart' },
              { text: 'Build Your First Model', link: '/en/guide/first-model' },
              { text: '7 Graded Examples', link: '/en/guide/examples' },
            ],
          },
          {
            text: 'Core Concepts',
            items: [
              {
                text: 'Storytelling & FM in Practice',
                link: '/en/concepts/domain-storytelling-and-fm',
              },
              {
                text: 'Fulfillment Modeling & plays_role',
                link: '/en/concepts/fulfillment-101',
              },
              {
                text: 'Why Evidence & Canvas Philosophy',
                link: '/en/concepts/philosophy',
              },
              {
                text: 'The Three Independent Gates',
                link: '/en/concepts/three-gates',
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
          copyright: 'Evidence Framework Contributors',
        },
      },
    },
  },
});
