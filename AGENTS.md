# 项目上下文

## 项目概述

日语文本清洗工具 — 网页端应用，支持将未清洗的日语 TXT 文本进行自动化清洗，包括 Unicode 正规化、全角半角转换、空白规范化、标点统一等多种清洗规则。

### 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4

## 目录结构

```
├── public/                 # 静态资源
├── scripts/                # 构建与启动脚本
├── src/
│   ├── app/
│   │   ├── api/clean/      # 清洗 API 路由
│   │   │   └── route.ts    # POST /api/clean 接口
│   │   ├── layout.tsx      # 根布局
│   │   ├── page.tsx        # 主页面（清洗工具 UI）
│   │   └── globals.css     # 全局样式
│   ├── components/ui/      # shadcn/ui 组件库
│   ├── hooks/
│   │   ├── use-japanese-cleaner.ts  # 清洗逻辑 Hook
│   │   └── use-mobile.ts
│   └── lib/
│       ├── japanese-cleaner.ts  # 核心清洗引擎
│       └── utils.ts
├── next.config.ts
├── package.json
└── tsconfig.json
```

## 核心模块

### `src/lib/japanese-cleaner.ts` — 清洗引擎

- `cleanJapaneseText(input, options)` → `CleanResult`
- 支持的清洗规则：Unicode 正规化、全角半角转换、半角片假名→全角、引号/括号/标点规范化、空白与换行规范化、控制字符/零宽字符移除、HTML 标签移除、长音符号统一
- 引号规范化使用状态机，自动匹配 ASCII `"` 为 `「」` 配对

### `src/app/api/clean/route.ts` — API 路由

- `POST /api/clean` — 接受 `{ text, options? }` 返回 `{ success, data: { cleaned, stats } }`
- `GET /api/clean` — 返回 API 说明与默认选项

### `src/hooks/use-japanese-cleaner.ts` — 前端 Hook

- 封装输入/输出状态、清洗选项、API 调用、文件上传、复制/下载等操作

### `src/app/page.tsx` — 主页面

- 左右分栏布局：左侧输入输出区域，右侧清洗选项面板
- 功能：文本粘贴、TXT 文件上传（拖放支持）、清洗选项配置（4 个分组共 15 项）、快速预设（标准/深度/轻量）、清洗统计、一键复制/下载

## 构建与测试命令

- `pnpm dev` — 启动开发服务（端口 5000）
- `pnpm build` — 构建生产版本
- `pnpm lint` — ESLint 检查
- `pnpm ts-check` — TypeScript 类型检查

## 包管理规范

**仅允许使用 pnpm** 作为包管理器，**严禁使用 npm 或 yarn**。
**常用命令**：
- 安装依赖：`pnpm add <package>`
- 安装开发依赖：`pnpm add -D <package>`
- 安装所有依赖：`pnpm install`
- 移除依赖：`pnpm remove <package>`

## 开发规范

### 编码规范

- 默认按 TypeScript `strict` 心智写代码；优先复用当前作用域已声明的变量、函数、类型和导入，禁止引用未声明标识符或拼错变量名。
- 禁止隐式 `any` 和 `as any`；函数参数、返回值、解构项、事件对象、`catch` 错误在使用前应有明确类型或先完成类型收窄，并清理未使用的变量和导入。

### next.config 配置规范

- 配置的路径不要写死绝对路径，必须使用 path.resolve(__dirname, ...)、import.meta.dirname 或 process.cwd() 动态拼接。

### Hydration 问题防范

1. 严禁在 JSX 渲染逻辑中直接使用 typeof window、Date.now()、Math.random() 等动态数据。**必须使用 'use client' 并配合 useEffect + useState 确保动态内容仅在客户端挂载后渲染**；同时严禁非法 HTML 嵌套（如 <p> 嵌套 <div>）。
2. **禁止使用 head 标签**，优先使用 metadata，详见文档：https://nextjs.org/docs/app/api-reference/functions/generate-metadata
   1. 三方 CSS、字体等资源可在 `globals.css` 中顶部通过 `@import` 引入或使用 next/font
   2. preload, preconnect, dns-prefetch 通过 ReactDOM 的 preload、preconnect、dns-prefetch 方法引入
   3. json-ld 可阅读 https://nextjs.org/docs/app/guides/json-ld

## UI 设计与组件规范 (UI & Styling Standards)

- 模板默认预装核心组件库 `shadcn/ui`，位于`src/components/ui/`目录下
- Next.js 项目**必须默认**采用 shadcn/ui 组件、风格和规范，**除非用户指定用其他的组件和规范。**
